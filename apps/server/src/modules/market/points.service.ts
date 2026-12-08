import { BadRequestException, Injectable } from "@nestjs/common";
import type { PointsBalance } from "@netmekan/contracts";
import { uuidv7 } from "../../common/uuid.js";
import { PrismaService } from "../../core/database/prisma.service.js";

@Injectable()
export class WalletService {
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
    const inserted = await this.prisma.pointsLedgerEntry.createMany({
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
      skipDuplicates: true,
    });
    if (inserted.count === 0) return 0;
    await this.sync(input.userId);
    return input.amount;
  }

  async spend(input: {
    userId: string;
    amount: number;
    reason: string;
    idempotencyKey: string;
    sourceType?: string;
    sourceId?: string;
  }): Promise<number> {
    if (!Number.isInteger(input.amount) || input.amount <= 0) {
      throw new BadRequestException({ code: "points.invalid_amount" });
    }
    const transactionId = `spend:${input.idempotencyKey}`;
    const existing = await this.prisma.pointsLedgerEntry.findFirst({ where: { transactionId } });
    if (existing) return 0;
    const balance = await this.balance(input.userId);
    if (balance < input.amount) throw new BadRequestException({ code: "points.insufficient" });
    const inserted = await this.prisma.pointsLedgerEntry.createMany({
      data: [
        {
          id: uuidv7(),
          transactionId,
          accountType: "user",
          accountId: input.userId,
          delta: -input.amount,
          reason: input.reason,
          sourceType: input.sourceType,
          sourceId: input.sourceId,
        },
        {
          id: uuidv7(),
          transactionId,
          accountType: "system",
          accountId: "mint",
          delta: input.amount,
          reason: input.reason,
          sourceType: input.sourceType,
          sourceId: input.sourceId,
        },
      ],
      skipDuplicates: true,
    });
    if (inserted.count === 0) return 0;
    await this.sync(input.userId);
    return input.amount;
  }

  async reconcile(): Promise<Array<{ userId: string; cached: number; actual: number }>> {
    const cachedRows = await this.prisma.walletBalance.findMany();
    const mismatches: Array<{ userId: string; cached: number; actual: number }> = [];
    for (const row of cachedRows) {
      const actual = await this.balance(row.userId);
      if (actual !== row.balance) {
        mismatches.push({ userId: row.userId, cached: row.balance, actual });
        await this.prisma.walletBalance.update({
          where: { userId: row.userId },
          data: { balance: actual },
        });
      }
    }
    return mismatches;
  }

  private async sync(userId: string): Promise<void> {
    const actual = await this.balance(userId);
    await this.prisma.walletBalance.upsert({
      where: { userId },
      create: { userId, balance: actual },
      update: { balance: actual },
    });
  }
}
