import { Injectable, NotFoundException } from "@nestjs/common";
import type {
  AdminDashboardResponse,
  AdminFlagsResponse,
  AdminUserDetail,
  AdminUserListResponse,
  AdminUserQuery,
  AdminUserSummary,
  AdminUpdateUser,
  AuditLogResponse,
} from "@netmekan/contracts";
import { uuidv7 } from "../../common/uuid.js";
import { PrismaService } from "../../core/database/prisma.service.js";
import { FeatureFlagsService } from "../../core/feature-flags/feature-flags.service.js";
import { AuditService } from "../../core/security/audit.service.js";
import type { RequestAuth } from "../auth/auth.types.js";

const ADMIN_ROLES = new Set(["admin", "owner"]);
const STAFF_ROLES = new Set(["moderator", "admin", "owner"]);

@Injectable()
export class AdminService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly featureFlags: FeatureFlagsService,
  ) {}

  async dashboard(auth: RequestAuth): Promise<AdminDashboardResponse> {
    this.assertStaff(auth);
    const today = new Date();
    today.setUTCHours(0, 0, 0, 0);
    const week = new Date(Date.now() - 7 * 24 * 60 * 60 * 1_000);

    const [
      usersTotal,
      usersToday,
      users7d,
      threadsTotal,
      threadsToday,
      postsTotal,
      postsToday,
      reportsOpen,
      heldThreads,
      heldPosts,
      sanctionsActive,
      recentAudit,
    ] = await Promise.all([
      this.prisma.user.count(),
      this.prisma.user.count({ where: { createdAt: { gte: today } } }),
      this.prisma.user.count({ where: { createdAt: { gte: week } } }),
      this.prisma.thread.count({ where: { deletedAt: null } }),
      this.prisma.thread.count({ where: { createdAt: { gte: today }, deletedAt: null } }),
      this.prisma.post.count({ where: { deletedAt: null } }),
      this.prisma.post.count({ where: { createdAt: { gte: today }, deletedAt: null } }),
      this.prisma.report.count({ where: { status: { in: ["open", "triaged"] } } }),
      this.prisma.thread.count({ where: { isHeld: true, deletedAt: null } }),
      this.prisma.post.count({ where: { isHeld: true, deletedAt: null } }),
      this.prisma.sanction.count({
        where: {
          revokedAt: null,
          type: { in: ["mute", "suspension", "ban"] },
          OR: [{ endsAt: null }, { endsAt: { gt: new Date() } }],
        },
      }),
      this.prisma.auditLog.findMany({ orderBy: { createdAt: "desc" }, take: 10 }),
    ]);

    return {
      kpis: {
        usersTotal,
        usersToday,
        users7d,
        threadsTotal,
        threadsToday,
        postsTotal,
        postsToday,
        reportsOpen,
        heldThreads,
        heldPosts,
        sanctionsActive,
      },
      recentAudit: recentAudit.map((entry) => ({
        id: entry.id,
        action: entry.action,
        actorId: entry.actorId,
        targetType: entry.targetType,
        targetId: entry.targetId,
        createdAt: entry.createdAt.toISOString(),
      })),
    };
  }

  async users(auth: RequestAuth, query: AdminUserQuery): Promise<AdminUserListResponse> {
    this.assertAdmin(auth);
    const users = await this.prisma.user.findMany({
      where: query.q
        ? {
            OR: [
              { email: { contains: query.q, mode: "insensitive" } },
              { username: { contains: query.q, mode: "insensitive" } },
              { displayName: { contains: query.q, mode: "insensitive" } },
            ],
          }
        : {},
      include: { role: true },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: query.limit + 1,
      ...(query.cursor ? { cursor: { id: query.cursor }, skip: 1 } : {}),
    });
    const hasMore = users.length > query.limit;
    const page = hasMore ? users.slice(0, query.limit) : users;
    return {
      items: page.map((user) => this.toSummary(user)),
      nextCursor: hasMore ? (page.at(-1)?.id ?? null) : null,
    };
  }

  async user(auth: RequestAuth, userId: string): Promise<AdminUserDetail> {
    this.assertAdmin(auth);
    const [user, activeSessions, mfa, sanctions, badges, reportsAgainst] = await Promise.all([
      this.prisma.user.findUnique({ where: { id: userId }, include: { role: true } }),
      this.prisma.session.count({
        where: { userId, revokedAt: null, expiresAt: { gt: new Date() } },
      }),
      this.prisma.mfaTotp.findUnique({ where: { userId } }),
      this.prisma.sanction.findMany({
        where: { userId },
        orderBy: { createdAt: "desc" },
        take: 20,
      }),
      this.prisma.userBadge.findMany({ where: { userId }, include: { badge: true } }),
      this.prisma.report.count({ where: { targetType: "user", targetId: userId } }),
    ]);
    if (!user) throw new NotFoundException({ code: "admin.not_found" });
    return {
      ...this.toSummary(user),
      activeSessions,
      mfaEnabled: Boolean(mfa?.enabledAt),
      sanctions: sanctions.map((sanction) => ({
        id: sanction.id,
        type: sanction.type,
        reason: sanction.reason,
        rule: sanction.rule,
        points: sanction.points,
        startsAt: sanction.startsAt.toISOString(),
        endsAt: sanction.endsAt?.toISOString() ?? null,
        revokedAt: sanction.revokedAt?.toISOString() ?? null,
        createdAt: sanction.createdAt.toISOString(),
      })),
      badges: badges.map(({ badge }) => ({
        key: badge.key,
        nameTr: badge.nameTr,
        nameEn: badge.nameEn,
        tier: badge.tier,
      })),
      reportsAgainst,
    };
  }

  async updateUser(
    auth: RequestAuth,
    userId: string,
    input: AdminUpdateUser,
  ): Promise<AdminUserDetail> {
    this.assertAdmin(auth);
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new NotFoundException({ code: "admin.not_found" });

    const data: {
      roleId?: string;
      trustLevel?: number;
      emailVerifiedAt?: Date | null;
    } = {};
    if (input.roleKey) {
      const role = await this.prisma.role.findUnique({ where: { key: input.roleKey } });
      if (!role) throw new NotFoundException({ code: "admin.role_not_found" });
      data.roleId = role.id;
    }
    if (input.trustLevel !== undefined) data.trustLevel = input.trustLevel;
    if (input.verifyEmail !== undefined) {
      data.emailVerifiedAt = input.verifyEmail ? new Date() : null;
    }
    if (Object.keys(data).length) {
      await this.prisma.user.update({ where: { id: userId }, data });
    }
    if (input.badgeKey) {
      const badge = await this.prisma.badge.findUnique({ where: { key: input.badgeKey } });
      if (badge) {
        await this.prisma.userBadge.upsert({
          where: { userId_badgeId: { userId, badgeId: badge.id } },
          create: { userId, badgeId: badge.id, grantedById: auth.user.id, reason: "manual" },
          update: {},
        });
      }
    }
    await this.audit.write({
      actorId: auth.user.id,
      action: "admin.user.updated",
      targetType: "user",
      targetId: userId,
      after: input,
    });
    return this.user(auth, userId);
  }

  async flags(auth: RequestAuth): Promise<AdminFlagsResponse> {
    this.assertAdmin(auth);
    const flags = await this.prisma.featureFlag.findMany({ orderBy: { key: "asc" } });
    return {
      flags: flags.map((flag) => ({
        key: flag.key,
        enabled: flag.enabled,
        updatedBy: flag.updatedBy,
        updatedAt: flag.updatedAt.toISOString(),
      })),
    };
  }

  async toggleFlag(auth: RequestAuth, key: string, enabled: boolean): Promise<AdminFlagsResponse> {
    this.assertAdmin(auth);
    await this.featureFlags.setEnabled(key, enabled, auth.user.username);
    await this.audit.write({
      actorId: auth.user.id,
      action: "admin.flag.toggled",
      targetType: "feature_flag",
      targetId: key,
      after: { enabled },
    });
    return this.flags(auth);
  }

  async metrics(
    auth: RequestAuth,
    days = 30,
  ): Promise<{
    items: Array<{
      date: string;
      usersNew: number;
      usersActive: number;
      threads: number;
      posts: number;
      reportsOpen: number;
      sanctions: number;
    }>;
  }> {
    this.assertAdmin(auth);
    const items = await this.prisma.dailyMetric.findMany({
      orderBy: { date: "desc" },
      take: Math.min(Math.max(days, 1), 365),
    });
    return {
      items: items.map((metric) => ({
        date: metric.date.toISOString().slice(0, 10),
        usersNew: metric.usersNew,
        usersActive: metric.usersActive,
        threads: metric.threads,
        posts: metric.posts,
        reportsOpen: metric.reportsOpen,
        sanctions: metric.sanctions,
      })),
    };
  }

  async auditLog(auth: RequestAuth, cursor?: string): Promise<AuditLogResponse> {
    this.assertAdmin(auth);
    const items = await this.prisma.auditLog.findMany({
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: 51,
      ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
    });
    const hasMore = items.length > 50;
    const page = hasMore ? items.slice(0, 50) : items;
    return {
      items: page.map((entry) => ({
        id: entry.id,
        actorId: entry.actorId,
        actorType: entry.actorType,
        action: entry.action,
        targetType: entry.targetType,
        targetId: entry.targetId,
        ipHash: entry.ipHash,
        createdAt: entry.createdAt.toISOString(),
      })),
      nextCursor: hasMore ? (page.at(-1)?.id ?? null) : null,
    };
  }

  async seedBadges(): Promise<void> {
    const definitions = [
      {
        key: "welcome",
        nameTr: "Hoş geldin",
        nameEn: "Welcome",
        description: "Verified email",
        tier: "bronze" as const,
      },
      {
        key: "first-post",
        nameTr: "İlk gönderi",
        nameEn: "First Post",
        description: "Created the first thread",
        tier: "bronze" as const,
      },
      {
        key: "autobiographer",
        nameTr: "Otobiyograf",
        nameEn: "Autobiographer",
        description: "Completed the profile bio",
        tier: "bronze" as const,
      },
      {
        key: "founding-member",
        nameTr: "Kurucu üye",
        nameEn: "Founding Member",
        description: "Joined in the first 30 days",
        tier: "gold" as const,
      },
    ];
    for (const definition of definitions) {
      await this.prisma.badge.upsert({
        where: { key: definition.key },
        create: { id: uuidv7(), ...definition },
        update: {
          nameTr: definition.nameTr,
          nameEn: definition.nameEn,
          description: definition.description,
          tier: definition.tier,
        },
      });
    }
  }

  private toSummary(user: {
    id: string;
    email: string;
    username: string;
    displayName: string;
    role: { key: string };
    status: string;
    trustLevel: number;
    reputation: number;
    emailVerifiedAt: Date | null;
    createdAt: Date;
    lastSeenAt: Date | null;
  }): AdminUserSummary {
    return {
      id: user.id,
      email: user.email,
      username: user.username,
      displayName: user.displayName,
      role: user.role.key,
      status: user.status,
      trustLevel: user.trustLevel,
      reputation: user.reputation,
      emailVerified: user.emailVerifiedAt !== null,
      createdAt: user.createdAt.toISOString(),
      lastSeenAt: user.lastSeenAt?.toISOString() ?? null,
    };
  }

  private assertStaff(auth: RequestAuth): void {
    if (!STAFF_ROLES.has(auth.user.roleKey)) {
      void this.audit.write({ actorId: auth.user.id, action: "admin.forbidden" });
      throw new NotFoundException({ code: "admin.not_found" });
    }
  }

  private assertAdmin(auth: RequestAuth): void {
    if (!ADMIN_ROLES.has(auth.user.roleKey)) {
      void this.audit.write({ actorId: auth.user.id, action: "admin.forbidden" });
      throw new NotFoundException({ code: "admin.not_found" });
    }
  }
}
