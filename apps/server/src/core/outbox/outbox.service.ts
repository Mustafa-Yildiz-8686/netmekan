import { Injectable } from "@nestjs/common";
import type { Prisma } from "@netmekan/db";
import { uuidv7 } from "../../common/uuid.js";
import { PrismaService } from "../database/prisma.service.js";

export interface OutboxEventInput {
  type: string;
  aggregateType: string;
  aggregateId: string;
  payload: Prisma.InputJsonValue;
}

/**
 * Writes a domain event in the caller's transaction. The relay then publishes
 * it to BullMQ. This prevents the classic dual-write bug: database commit
 * succeeds but the queue push is lost (or vice versa).
 */
@Injectable()
export class OutboxService {
  constructor(private readonly prisma: PrismaService) {}

  async enqueue(input: OutboxEventInput): Promise<string> {
    const id = uuidv7();
    await this.prisma.outboxEvent.create({
      data: {
        id,
        type: input.type,
        aggregateType: input.aggregateType,
        aggregateId: input.aggregateId,
        payload: input.payload,
      },
    });
    return id;
  }

  /**
   * Enqueue inside an existing transaction. Use this from business services so
   * the row and its event commit atomically.
   */
  async enqueueWith(tx: Prisma.TransactionClient, input: OutboxEventInput): Promise<string> {
    const id = uuidv7();
    await tx.outboxEvent.create({
      data: {
        id,
        type: input.type,
        aggregateType: input.aggregateType,
        aggregateId: input.aggregateId,
        payload: input.payload,
      },
    });
    return id;
  }
}
