import { ForbiddenException, HttpException, Injectable, NotFoundException } from "@nestjs/common";
import type { Prisma } from "@netmekan/db";
import type {
  CreateReportRequest,
  CreateSanction,
  CreateWordFilter,
  HeldAction,
  HeldItem,
  LegalRequestAction,
  LegalRequestCreate,
  ReportAction,
  ReportQueueResponse,
  ReportView,
  SanctionView,
  WordFilter,
} from "@netmekan/contracts";
import { uuidv7 } from "../../common/uuid.js";
import { PrismaService } from "../../core/database/prisma.service.js";
import { AuditService } from "../../core/security/audit.service.js";
import { RateLimitService } from "../../core/security/rate-limit.service.js";
import type { RequestAuth } from "../auth/auth.types.js";
import { NotificationsService } from "../notifications/notifications.service.js";

const MOD_ROLES = new Set(["moderator", "admin", "owner"]);

export function normalizeFilterText(value: string): string {
  return value
    .toLocaleLowerCase("tr-TR")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/ı/g, "i")
    .replace(/[4@]/g, "a")
    .replace(/3/g, "e")
    .replace(/[1!]/g, "i")
    .replace(/0/g, "o")
    .replace(/[$5]/g, "s")
    .replace(/7/g, "t")
    .replace(/[^a-z0-9]/g, "");
}

