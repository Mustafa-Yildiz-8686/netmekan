import { Injectable } from "@nestjs/common";
import type { Prisma } from "@netmekan/db";
import {
  NotificationTypeSchema,
  type NotificationListResponse,
  type NotificationPreferencesResponse,
  type NotificationQuery,
  type NotificationType,
  type NotificationView,
  type UpdateNotificationPreferences,
} from "@netmekan/contracts";
import { uuidv7 } from "../../common/uuid.js";
import { PrismaService } from "../../core/database/prisma.service.js";
import { RealtimePublisher } from "../../core/realtime/realtime.publisher.js";
import { extractMentions } from "@netmekan/markdown";

const ALL_TYPES = NotificationTypeSchema.options;
const EMAIL_DEFAULT = new Set<NotificationType>([
  "reply",
  "mention",
  "watched_thread",
  "mod",
  "system",
]);

@Injectable()
export class NotificationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly realtime: RealtimePublisher,
  ) {}

  async list(userId: string, query: NotificationQuery): Promise<NotificationListResponse> {
    const where: Prisma.NotificationWhereInput = {
      userId,
      ...(query.filter === "unread" ? { readAt: null } : {}),
    };
    const items = await this.prisma.notification.findMany({
      where,
      include: { actor: { include: { avatarMedia: true } } },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: query.limit + 1,
      ...(query.cursor ? { cursor: { id: query.cursor }, skip: 1 } : {}),
    });
    const hasMore = items.length > query.limit;
    const page = hasMore ? items.slice(0, query.limit) : items;
    return {
      items: page.map((item) => this.toView(item)),
      nextCursor: hasMore ? (page.at(-1)?.id ?? null) : null,
      unreadCount: await this.unreadCount(userId),
    };
  }

  async unreadCount(userId: string): Promise<number> {
    return this.prisma.notification.count({ where: { userId, readAt: null } });
  }

  async markRead(userId: string, ids?: string[], all?: boolean): Promise<{ count: number }> {
    const result = await this.prisma.notification.updateMany({
      where: {
        userId,
        readAt: null,
        ...(all ? {} : { id: { in: ids ?? [] } }),
      },
      data: { readAt: new Date() },
    });
    this.realtime.toUser(userId, "notif:read", { count: await this.unreadCount(userId) });
    return { count: result.count };
  }

  async preferences(userId: string): Promise<NotificationPreferencesResponse> {
    const rows = await this.prisma.notificationPreference.findMany({ where: { userId } });
    const map = new Map(rows.map((row) => [row.type, row]));
    return {
      preferences: Object.fromEntries(
        ALL_TYPES.map((type) => {
          const row = map.get(type);
          return [
            type,
            {
              inApp: row?.inApp ?? true,
              email: row?.email ?? EMAIL_DEFAULT.has(type),
              push: row?.push ?? false,
            },
          ];
        }),
      ) as NotificationPreferencesResponse["preferences"],
    };
  }

  async updatePreferences(
    userId: string,
    input: UpdateNotificationPreferences,
  ): Promise<NotificationPreferencesResponse> {
    for (const [type, value] of Object.entries(input.preferences)) {
      if (!value) continue;
      await this.prisma.notificationPreference.upsert({
        where: { userId_type: { userId, type: type as NotificationType } },
        create: {
          userId,
          type: type as NotificationType,
          inApp: value.inApp ?? true,
          email: value.email ?? true,
          push: value.push ?? false,
        },
        update: {
          ...(value.inApp !== undefined ? { inApp: value.inApp } : {}),
          ...(value.email !== undefined ? { email: value.email } : {}),
          ...(value.push !== undefined ? { push: value.push } : {}),
        },
      });
    }
    return this.preferences(userId);
  }

  async notifyPostCreated(input: {
    threadId: string;
    threadPublicId: string;
    threadTitle: string;
    postId: string;
    postNumber: number;
    authorId: string;
    authorName: string;
    replyToPostId?: string;
    bodyMd: string;
  }): Promise<void> {
    const thread = await this.prisma.thread.findUnique({
      where: { id: input.threadId },
      select: { authorId: true },
    });
    if (!thread) return;

    const recipients = new Map<string, NotificationType>();
    const add = (userId: string, type: NotificationType) => {
      if (userId === input.authorId) return;
      if (!recipients.has(userId)) recipients.set(userId, type);
    };
    add(thread.authorId, "reply");

    if (input.replyToPostId) {
      const quoted = await this.prisma.post.findUnique({
        where: { id: input.replyToPostId },
        select: { authorId: true },
      });
      if (quoted) add(quoted.authorId, "quote");
    }

    const subscriptions = await this.prisma.subscription.findMany({
      where: {
        threadId: input.threadId,
        level: { in: ["watching", "tracking"] },
        userId: { not: input.authorId },
      },
      select: { userId: true },
    });
    for (const subscription of subscriptions) add(subscription.userId, "watched_thread");

    const mentions = extractMentions(input.bodyMd);
    if (mentions.length) {
      const users = await this.prisma.user.findMany({
        where: {
          usernameNormalized: { in: mentions.map((name) => name.toLocaleLowerCase("tr-TR")) },
        },
        select: { id: true },
      });
      for (const user of users) add(user.id, "mention");
    }

    for (const [userId, type] of recipients) {
      await this.create({
        userId,
        type,
        actorId: input.authorId,
        targetType: "thread",
        targetId: input.threadId,
        data: {
          threadPublicId: input.threadPublicId,
          title: input.threadTitle,
          postNumber: input.postNumber,
          postId: input.postId,
          actorName: input.authorName,
        },
      });
    }
  }

  async notifyReaction(input: {
    targetType: "post" | "thread";
    targetId: string;
    actorId: string;
    actorName: string;
    kind: string;
  }): Promise<void> {
    if (input.targetType === "post") {
      const post = await this.prisma.post.findUnique({
        where: { id: input.targetId },
        select: {
          authorId: true,
          thread: { select: { publicId: true, title: true } },
        },
      });
      if (!post) return;
      await this.create({
        userId: post.authorId,
        type: "reaction",
        actorId: input.actorId,
        targetType: "post",
        targetId: input.targetId,
        data: {
          kind: input.kind,
          actorName: input.actorName,
          threadPublicId: post.thread.publicId,
          title: post.thread.title,
        },
      });
      return;
    }

    const thread = await this.prisma.thread.findUnique({
      where: { id: input.targetId },
      select: { authorId: true, publicId: true, title: true },
    });
    if (!thread) return;
    await this.create({
      userId: thread.authorId,
      type: "reaction",
      actorId: input.actorId,
      targetType: "thread",
      targetId: input.targetId,
      data: {
        kind: input.kind,
        actorName: input.actorName,
        threadPublicId: thread.publicId,
        title: thread.title,
      },
    });
  }

  async notifyFollow(input: {
    actorId: string;
    actorName: string;
    targetId: string;
  }): Promise<void> {
    await this.create({
      userId: input.targetId,
      type: "follow",
      actorId: input.actorId,
      targetType: "user",
      targetId: input.actorId,
      data: { actorName: input.actorName },
    });
  }

  async createSystem(userId: string, title: string, data: Record<string, unknown>): Promise<void> {
    await this.create({ userId, type: "system", data: { title, ...data } });
  }

  async createModeration(
    userId: string,
    sanctionType: string,
    reason: string,
    endsAt: Date | null,
  ): Promise<void> {
    await this.create({
      userId,
      type: "mod",
      data: {
        title: sanctionType,
        reason,
        endsAt: endsAt?.toISOString() ?? null,
      },
    });
  }

  async createDm(
    userId: string,
    actorName: string,
    conversationId: string,
    preview: string,
  ): Promise<void> {
    await this.create({
      userId,
      type: "dm",
      data: { actorName, conversationId, preview },
    });
  }

  private async create(input: {
    userId: string;
    type: NotificationType;
    actorId?: string;
    targetType?: string;
    targetId?: string;
    data: Record<string, unknown>;
  }): Promise<void> {
    if (input.userId === input.actorId) return;
    if (input.actorId && (await this.isBlockedOrMuted(input.userId, input.actorId))) return;

    const preference = await this.prisma.notificationPreference.findUnique({
      where: { userId_type: { userId: input.userId, type: input.type } },
    });
    if (preference && !preference.inApp) return;

    const notification = await this.prisma.notification.create({
      data: {
        id: uuidv7(),
        userId: input.userId,
        type: input.type,
        actorId: input.actorId,
        targetType: input.targetType,
        targetId: input.targetId,
        data: input.data as Prisma.InputJsonValue,
      },
      include: { actor: { include: { avatarMedia: true } } },
    });
    const unreadCount = await this.unreadCount(input.userId);
    this.realtime.toUser(input.userId, "notif:new", {
      notification: this.toView(notification),
      unreadCount,
    });
  }

  private async isBlockedOrMuted(userId: string, actorId: string): Promise<boolean> {
    const [block, mute] = await Promise.all([
      this.prisma.block.findFirst({
        where: {
          OR: [
            { blockerId: userId, blockedId: actorId },
            { blockerId: actorId, blockedId: userId },
          ],
        },
        select: { blockerId: true },
      }),
      this.prisma.mute.findUnique({
        where: { muterId_mutedId: { muterId: userId, mutedId: actorId } },
      }),
    ]);
    if (block) return true;
    return Boolean(mute && (!mute.until || mute.until > new Date()));
  }

  private toView(
    notification: Prisma.NotificationGetPayload<{
      include: { actor: { include: { avatarMedia: true } } };
    }>,
  ): NotificationView {
    return {
      id: notification.id,
      type: notification.type,
      actor: notification.actor
        ? {
            id: notification.actor.id,
            username: notification.actor.username,
            displayName: notification.actor.displayName,
            avatarUrl:
              notification.actor.avatarMedia?.status === "ready"
                ? `/api/v1/media/public/${notification.actor.avatarMedia.id}/128?v=${notification.actor.avatarMedia.updatedAt.getTime()}`
                : null,
          }
        : null,
      targetType: notification.targetType,
      targetId: notification.targetId,
      data: (notification.data as Record<string, unknown> | null) ?? null,
      readAt: notification.readAt?.toISOString() ?? null,
      createdAt: notification.createdAt.toISOString(),
    };
  }
}
