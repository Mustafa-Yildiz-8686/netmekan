import { BadRequestException, Injectable } from "@nestjs/common";
import type { PointsBalance } from "@netmekan/contracts";
import { uuidv7 } from "../../common/uuid.js";
import { PrismaService } from "../../core/database/prisma.service.js";

@Injectable()
export class PointsService {
  constructor(private readonly prisma: PrismaService) {}

  async balance(userId: string): Promise<number> {
    const result = await this.prisma.pointsLedgerEntry.aggregate({
      where: { accountType: "user", accountId: userId },
      _sum: { delta: true },
    });
    return result._sum.delta ?? 0;
  }

  async statement(userId: string): Promise<PointsBalance> {
    const entries = await this.prisma.pointsLedgerEntry.findMany({
      where: { accountType: "user", accountId: userId },
      orderBy: { createdAt: "desc" },
      take: 20,
    });
    return {
      balance: entries.reduce((sum, entry) => sum + entry.delta, 0),
      recent: entries.map((entry) => ({
        id: entry.id,
        delta: entry.delta,
        reason: entry.reason,
        createdAt: entry.createdAt.toISOString(),
      })),
    };
  }

  /**
   * Grants points with a matching negative system entry (double-entry). The
   * transaction id is unique per source, so a retried job cannot double-pay.
   */
  async award(input: {
    userId: string;
    amount: number;
    reason: string;
    sourceType: string;
    sourceId: string;
  }): Promise<number> {
    if (!Number.isInteger(input.amount) || input.amount <= 0) {
      throw new BadRequestException({ code: "points.invalid_amount" });
    }
    const transactionId = `${input.sourceType}:${input.sourceId}`;
    const existing = await this.prisma.pointsLedgerEntry.findFirst({
      where: { transactionId },
    });
    if (existing) return 0;
    await this.prisma.pointsLedgerEntry.createMany({
      data: [
        {
          id: uuidv7(),
          transactionId,
          accountType: "user",
          accountId: input.userId,
          delta: input.amount,
          reason: input.reason,
          sourceType: input.sourceType,
          sourceId: input.sourceId,
        },
        {
          id: uuidv7(),
          transactionId,
          accountType: "system",
          accountId: "mint",
          delta: -input.amount,
          reason: input.reason,
          sourceType: input.sourceType,
          sourceId: input.sourceId,
        },
      ],
    });
    return input.amount;
  }
}
