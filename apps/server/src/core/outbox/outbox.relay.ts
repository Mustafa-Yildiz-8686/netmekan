import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from "@nestjs/common";
import { PrismaService } from "../database/prisma.service.js";

const POLL_INTERVAL_MS = 5_000;
const BATCH_SIZE = 50;

/**
 * Phase 0 skeleton: read unpublished outbox rows and mark them published.
 * Phase 4/5 replaces the log line with dispatch to BullMQ queues. Keeping the
 * relay separate from the API process means a slow queue never blocks a user
 * request.
 */
@Injectable()
export class OutboxRelay implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(OutboxRelay.name);
  private timer?: NodeJS.Timeout;
  private running = false;

  constructor(private readonly prisma: PrismaService) {}

  onModuleInit(): void {
    this.timer = setInterval(() => {
      void this.tick();
    }, POLL_INTERVAL_MS);
    this.timer.unref();
  }

  onModuleDestroy(): void {
    if (this.timer) clearInterval(this.timer);
  }

  private async tick(): Promise<void> {
    if (this.running) return;
    this.running = true;
    try {
      const events = await this.prisma.outboxEvent.findMany({
        where: { publishedAt: null },
        orderBy: { createdAt: "asc" },
        take: BATCH_SIZE,
      });

      if (events.length === 0) return;

      for (const event of events) {
        this.logger.log(`Relayed outbox event ${event.type} (${event.id})`);
      }

      await this.prisma.outboxEvent.updateMany({
        where: { id: { in: events.map((event) => event.id) } },
        data: { publishedAt: new Date() },
      });
    } catch (error: unknown) {
      this.logger.warn(
        `Outbox relay failed: ${error instanceof Error ? error.message : "unknown error"}`,
      );
    } finally {
      this.running = false;
    }
  }
}
