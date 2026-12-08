import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import type {
  ChatListResponse,
  ChatMessageView,
  ChatMessagesResponse,
  ChatUser,
  ConversationSummary,
  CreateDm,
  CreateGroup,
  CreateRoom,
  SendChatMessage,
} from "@netmekan/contracts";
import { excerptFromMarkdown, markdownToPlainText, renderMarkdown } from "@netmekan/markdown";
import { uuidv7 } from "../../common/uuid.js";
import { PrismaService } from "../../core/database/prisma.service.js";
import { RealtimePublisher } from "../../core/realtime/realtime.publisher.js";
import { RateLimitService } from "../../core/security/rate-limit.service.js";
import type { RequestAuth } from "../auth/auth.types.js";
import { ModerationService } from "../moderation/moderation.service.js";
import { NotificationsService } from "../notifications/notifications.service.js";

const PAGE_SIZE = 30;
const EDIT_WINDOW_MS = 15 * 60 * 1_000;

@Injectable()
export class ChatService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly realtime: RealtimePublisher,
    private readonly notifications: NotificationsService,
    private readonly moderation: ModerationService,
    private readonly rateLimiter: RateLimitService,
  ) {}

  async list(auth: RequestAuth): Promise<ChatListResponse> {
    const memberships = await this.prisma.conversationMember.findMany({
      where: { userId: auth.user.id },
      include: {
        conversation: {
          include: {
            members: { include: { user: { include: { avatarMedia: true } } } },
            messages: {
              where: { deletedAt: null },
              orderBy: { createdAt: "desc" },
              take: 1,
              include: { author: true },
            },
          },
        },
      },
      orderBy: { conversation: { lastMessageAt: "desc" } },
    });

    return {
      items: await Promise.all(
        memberships.map((membership) =>
          this.toSummary(membership.conversation, membership, auth.user.id),
        ),
      ),
    };
  }

  async publicRooms(): Promise<ChatListResponse> {
    const rooms = await this.prisma.conversation.findMany({
      where: { kind: "room", isPublic: true },
      include: {
        members: { include: { user: { include: { avatarMedia: true } } } },
        messages: {
          where: { deletedAt: null },
          orderBy: { createdAt: "desc" },
          take: 1,
        },
      },
      orderBy: { lastMessageAt: "desc" },
    });
    return {
      items: await Promise.all(rooms.map((room) => this.toSummary(room, null, null))),
    };
  }

  async createDm(auth: RequestAuth, input: CreateDm): Promise<ConversationSummary> {
    if (input.userId === auth.user.id) {
      throw new BadRequestException({ code: "chat.self", message: "Kendine mesaj gönderemezsin." });
    }
    const target = await this.prisma.user.findUnique({
      where: { id: input.userId },
      include: { avatarMedia: true },
    });
    if (!target || target.status !== "active") {
      throw new NotFoundException({ code: "chat.user_not_found" });
    }
    if (await this.blockedEitherWay(auth.user.id, target.id)) {
      throw new ForbiddenException({
        code: "chat.blocked",
        message: "Bu kullanıcıyla mesajlaşamazsın.",
      });
    }
    if (target.dmPolicy === "nobody") {
      throw new ForbiddenException({
        code: "chat.dm_disabled",
        message: "Bu kullanıcı mesaj kabul etmiyor.",
      });
    }
    if (target.dmPolicy === "following") {
      const follows = await this.prisma.follow.findUnique({
        where: { followerId_followingId: { followerId: auth.user.id, followingId: target.id } },
      });
      if (!follows) {
        throw new ForbiddenException({
          code: "chat.dm_following",
          message: "Bu kullanıcı yalnızca takip ettiklerinden mesaj kabul ediyor.",
        });
      }
    }

    const dmKey = [auth.user.id, target.id].sort().join(":");
    const existing = await this.prisma.conversation.findUnique({
      where: { dmKey },
      include: {
        members: { include: { user: { include: { avatarMedia: true } } } },
        messages: { where: { deletedAt: null }, orderBy: { createdAt: "desc" }, take: 1 },
      },
    });
    if (existing) {
      return this.toSummary(
        existing,
        existing.members.find((m) => m.userId === auth.user.id) ?? null,
        auth.user.id,
      );
    }

    const conversation = await this.prisma.conversation.create({
      data: {
        id: uuidv7(),
        kind: "dm",
        dmKey,
        title: `${auth.user.displayName} & ${target.displayName}`,
        members: {
          create: [
            { userId: auth.user.id, role: "member" },
            { userId: target.id, role: "member" },
          ],
        },
      },
      include: {
        members: { include: { user: { include: { avatarMedia: true } } } },
        messages: { where: { deletedAt: null }, orderBy: { createdAt: "desc" }, take: 1 },
      },
    });
    return this.toSummary(conversation, conversation.members[0] ?? null, auth.user.id);
  }

  async createGroup(auth: RequestAuth, input: CreateGroup): Promise<ConversationSummary> {
    const ids = [...new Set([auth.user.id, ...input.memberIds])].slice(0, 20);
    const users = await this.prisma.user.count({
      where: { id: { in: ids }, status: "active" },
    });
    if (users !== ids.length) throw new BadRequestException({ code: "chat.invalid_members" });
    const conversation = await this.prisma.conversation.create({
      data: {
        id: uuidv7(),
        kind: "group",
        title: input.title,
        ownerId: auth.user.id,
        members: {
          create: ids.map((id) => ({
            userId: id,
            role: id === auth.user.id ? "owner" : "member",
          })),
        },
      },
      include: {
        members: { include: { user: { include: { avatarMedia: true } } } },
        messages: { where: { deletedAt: null }, orderBy: { createdAt: "desc" }, take: 1 },
      },
    });
    return this.toSummary(conversation, conversation.members[0] ?? null, auth.user.id);
  }

  async createRoom(auth: RequestAuth, input: CreateRoom): Promise<ConversationSummary> {
    if (auth.user.trustLevel < 2) {
      throw new ForbiddenException({ code: "chat.trust", message: "Oda açmak için TL2 gerekir." });
    }
    const existing = await this.prisma.conversation.findUnique({ where: { slug: input.slug } });
    if (existing) throw new BadRequestException({ code: "chat.slug_taken" });
    const room = await this.prisma.conversation.create({
      data: {
        id: uuidv7(),
        kind: "room",
        slug: input.slug,
        title: input.title,
        topic: input.topic,
        category: input.category,
        isPublic: true,
        ownerId: auth.user.id,
        members: { create: { userId: auth.user.id, role: "owner" } },
      },
      include: {
        members: { include: { user: { include: { avatarMedia: true } } } },
        messages: { where: { deletedAt: null }, orderBy: { createdAt: "desc" }, take: 1 },
      },
    });
    return this.toSummary(room, room.members[0] ?? null, auth.user.id);
  }

  async joinRoom(auth: RequestAuth, conversationId: string): Promise<ConversationSummary> {
    const room = await this.prisma.conversation.findUnique({
      where: { id: conversationId },
      include: {
        members: { include: { user: { include: { avatarMedia: true } } } },
        messages: { where: { deletedAt: null }, orderBy: { createdAt: "desc" }, take: 1 },
      },
    });
    if (!room || room.kind !== "room" || !room.isPublic) {
      throw new NotFoundException({ code: "chat.room_not_found" });
    }
    await this.prisma.conversationMember.upsert({
      where: { conversationId_userId: { conversationId, userId: auth.user.id } },
      create: { conversationId, userId: auth.user.id, role: "member" },
      update: {},
    });
    const membership = await this.prisma.conversationMember.findUnique({
      where: { conversationId_userId: { conversationId, userId: auth.user.id } },
    });
    return this.toSummary(room, membership, auth.user.id);
  }

  async leave(auth: RequestAuth, conversationId: string): Promise<void> {
    await this.prisma.conversationMember.deleteMany({
      where: { conversationId, userId: auth.user.id, role: { not: "owner" } },
    });
  }

  async messages(
    auth: RequestAuth,
    conversationId: string,
    before?: string,
  ): Promise<ChatMessagesResponse> {
    const conversation = await this.prisma.conversation.findUnique({
      where: { id: conversationId },
      include: {
        members: { include: { user: { include: { avatarMedia: true } } } },
        messages: { where: { deletedAt: null }, orderBy: { createdAt: "desc" }, take: 1 },
      },
    });
    if (!conversation) throw new NotFoundException({ code: "chat.not_found" });
    const membership =
      conversation.members.find((member) => member.userId === auth.user.id) ?? null;
    if (!membership && !(conversation.kind === "room" && conversation.isPublic)) {
      throw new ForbiddenException({ code: "chat.forbidden" });
    }

    const items = await this.prisma.message.findMany({
      where: {
        conversationId,
        ...(before ? { createdAt: { lt: new Date(before) } } : {}),
      },
      include: { author: { include: { avatarMedia: true } } },
      orderBy: { createdAt: "desc" },
      take: PAGE_SIZE + 1,
    });
    const hasMore = items.length > PAGE_SIZE;
    const page = hasMore ? items.slice(0, PAGE_SIZE) : items;
    return {
      conversation: await this.toSummary(conversation, membership, auth.user.id),
      items: page.reverse().map((message) => this.toMessage(message)),
      nextBefore: hasMore ? (page.at(-1)?.createdAt.toISOString() ?? null) : null,
    };
  }

  async send(
    auth: RequestAuth,
    conversationId: string,
    input: SendChatMessage,
  ): Promise<ChatMessageView> {
    const conversation = await this.prisma.conversation.findUnique({
      where: { id: conversationId },
      include: { members: true },
    });
    if (!conversation) throw new NotFoundException({ code: "chat.not_found" });
    const membership = conversation.members.find((member) => member.userId === auth.user.id);
    if (!membership) throw new ForbiddenException({ code: "chat.not_member" });
    if (membership.mutedUntil && membership.mutedUntil > new Date()) {
      throw new ForbiddenException({ code: "chat.muted", message: "Bu odada susturulmuşsun." });
    }
    if (auth.user.trustLevel < conversation.minTrustToSpeak) {
      throw new ForbiddenException({
        code: "chat.trust",
        message: "Bu odada yazmak için güven seviyen yetersiz.",
      });
    }
    if (membership.mutedUntil) {
      await this.prisma.conversationMember.update({
        where: { conversationId_userId: { conversationId, userId: auth.user.id } },
        data: { mutedUntil: null },
      });
    }

    const flood = await this.rateLimiter.consume(
      `chat:flood:${auth.user.id}:${conversationId}`,
      5,
      5,
    );
    if (!flood.allowed) {
      await this.prisma.conversationMember.update({
        where: { conversationId_userId: { conversationId, userId: auth.user.id } },
        data: { mutedUntil: new Date(Date.now() + 60_000) },
      });
      throw new ForbiddenException({
        code: "chat.flood",
        message: "Çok hızlı yazıyorsun; 1 dakika bekle.",
      });
    }
    const slow = await this.rateLimiter.consume(
      `chat:slow:${auth.user.id}:${conversationId}`,
      1,
      Math.max(conversation.slowModeSeconds, 1),
    );
    if (conversation.slowModeSeconds > 0 && !slow.allowed) {
      throw new ForbiddenException({ code: "chat.slow", message: "Bu odada yavaş mod açık." });
    }

    const filter = await this.moderation.checkText(input.bodyMd);
    if (filter.action === "block") {
      throw new BadRequestException({
        code: "moderation.blocked_word",
        message: "İzin verilmeyen ifade.",
      });
    }
    await this.moderation.assertCanPost(auth.user.id);

    const bodyHtml = renderMarkdown(input.bodyMd);
    const plainText = markdownToPlainText(input.bodyMd);
    const messageId = uuidv7();
    const message = await this.prisma.message.upsert({
      where: { authorId_clientMsgId: { authorId: auth.user.id, clientMsgId: input.clientMsgId } },
      create: {
        id: messageId,
        publicId: uuidv7().replaceAll("-", "").slice(0, 12),
        conversationId,
        authorId: auth.user.id,
        clientMsgId: input.clientMsgId,
        bodyMd: input.bodyMd,
        bodyHtml,
        plainText,
        replyToId: input.replyToId,
      },
      update: {},
      include: { author: { include: { avatarMedia: true } } },
    });
    await this.prisma.conversation.update({
      where: { id: conversationId },
      data: { lastMessageAt: new Date() },
    });
    await this.prisma.conversationMember.update({
      where: { conversationId_userId: { conversationId, userId: auth.user.id } },
      data: { lastReadAt: new Date() },
    });

    const view = this.toMessage(message);
    this.realtime.toConversation(conversationId, "chat:message", view);

    for (const member of conversation.members) {
      if (member.userId === auth.user.id) continue;
      if (conversation.kind === "dm") {
        await this.notifications.createDm(
          member.userId,
          auth.user.displayName,
          conversationId,
          excerptFromMarkdown(input.bodyMd, 80),
        );
      }
    }
    return view;
  }

  async edit(auth: RequestAuth, messageId: string, bodyMd: string): Promise<ChatMessageView> {
    const message = await this.prisma.message.findUnique({ where: { id: messageId } });
    if (!message || message.deletedAt)
      throw new NotFoundException({ code: "chat.message_not_found" });
    if (message.authorId !== auth.user.id) throw new ForbiddenException({ code: "chat.forbidden" });
    if (Date.now() - message.createdAt.getTime() > EDIT_WINDOW_MS) {
      throw new BadRequestException({
        code: "chat.edit_window",
        message: "Düzenleme süresi doldu.",
      });
    }
    const updated = await this.prisma.message.update({
      where: { id: messageId },
      data: {
        bodyMd,
        bodyHtml: renderMarkdown(bodyMd),
        plainText: markdownToPlainText(bodyMd),
        editedAt: new Date(),
      },
      include: { author: { include: { avatarMedia: true } } },
    });
    const view = this.toMessage(updated);
    this.realtime.toConversation(message.conversationId, "chat:edited", view);
    return view;
  }

  async remove(auth: RequestAuth, messageId: string): Promise<void> {
    const message = await this.prisma.message.findUnique({ where: { id: messageId } });
    if (!message) throw new NotFoundException({ code: "chat.message_not_found" });
    const member = await this.prisma.conversationMember.findUnique({
      where: {
        conversationId_userId: { conversationId: message.conversationId, userId: auth.user.id },
      },
    });
    const isMod =
      member?.role === "owner" ||
      member?.role === "mod" ||
      ["moderator", "admin", "owner"].includes(auth.user.roleKey);
    if (message.authorId !== auth.user.id && !isMod)
      throw new ForbiddenException({ code: "chat.forbidden" });
    await this.prisma.message.update({ where: { id: messageId }, data: { deletedAt: new Date() } });
    this.realtime.toConversation(message.conversationId, "chat:deleted", { id: messageId });
  }

  async read(auth: RequestAuth, conversationId: string): Promise<void> {
    await this.prisma.conversationMember.updateMany({
      where: { conversationId, userId: auth.user.id },
      data: { lastReadAt: new Date() },
    });
  }

  async assertMember(userId: string, conversationId: string): Promise<boolean> {
    const member = await this.prisma.conversationMember.findUnique({
      where: { conversationId_userId: { conversationId, userId } },
    });
    return Boolean(member);
  }

  private async toSummary(
    conversation: {
      id: string;
      kind: string;
      title: string | null;
      slug: string | null;
      topic: string | null;
      category: string | null;
      isPublic: boolean;
      lastMessageAt: Date | null;
      members?: Array<{
        userId: string;
        lastReadAt: Date | null;
        user: {
          id: string;
          username: string;
          displayName: string;
          trustLevel: number;
          avatarMedia: { id: string; updatedAt: Date; status: string } | null;
        };
      }>;
      messages?: Array<{ bodyMd: string; createdAt: Date }>;
    },
    membership: { lastReadAt: Date | null } | null,
    viewerId: string | null,
  ): Promise<ConversationSummary> {
    const unreadCount =
      membership && viewerId
        ? await this.prisma.message.count({
            where: {
              conversationId: conversation.id,
              deletedAt: null,
              createdAt: { gt: membership.lastReadAt ?? new Date(0) },
              authorId: { not: viewerId },
            },
          })
        : 0;
    return {
      id: conversation.id,
      kind: conversation.kind as ConversationSummary["kind"],
      title: conversation.title ?? "Sohbet",
      slug: conversation.slug,
      topic: conversation.topic,
      category: conversation.category,
      isPublic: conversation.isPublic,
      lastMessageAt: conversation.lastMessageAt?.toISOString() ?? null,
      unreadCount,
      lastMessage: conversation.messages?.[0]
        ? excerptFromMarkdown(conversation.messages[0].bodyMd, 120)
        : null,
      members: (conversation.members ?? []).map((member) => this.toChatUser(member.user)),
    };
  }

  private toChatUser(user: {
    id: string;
    username: string;
    displayName: string;
    trustLevel: number;
    avatarMedia: { id: string; updatedAt: Date; status: string } | null;
  }): ChatUser {
    return {
      id: user.id,
      username: user.username,
      displayName: user.displayName,
      trustLevel: user.trustLevel,
      avatarUrl:
        user.avatarMedia?.status === "ready"
          ? `/api/v1/media/public/${user.avatarMedia.id}/128?v=${user.avatarMedia.updatedAt.getTime()}`
          : null,
    };
  }

  private toMessage(message: {
    id: string;
    publicId: string;
    conversationId: string;
    bodyMd: string;
    bodyHtml: string;
    replyToId: string | null;
    createdAt: Date;
    editedAt: Date | null;
    deletedAt: Date | null;
    author: {
      id: string;
      username: string;
      displayName: string;
      trustLevel: number;
      avatarMedia: { id: string; updatedAt: Date; status: string } | null;
    };
  }): ChatMessageView {
    return {
      id: message.id,
      publicId: message.publicId,
      conversationId: message.conversationId,
      author: this.toChatUser(message.author),
      bodyMd: message.deletedAt ? "" : message.bodyMd,
      bodyHtml: message.deletedAt ? "" : message.bodyHtml,
      replyToId: message.replyToId,
      createdAt: message.createdAt.toISOString(),
      editedAt: message.editedAt?.toISOString() ?? null,
      deleted: message.deletedAt !== null,
    };
  }

  private async blockedEitherWay(a: string, b: string): Promise<boolean> {
    const block = await this.prisma.block.findFirst({
      where: {
        OR: [
          { blockerId: a, blockedId: b },
          { blockerId: b, blockedId: a },
        ],
      },
    });
    return Boolean(block);
  }
}
