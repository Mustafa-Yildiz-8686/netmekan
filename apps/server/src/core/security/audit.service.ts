import { Injectable, Logger } from "@nestjs/common";
import type { Prisma } from "@netmekan/db";
import { uuidv7 } from "../../common/uuid.js";
import { PrismaService } from "../database/prisma.service.js";

export interface AuditEventInput {
  actorId?: string;
  actorType?: "user" | "system";
  action: string;
  targetType?: string;
  targetId?: string;
  before?: Prisma.InputJsonValue;
  after?: Prisma.InputJsonValue;
  ipHash?: string;
  requestId?: string;
}

@Injectable()
export class AuditService {
  private readonly logger = new Logger(AuditService.name);

  constructor(private readonly prisma: PrismaService) {}

  async write(event: AuditEventInput): Promise<void> {
    try {
      await this.prisma.auditLog.create({
        data: {
          id: uuidv7(),
          actorId: event.actorId,
          actorType: event.actorType ?? "user",
          action: event.action,
          targetType: event.targetType,
          targetId: event.targetId,
          before: event.before,
          after: event.after,
          ipHash: event.ipHash,
          requestId: event.requestId,
        },
      });
    } catch (error: unknown) {
      // Audit failures must be visible but must not break the user's action.
      this.logger.error(
        `Audit write failed (${event.action}): ${error instanceof Error ? error.message : "unknown"}`,
      );
    }
  }
}
