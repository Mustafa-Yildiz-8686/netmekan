import { Injectable } from "@nestjs/common";
import { uuidv7 } from "../../common/uuid.js";
import { PrismaService } from "../../core/database/prisma.service.js";
import { NotificationsService } from "../notifications/notifications.service.js";

@Injectable()
export class ReputationService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
  ) {}

  async add(input: {
    userId: string;
    delta: number;
    reason: string;
    sourceType?: string;
    sourceId?: string;
  }): Promise<void> {
    if (input.delta === 0) return;
    await this.prisma.$transaction([
      this.prisma.reputationEvent.create({
        data: {
          id: uuidv7(),
          userId: input.userId,
          delta: input.delta,
          reason: input.reason,
          sourceType: input.sourceType,
          sourceId: input.sourceId,
        },
      }),
      this.prisma.user.update({
        where: { id: input.userId },
        data: { reputation: { increment: input.delta } },
      }),
    ]);
  }

  async award(userId: string, key: string, grantedById?: string): Promise<void> {
    const badge = await this.prisma.badge.findUnique({ where: { key } });
    if (!badge) return;
    const existing = await this.prisma.userBadge.findUnique({
      where: { userId_badgeId: { userId, badgeId: badge.id } },
    });
    if (existing) return;
    await this.prisma.userBadge.create({
      data: {
        userId,
        badgeId: badge.id,
        grantedById,
        reason: "automatic",
      },
    });
    await this.notifications.createSystem(userId, `badge:${badge.key}`, {
      badgeKey: badge.key,
      nameTr: badge.nameTr,
      nameEn: badge.nameEn,
    });
  }
}
