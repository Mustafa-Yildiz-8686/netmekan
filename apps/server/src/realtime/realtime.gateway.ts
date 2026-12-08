import { Logger } from "@nestjs/common";
import {
  ConnectedSocket,
  MessageBody,
  OnGatewayConnection,
  OnGatewayDisconnect,
  OnGatewayInit,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
} from "@nestjs/websockets";
import { createAdapter } from "@socket.io/redis-adapter";
import { Redis } from "ioredis";
import type { Server, Socket } from "socket.io";
import { z } from "zod";
import { AppConfigService } from "../core/config/app-config.service.js";
import { PrismaService } from "../core/database/prisma.service.js";
import { ValkeyService } from "../core/valkey/valkey.service.js";
import { SessionService } from "../modules/auth/session.service.js";
import { CinemaService } from "../modules/cinema/cinema.service.js";
import { MatchesService } from "../modules/matches/matches.service.js";
import type { RequestAuth } from "../modules/auth/auth.types.js";

const THREAD_JOIN = z.object({ threadId: z.string().min(1).max(64) });
const CHAT_JOIN = z.object({ conversationId: z.string().min(1).max(64) });
const CHAT_TYPING = z.object({ conversationId: z.string().min(1).max(64) });
const MATCH_JOIN = z.object({ publicId: z.string().min(1).max(64) });
const MATCH_MOVE = z.object({
  publicId: z.string().min(1).max(64),
  cell: z.number().int().min(0).max(41),
});
const PARTY_JOIN = z.object({ publicId: z.string().min(1).max(64) });
const PARTY_CONTROL = z.object({
  publicId: z.string().min(1).max(64),
  action: z.enum(["play", "pause", "seek", "rate", "end"]),
  position: z.number().min(0).max(86_400).optional(),
  rate: z.number().min(0.5).max(2).optional(),
});
const PRESENCE_WINDOW_MS = 120_000;

interface SocketData {
  auth?: RequestAuth;
  threadJoins: Map<string, number>;
}

@WebSocketGateway({
  path: "/ws",
  cors: {
    origin: process.env.APP_URL ?? "http://localhost:3000",
    credentials: true,
  },
  transports: ["websocket", "polling"],
})
export class RealtimeGateway implements OnGatewayInit, OnGatewayConnection, OnGatewayDisconnect {
  private readonly logger = new Logger(RealtimeGateway.name);

  @WebSocketServer()
  server!: Server;

  constructor(
    private readonly config: AppConfigService,
    private readonly sessions: SessionService,
    private readonly prisma: PrismaService,
    private readonly valkey: ValkeyService,
    private readonly matches: MatchesService,
    private readonly cinema: CinemaService,
  ) {}

  afterInit(server: Server): void {
    const pub = new Redis(this.config.valkeyUrl, {
      enableOfflineQueue: true,
      maxRetriesPerRequest: null,
    });
    const sub = pub.duplicate();
    server.adapter(createAdapter(pub, sub));
    this.logger.log("Socket.IO Redis adapter attached");
  }

  async handleConnection(client: Socket): Promise<void> {
    const origin = client.handshake.headers.origin;
    if (origin && origin !== this.config.appUrl) {
      client.disconnect(true);
      return;
    }
    if (!origin && this.config.isProduction) {
      client.disconnect(true);
      return;
    }

    const token = this.readSessionToken(client.handshake.headers.cookie);
    const auth = token ? await this.sessions.loadSession(token) : null;
    const data: SocketData = { auth: auth ?? undefined, threadJoins: new Map() };
    client.data = data;

    if (auth) {
      await client.join(`user:${auth.user.id}`);
      await this.valkey.connection.zadd("presence:online", Date.now(), auth.user.id);
      await this.refreshPresence();
    }

    client.emit("server:ready", {
      authenticated: Boolean(auth),
      time: new Date().toISOString(),
    });
    this.logger.log(`Socket ${client.id} connected (${auth ? auth.user.username : "anonymous"})`);
  }

  async handleDisconnect(client: Socket): Promise<void> {
    const data = client.data as SocketData | undefined;
    if (data?.auth) {
      await this.valkey.connection.zrem("presence:online", data.auth.user.id);
      await this.refreshPresence();
    }
  }

  @SubscribeMessage("ping")
  handlePing(@ConnectedSocket() client: Socket, @MessageBody() body: unknown) {
    if (!this.allow(client, "ping", 20)) return { event: "error", data: { code: "rate_limited" } };
    return {
      event: "pong",
      data: { clientId: client.id, echo: body ?? null, time: new Date().toISOString() },
    };
  }