@Injectable()
export class ModerationService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly rateLimiter: RateLimitService,
    private readonly notifications: NotificationsService,
  ) {}

  async report(auth: RequestAuth, input: CreateReportRequest): Promise<{ id: string }> {
    const limit = await this.rateLimiter.consume(`report:${auth.user.id}`, 10, 86_400);
    if (!limit.allowed) {
      throw new HttpException(
        { code: "moderation.rate_limited", message: "Bugün çok fazla rapor gönderdin." },
        429,
      );
    }
    await this.requireTarget(input.targetType, input.targetId);
    const existing = await this.prisma.report.findUnique({
      where: {
        reporterId_targetType_targetId: {
          reporterId: auth.user.id,
          targetType: input.targetType,
          targetId: input.targetId,
        },
      },
    });
    if (existing) return { id: existing.id };

    const report = await this.prisma.report.create({
      data: {
        id: uuidv7(),
        reporterId: auth.user.id,
        targetType: input.targetType,
        targetId: input.targetId,
        reason: input.reason,
        details: input.details,
      },
    });
    await this.audit.write({
      actorId: auth.user.id,
      action: "moderation.report.created",
      targetType: input.targetType,
      targetId: input.targetId,
      after: { reason: input.reason },
    });
    return { id: report.id };
  }

  async reportQueue(auth: RequestAuth, status?: string): Promise<ReportQueueResponse> {
    this.assertModerator(auth);
    const reports = await this.prisma.report.findMany({
      where: status && status !== "all" ? { status: status as Prisma.EnumReportStatusFilter } : {},
      include: {
        reporter: { select: { id: true, username: true, displayName: true } },
        assignee: { select: { id: true, username: true } },
      },
      orderBy: { createdAt: "asc" },
      take: 100,
    });
    return {
      items: reports.map<ReportView>((report) => ({
        id: report.id,
        reporter: report.reporter,
        targetType: report.targetType,
        targetId: report.targetId,
        reason: report.reason,
        details: report.details,
        status: report.status,
        assignee: report.assignee,
        resolution: report.resolution,
        createdAt: report.createdAt.toISOString(),
      })),
      nextCursor: null,
    };
  }

  async actOnReport(
    auth: RequestAuth,
    reportId: string,
    input: ReportAction,
  ): Promise<{ ok: true }> {
    this.assertModerator(auth);
    const report = await this.prisma.report.findUnique({ where: { id: reportId } });
    if (!report) throw new NotFoundException({ code: "moderation.not_found" });

    if (input.action === "claim") {
      await this.prisma.report.update({
        where: { id: reportId },
        data: { assigneeId: auth.user.id, status: "triaged" },
      });
    } else {
      await this.prisma.report.update({
        where: { id: reportId },
        data: {
          status: input.action === "resolve" ? "actioned" : "dismissed",
          resolution: input.resolution,
          resolvedAt: new Date(),
          assigneeId: report.assigneeId ?? auth.user.id,
        },
      });
      await this.notifications.createSystem(report.reporterId, "Raporun sonuçlandı", {
        reportId,
        outcome: input.action,
      });
    }
    await this.audit.write({
      actorId: auth.user.id,
      action: `moderation.report.${input.action}`,
      targetType: "report",
      targetId: reportId,
      after: { resolution: input.resolution ?? null },
    });
    return { ok: true };
  }

  async createSanction(auth: RequestAuth, input: CreateSanction): Promise<SanctionView> {
    this.assertModerator(auth);
    const user = await this.prisma.user.findUnique({
      where: { id: input.userId },
      include: { role: true },
    });
    if (!user) throw new NotFoundException({ code: "moderation.user_not_found" });
    if (user.role.key === "owner" && auth.user.roleKey !== "owner") {
      throw new ForbiddenException({ code: "moderation.forbidden" });
    }

    const endsAt = input.endsAt ? new Date(input.endsAt) : null;
    const sanction = await this.prisma.$transaction(async (tx) => {
      const created = await tx.sanction.create({
        data: {
          id: uuidv7(),
          userId: input.userId,
          type: input.type,
          reason: input.reason,
          rule: input.rule,
          points: input.points,
          endsAt,
          createdById: auth.user.id,
        },
      });
      if (input.type === "suspension" || input.type === "ban") {
        await tx.user.update({
          where: { id: input.userId },
          data: { status: input.type === "ban" ? "banned" : "suspended" },
        });
        await tx.session.updateMany({
          where: { userId: input.userId, revokedAt: null },
          data: { revokedAt: new Date() },
        });
      }
      if (input.type === "warning" || input.type === "note") {
        await tx.reputationEvent.create({
          data: {
            id: uuidv7(),
            userId: input.userId,
            delta: -Math.abs(input.points),
            reason: input.type,
            sourceType: "sanction",
            sourceId: created.id,
          },
        });
        if (input.points > 0) {
          await tx.user.update({
            where: { id: input.userId },
            data: { reputation: { decrement: Math.abs(input.points) } },
          });
        }
      }
      await tx.auditLog.create({
        data: {
          id: uuidv7(),
          actorId: auth.user.id,
          action: `moderation.sanction.${input.type}`,
          targetType: "user",
          targetId: input.userId,
          after: {
            reason: input.reason,
            rule: input.rule ?? null,
            endsAt: endsAt?.toISOString() ?? null,
          },
        },
      });
      return created;
    });

    await this.notifications.createModeration(input.userId, input.type, input.reason, endsAt);
    return this.toSanction(sanction);
  }

  async revokeSanction(auth: RequestAuth, sanctionId: string): Promise<{ ok: true }> {
    this.assertModerator(auth);
    const sanction = await this.prisma.sanction.findUnique({ where: { id: sanctionId } });
    if (!sanction) throw new NotFoundException({ code: "moderation.not_found" });
    await this.prisma.$transaction(async (tx) => {
      await tx.sanction.update({
        where: { id: sanctionId },
        data: { revokedAt: new Date(), revokedById: auth.user.id },
      });
      const active = await tx.sanction.count({
        where: {
          userId: sanction.userId,
          revokedAt: null,
          type: { in: ["suspension", "ban"] },
          OR: [{ endsAt: null }, { endsAt: { gt: new Date() } }],
        },
      });
      if (active === 0) {
        await tx.user.update({ where: { id: sanction.userId }, data: { status: "active" } });
      }
      await tx.auditLog.create({
        data: {
          id: uuidv7(),
          actorId: auth.user.id,
          action: "moderation.sanction.revoked",
          targetType: "sanction",
          targetId: sanctionId,
        },
      });
    });
    return { ok: true };
  }

  async sanctionsFor(auth: RequestAuth, userId: string): Promise<SanctionView[]> {
    if (auth.user.id !== userId) this.assertModerator(auth);
    const sanctions = await this.prisma.sanction.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      take: 50,
    });
    return sanctions.map((sanction) => this.toSanction(sanction));
  }

  async assertCanPost(userId: string): Promise<void> {
    const sanction = await this.prisma.sanction.findFirst({
      where: {
        userId,
        type: { in: ["mute", "suspension", "ban"] },
        revokedAt: null,
        OR: [{ endsAt: null }, { endsAt: { gt: new Date() } }],
      },
      orderBy: { createdAt: "desc" },
    });
    if (sanction) {
      throw new ForbiddenException({
        code: "moderation.muted",
        message:
          sanction.type === "mute"
            ? "Şu anda susturulmuşsun; yeni içerik gönderemezsin."
            : "Hesabın askıya alınmış durumda.",
      });
    }
  }

  async checkText(
    text: string,
    boardId?: string,
  ): Promise<{ action: "block" | "flag" | null; pattern?: string }> {
    const filters = await this.prisma.wordFilter.findMany({
      where: {
        OR: [{ scope: "global" }, ...(boardId ? [{ scope: "board" as const, boardId }] : [])],
      },
    });
    const normalizedText = normalizeFilterText(text);
    for (const filter of filters) {
      if (normalizedText.includes(normalizeFilterText(filter.pattern))) {
        if (filter.action === "block") return { action: "block", pattern: filter.pattern };
        if (filter.action === "flag") return { action: "flag", pattern: filter.pattern };
      }
    }
    return { action: null };
  }

  async heldQueue(auth: RequestAuth): Promise<{ items: HeldItem[] }> {
    this.assertModerator(auth);
    const [threads, posts] = await Promise.all([
      this.prisma.thread.findMany({
        where: { isHeld: true, deletedAt: null },
        include: { author: true },
        orderBy: { createdAt: "asc" },
        take: 50,
      }),
      this.prisma.post.findMany({
        where: { isHeld: true, deletedAt: null, postNumber: { gt: 1 } },
        include: { author: true, thread: { select: { publicId: true } } },
        orderBy: { createdAt: "asc" },
        take: 50,
      }),
    ]);
    return {
      items: [
        ...threads.map<HeldItem>((thread) => ({
          id: thread.id,
          kind: "thread",
          title: thread.title,
          bodyHtml: "",
          author: {
            id: thread.author.id,
            username: thread.author.username,
            displayName: thread.author.displayName,
          },
          createdAt: thread.createdAt.toISOString(),
          threadPublicId: thread.publicId,
        })),
        ...posts.map<HeldItem>((post) => ({
          id: post.id,
          kind: "post",
          title: null,
          bodyHtml: post.bodyHtml,
          author: {
            id: post.author.id,
            username: post.author.username,
            displayName: post.author.displayName,
          },
          createdAt: post.createdAt.toISOString(),
          threadPublicId: post.thread.publicId,
        })),
      ],
    };
  }

  async actOnHeld(
    auth: RequestAuth,
    kind: "thread" | "post",
    id: string,
    input: HeldAction,
  ): Promise<{ ok: true }> {
    this.assertModerator(auth);
    if (kind === "thread") {
      await this.prisma.thread.update({
        where: { id },
        data:
          input.action === "approve" ? { isHeld: false } : { isHeld: false, deletedAt: new Date() },
      });
    } else {
      await this.prisma.post.update({
        where: { id },
        data:
          input.action === "approve"
            ? { isHeld: false }
            : { isHeld: false, deletedAt: new Date(), deletedById: auth.user.id },
      });
    }
    await this.audit.write({
      actorId: auth.user.id,
      action: `moderation.held.${input.action}`,
      targetType: kind,
      targetId: id,
      after: { reason: input.reason ?? null },
    });
    return { ok: true };
  }

  async filters(auth: RequestAuth): Promise<WordFilter[]> {
    this.assertModerator(auth);
    const rows = await this.prisma.wordFilter.findMany({ orderBy: { createdAt: "desc" } });
    return rows.map((row) => ({
      id: row.id,
      pattern: row.pattern,
      action: row.action,
      scope: row.scope,
      boardId: row.boardId,
      replacement: row.replacement,
    }));
  }

  async createFilter(auth: RequestAuth, input: CreateWordFilter): Promise<WordFilter> {
    this.assertModerator(auth);
    const row = await this.prisma.wordFilter.create({
      data: {
        id: uuidv7(),
        pattern: input.pattern,
        action: input.action,
        scope: input.scope,
        boardId: input.scope === "board" ? (input.boardId ?? null) : null,
        replacement: input.replacement,
        createdById: auth.user.id,
      },
    });
    await this.audit.write({
      actorId: auth.user.id,
      action: "moderation.filter.created",
      targetType: "word_filter",
      targetId: row.id,
      after: { pattern: input.pattern, action: input.action },
    });
    return {
      id: row.id,
      pattern: row.pattern,
      action: row.action,
      scope: row.scope,
      boardId: row.boardId,
      replacement: row.replacement,
    };
  }

  async deleteFilter(auth: RequestAuth, id: string): Promise<void> {
    this.assertModerator(auth);
    await this.prisma.wordFilter.delete({ where: { id } }).catch(() => undefined);
    await this.audit.write({
      actorId: auth.user.id,
      action: "moderation.filter.deleted",
      targetType: "word_filter",
      targetId: id,
    });
  }

  async createLegalRequest(input: LegalRequestCreate, ip: string): Promise<{ id: string }> {
    const limit = await this.rateLimiter.consume(`legal:${ip}`, 5, 3_600);
    if (!limit.allowed) {
      throw new HttpException(
        { code: "moderation.rate_limited", message: "Çok fazla talep gönderildi." },
        429,
      );
    }
    const request = await this.prisma.legalRequest.create({
      data: {
        id: uuidv7(),
        requesterName: input.requesterName,
        requesterEmail: input.requesterEmail,
        organization: input.organization,
        url: input.url,
        claim: input.claim,
        details: input.details,
        deadline: new Date(Date.now() + 24 * 60 * 60 * 1_000),
      },
    });
    return { id: request.id };
  }

  async legalRequests(auth: RequestAuth) {
    this.assertModerator(auth);
    return this.prisma.legalRequest.findMany({ orderBy: { createdAt: "desc" }, take: 100 });
  }

  async actOnLegal(
    auth: RequestAuth,
    id: string,
    input: LegalRequestAction,
  ): Promise<{ ok: true }> {
    this.assertModerator(auth);
    await this.prisma.legalRequest.update({
      where: { id },
      data: {
        status: input.status,
        resolution: input.resolution,
        resolvedAt: input.status === "in_review" ? null : new Date(),
      },
    });
    await this.audit.write({
      actorId: auth.user.id,
      action: `moderation.legal.${input.status}`,
      targetType: "legal_request",
      targetId: id,
    });
    return { ok: true };
  }

  private assertModerator(auth: RequestAuth): void {
    if (!MOD_ROLES.has(auth.user.roleKey)) {
      void this.audit.write({ actorId: auth.user.id, action: "moderation.forbidden" });
      throw new NotFoundException({ code: "moderation.not_found" });
    }
  }

  private async requireTarget(targetType: string, targetId: string): Promise<void> {
    if (targetType === "post") {
      const post = await this.prisma.post.findUnique({ where: { id: targetId } });
      if (post && !post.deletedAt) return;
    } else if (targetType === "thread") {
      const thread = await this.prisma.thread.findUnique({ where: { id: targetId } });
      if (thread && !thread.deletedAt) return;
    } else if (targetType === "user" || targetType === "profile") {
      const user = await this.prisma.user.findUnique({ where: { id: targetId } });
      if (user) return;
    }
    throw new NotFoundException({ code: "moderation.target_not_found" });
  }

  private toSanction(sanction: {
    id: string;
    type: SanctionView["type"];
    reason: string;
    rule: string | null;
    points: number;
    startsAt: Date;
    endsAt: Date | null;
    revokedAt: Date | null;
    createdAt: Date;
  }): SanctionView {
    return {
      id: sanction.id,
      type: sanction.type,
      reason: sanction.reason,
      rule: sanction.rule,
      points: sanction.points,
      startsAt: sanction.startsAt.toISOString(),
      endsAt: sanction.endsAt?.toISOString() ?? null,
      revokedAt: sanction.revokedAt?.toISOString() ?? null,
      createdAt: sanction.createdAt.toISOString(),
    };
  }
}
