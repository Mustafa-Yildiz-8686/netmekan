import { Injectable } from "@nestjs/common";
import type { FastifyReply, FastifyRequest } from "fastify";
import type { Session, User } from "@netmekan/db";
import { uuidv7 } from "../../common/uuid.js";
import { AppConfigService } from "../../core/config/app-config.service.js";
import { PrismaService } from "../../core/database/prisma.service.js";
import { generateToken, hashToken, hmac } from "../../core/security/crypto.util.js";
import type { AuthUser, RequestAuth, SessionContext } from "./auth.types.js";

interface CookieReply {
  setCookie(name: string, value: string, options: Record<string, unknown>): unknown;
  clearCookie(name: string, options: Record<string, unknown>): unknown;
}

type SessionWithUser = Session & {
  user: User & { role: { key: string } };
};

@Injectable()
export class SessionService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: AppConfigService,
  ) {}

  async createSession(
    userId: string,
    context: SessionContext,
    rememberMe: boolean,
    mfaVerified = true,
  ): Promise<{ token: string; csrfToken: string; sessionId: string }> {
    const token = generateToken();
    const sessionId = uuidv7();
    const now = Date.now();
    const idleSeconds = rememberMe
      ? this.config.sessionIdleSeconds
      : this.config.sessionShortIdleSeconds;
    const expiresAt = new Date(now + this.config.sessionAbsoluteSeconds * 1_000);
    const idleExpiresAt = new Date(now + idleSeconds * 1_000);

    await this.prisma.session.create({
      data: {
        id: sessionId,
        userId,
        tokenHash: hashToken(token),
        expiresAt,
        idleExpiresAt,
        idleSeconds,
        mfaVerified,
        ipHash: context.ipHash,
        userAgentSummary: context.userAgentSummary.slice(0, 200),
      },
    });

    return {
      token,
      sessionId,
      csrfToken: this.buildCsrfToken(token),
    };
  }

  async loadSession(token: string): Promise<RequestAuth | null> {
    const tokenHash = hashToken(token);
    const session = (await this.prisma.session.findUnique({
      where: { tokenHash },
      include: { user: { include: { role: { select: { key: true } } } } },
    })) as SessionWithUser | null;

    if (!session || session.revokedAt) return null;

    const now = new Date();
    if (
      session.expiresAt <= now ||
      session.idleExpiresAt <= now ||
      session.user.status !== "active"
    ) {
      return null;
    }

    // Slide the idle window at most once every five minutes to avoid a write on
    // every request.
    if (now.getTime() - session.lastUsedAt.getTime() > 5 * 60 * 1_000) {
      const nextIdle = new Date(
        Math.min(now.getTime() + session.idleSeconds * 1_000, session.expiresAt.getTime()),
      );
      await this.prisma.session.update({
        where: { id: session.id },
        data: { lastUsedAt: now, idleExpiresAt: nextIdle },
      });
      await this.prisma.user.update({
        where: { id: session.userId },
        data: { lastSeenAt: now },
      });
    }

    const user = this.toAuthUser(session.user);
    return {
      user,
      token,
      sessionId: session.id,
      csrfToken: this.buildCsrfToken(token),
      mfaVerified: session.mfaVerified,
      rememberMe: session.idleSeconds > this.config.sessionShortIdleSeconds,
    };
  }

  async rotateSession(
    oldToken: string,
    userId: string,
    context: SessionContext,
    rememberMe: boolean,
    mfaVerified: boolean,
  ): Promise<{ token: string; csrfToken: string; sessionId: string }> {
    const created = await this.createSession(userId, context, rememberMe, mfaVerified);
    await this.revokeByToken(oldToken);
    return created;
  }

  async loadFromRequest(request: FastifyRequest): Promise<RequestAuth | null> {
    const token = this.readSessionToken(request);
    if (!token) return null;
    return this.loadSession(token);
  }

  readSessionToken(request: FastifyRequest): string | null {
    const cookies = (request as FastifyRequest & { cookies?: Record<string, string> }).cookies;
    return cookies?.[this.config.sessionCookieName] ?? null;
  }

  readCsrfCookie(request: FastifyRequest): string | null {
    const cookies = (request as FastifyRequest & { cookies?: Record<string, string> }).cookies;
    return cookies?.[this.config.csrfCookieName] ?? null;
  }

  buildCsrfToken(token: string): string {
    return hmac(this.config.csrfSecret, `csrf:${token}`);
  }

  setCookies(reply: FastifyReply, token: string, rememberMe: boolean): void {
    const cookieReply = reply as unknown as CookieReply;
    const common = {
      path: "/",
      secure: this.config.cookieSecure,
      sameSite: "lax" as const,
    };

    cookieReply.setCookie(this.config.sessionCookieName, token, {
      ...common,
      httpOnly: true,
      ...(rememberMe ? { maxAge: this.config.sessionIdleSeconds } : {}),
    });
    cookieReply.setCookie(this.config.csrfCookieName, this.buildCsrfToken(token), {
      ...common,
      httpOnly: false,
      ...(rememberMe ? { maxAge: this.config.sessionIdleSeconds } : {}),
    });
  }

  setCsrfCookie(reply: FastifyReply, csrfToken: string, rememberMe = false): void {
    const cookieReply = reply as unknown as CookieReply;
    cookieReply.setCookie(this.config.csrfCookieName, csrfToken, {
      path: "/",
      secure: this.config.cookieSecure,
      sameSite: "lax",
      httpOnly: false,
      ...(rememberMe ? { maxAge: this.config.sessionIdleSeconds } : {}),
    });
  }

  clearCookies(reply: FastifyReply): void {
    const cookieReply = reply as unknown as CookieReply;
    const options = {
      path: "/",
      secure: this.config.cookieSecure,
      sameSite: "lax" as const,
    };
    cookieReply.clearCookie(this.config.sessionCookieName, options);
    cookieReply.clearCookie(this.config.csrfCookieName, options);
  }

  async revokeByToken(token: string): Promise<void> {
    await this.prisma.session.updateMany({
      where: { tokenHash: hashToken(token), revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  /** True if this browser/device has signed in before (including old sessions). */
  async hasDevice(
    userId: string,
    userAgentSummary: string,
    excludeSessionId?: string,
  ): Promise<boolean> {
    const count = await this.prisma.session.count({
      where: {
        userId,
        userAgentSummary: userAgentSummary.slice(0, 200),
        ...(excludeSessionId ? { id: { not: excludeSessionId } } : {}),
      },
    });
    return count > 0;
  }

  async revokeAllForUser(userId: string): Promise<void> {
    await this.prisma.session.updateMany({
      where: { userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  async revokeOthers(userId: string, currentSessionId: string): Promise<void> {
    await this.prisma.session.updateMany({
      where: { userId, revokedAt: null, id: { not: currentSessionId } },
      data: { revokedAt: new Date() },
    });
  }

  async revokeOne(userId: string, sessionId: string): Promise<boolean> {
    const result = await this.prisma.session.updateMany({
      where: { id: sessionId, userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    return result.count === 1;
  }

  async listForUser(userId: string, currentToken: string) {
    const currentHash = hashToken(currentToken);
    const sessions = await this.prisma.session.findMany({
      where: { userId, revokedAt: null, expiresAt: { gt: new Date() } },
      orderBy: { lastUsedAt: "desc" },
      select: {
        id: true,
        tokenHash: true,
        createdAt: true,
        lastUsedAt: true,
        expiresAt: true,
        userAgentSummary: true,
      },
    });

    return sessions.map((session) => ({
      id: session.id,
      createdAt: session.createdAt.toISOString(),
      lastUsedAt: session.lastUsedAt.toISOString(),
      expiresAt: session.expiresAt.toISOString(),
      userAgentSummary: session.userAgentSummary,
      current: session.tokenHash === currentHash,
    }));
  }

  toAuthUser(user: User & { role: { key: string } }): AuthUser {
    return {
      id: user.id,
      publicId: user.publicId,
      username: user.username,
      displayName: user.displayName,
      emailVerified: user.emailVerifiedAt !== null,
      roleId: user.roleId,
      roleKey: user.role.key,
      locale: user.locale === "en" ? "en" : "tr",
      trustLevel: user.trustLevel,
      createdAt: user.createdAt,
      status: user.status,
      mustChangePassword: user.mustChangePassword,
    };
  }
}