  @SubscribeMessage("presence:ping")
  async handlePresencePing(@ConnectedSocket() client: Socket): Promise<void> {
    const data = client.data as SocketData;
    if (!data.auth) return;
    await this.valkey.connection.zadd("presence:online", Date.now(), data.auth.user.id);
  }

  @SubscribeMessage("thread:join")
  async handleThreadJoin(
    @ConnectedSocket() client: Socket,
    @MessageBody() body: unknown,
  ): Promise<{ event: string; data: unknown }> {
    if (!this.allow(client, "thread:join", 10)) {
      return { event: "error", data: { code: "rate_limited" } };
    }
    const parsed = THREAD_JOIN.safeParse(body);
    if (!parsed.success) {
      return { event: "error", data: { code: "invalid_payload" } };
    }
    const thread = await this.prisma.thread.findUnique({
      where: { publicId: parsed.data.threadId },
      select: { id: true, isHeld: true, authorId: true, deletedAt: true },
    });
    const data = client.data as SocketData;
    const canViewHeld =
      thread &&
      data.auth &&
      (thread.authorId === data.auth.user.id ||
        ["moderator", "admin", "owner"].includes(data.auth.user.roleKey));
    if (!thread || thread.deletedAt || (thread.isHeld && !canViewHeld)) {
      return { event: "error", data: { code: "thread_not_found" } };
    }
    await client.join(`thread:${thread.id}`);
    return { event: "thread:joined", data: { threadId: parsed.data.threadId } };
  }

  @SubscribeMessage("thread:leave")
  async handleThreadLeave(
    @ConnectedSocket() client: Socket,
    @MessageBody() body: unknown,
  ): Promise<void> {
    const parsed = THREAD_JOIN.safeParse(body);
    if (!parsed.success) return;
    const thread = await this.prisma.thread.findUnique({
      where: { publicId: parsed.data.threadId },
      select: { id: true },
    });
    if (thread) await client.leave(`thread:${thread.id}`);
  }

  @SubscribeMessage("chat:join")
  async handleChatJoin(
    @ConnectedSocket() client: Socket,
    @MessageBody() body: unknown,
  ): Promise<{ event: string; data: unknown }> {
    if (!this.allow(client, "chat:join", 20)) {
      return { event: "error", data: { code: "rate_limited" } };
    }
    const parsed = CHAT_JOIN.safeParse(body);
    if (!parsed.success) return { event: "error", data: { code: "invalid_payload" } };
    const data = client.data as SocketData;
    if (!data.auth) return { event: "error", data: { code: "unauthenticated" } };

    const conversation = await this.prisma.conversation.findUnique({
      where: { id: parsed.data.conversationId },
      select: { id: true, kind: true, isPublic: true },
    });
    if (!conversation) return { event: "error", data: { code: "conversation_not_found" } };
    const member = await this.prisma.conversationMember.findUnique({
      where: {
        conversationId_userId: {
          conversationId: conversation.id,
          userId: data.auth.user.id,
        },
      },
    });
    if (!member && !(conversation.kind === "room" && conversation.isPublic)) {
      return { event: "error", data: { code: "forbidden" } };
    }
    await client.join(`conversation:${conversation.id}`);
    return { event: "chat:joined", data: { conversationId: conversation.id } };
  }

  @SubscribeMessage("chat:leave")
  async handleChatLeave(
    @ConnectedSocket() client: Socket,
    @MessageBody() body: unknown,
  ): Promise<void> {
    const parsed = CHAT_JOIN.safeParse(body);
    if (!parsed.success) return;
    await client.leave(`conversation:${parsed.data.conversationId}`);
  }

  @SubscribeMessage("chat:typing")
  handleChatTyping(
    @ConnectedSocket() client: Socket,
    @MessageBody() body: unknown,
  ): { event: string; data: unknown } | void {
    const parsed = CHAT_TYPING.safeParse(body);
    if (!parsed.success) return;
    const data = client.data as SocketData;
    if (!data.auth) return;
    if (!this.allow(client, "chat:typing", 15)) return;
    client.to(`conversation:${parsed.data.conversationId}`).emit("chat:typing", {
      conversationId: parsed.data.conversationId,
      userId: data.auth.user.id,
      displayName: data.auth.user.displayName,
    });
  }

  private async refreshPresence(): Promise<void> {
    await this.valkey.connection.zremrangebyscore(
      "presence:online",
      0,
      Date.now() - PRESENCE_WINDOW_MS,
    );
    const count = await this.valkey.connection.zcard("presence:online");
    this.server.emit("presence:count", { count });
  }

  private readSessionToken(cookieHeader: string | undefined): string | null {
    if (!cookieHeader) return null;
    for (const part of cookieHeader.split(";")) {
      const [name, ...value] = part.trim().split("=");
      if (name === this.config.sessionCookieName) return value.join("=") || null;
    }
    return null;
  }

  private allow(client: Socket, event: string, limit: number): boolean {
    const data = client.data as SocketData;
    const now = Date.now();
    const windowStart = now - 10_000;
    const key = `${event}:${Math.floor(now / 10_000)}`;
    const count = (data.threadJoins.get(key) ?? 0) + 1;
    data.threadJoins.set(key, count);
    for (const [name] of data.threadJoins) {
      const [, bucket] = name.split(":");
      if (Number(bucket) * 10_000 < windowStart) data.threadJoins.delete(name);
    }
    return count <= limit;
  }

  @SubscribeMessage("match:join")
  async handleMatchJoin(
    @ConnectedSocket() client: Socket,
    @MessageBody() body: unknown,
  ): Promise<{ event: string; data: unknown }> {
    const parsed = MATCH_JOIN.safeParse(body);
    if (!parsed.success) return { event: "error", data: { code: "invalid_payload" } };
    const data = client.data as SocketData;
    if (!data.auth) return { event: "error", data: { code: "unauthenticated" } };
    if (!this.allow(client, "match:join", 20)) {
      return { event: "error", data: { code: "rate_limited" } };
    }
    try {
      const match = await this.matches.get(data.auth, parsed.data.publicId);
      await client.join(`match:${match.id}`);
      return { event: "match:state", data: match };
    } catch {
      return { event: "error", data: { code: "match_not_found" } };
    }
  }

  @SubscribeMessage("match:move")
  async handleMatchMove(
    @ConnectedSocket() client: Socket,
    @MessageBody() body: unknown,
  ): Promise<{ event: string; data: unknown }> {
    const parsed = MATCH_MOVE.safeParse(body);
    if (!parsed.success) return { event: "error", data: { code: "invalid_payload" } };
    const data = client.data as SocketData;
    if (!data.auth) return { event: "error", data: { code: "unauthenticated" } };
    if (!this.allow(client, "match:move", 10)) {
      return { event: "error", data: { code: "rate_limited" } };
    }
    try {
      const match = await this.matches.move(data.auth, parsed.data.publicId, parsed.data.cell);
      this.server.to(`match:${match.id}`).emit("match:state", match);
      return { event: "match:state", data: match };
    } catch (error: unknown) {
      const code =
        error && typeof error === "object" && "response" in error
          ? ((error.response as { code?: string }).code ?? "match.error")
          : "match.error";
      return { event: "error", data: { code } };
    }
  }

  @SubscribeMessage("party:join")
  async handlePartyJoin(
    @ConnectedSocket() client: Socket,
    @MessageBody() body: unknown,
  ): Promise<{ event: string; data: unknown }> {
    const parsed = PARTY_JOIN.safeParse(body);
    if (!parsed.success) return { event: "error", data: { code: "invalid_payload" } };
    const data = client.data as SocketData;
    if (!data.auth) return { event: "error", data: { code: "unauthenticated" } };
    try {
      const party = await this.cinema.join(data.auth, parsed.data.publicId);
      await client.join(`party:${party.id}`);
      return { event: "party:sync", data: party };
    } catch {
      return { event: "error", data: { code: "party_join_failed" } };
    }
  }

  @SubscribeMessage("party:control")
  async handlePartyControl(
    @ConnectedSocket() client: Socket,
    @MessageBody() body: unknown,
  ): Promise<{ event: string; data: unknown }> {
    const parsed = PARTY_CONTROL.safeParse(body);
    if (!parsed.success) return { event: "error", data: { code: "invalid_payload" } };
    const data = client.data as SocketData;
    if (!data.auth) return { event: "error", data: { code: "unauthenticated" } };
    try {
      const party = await this.cinema.control(data.auth, parsed.data.publicId, parsed.data);
      this.server.to(`party:${party.id}`).emit("party:sync", party);
      return { event: "party:sync", data: party };
    } catch {
      return { event: "error", data: { code: "not_host" } };
    }
  }

  @SubscribeMessage("party:ping")
  handlePartyPing(): { event: string; data: unknown } {
    return { event: "party:pong", data: { serverTime: new Date().toISOString() } };
  }
}
