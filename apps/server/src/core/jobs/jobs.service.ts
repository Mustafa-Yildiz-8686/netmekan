import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from "@nestjs/common";
import { Queue, Worker, type Job } from "bullmq";
import { Redis } from "ioredis";
import { uuidv7 } from "../../common/uuid.js";
import { AppConfigService } from "../config/app-config.service.js";
import { PrismaService } from "../database/prisma.service.js";

const QUEUE_NAME = "maintenance";
const DELETION_GRACE_DAYS = 30;

@Injectable()
export class JobsService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(JobsService.name);
  private connection?: Redis;
  private queue?: Queue;
  private worker?: Worker;

  constructor(
    private readonly config: AppConfigService,
    private readonly prisma: PrismaService,
  ) {}

  async onModuleInit(): Promise<void> {
    this.connection = new Redis(this.config.valkeyUrl, {
      maxRetriesPerRequest: null,
    });
    this.connection.on("error", (error: Error) => {
      this.logger.warn(`BullMQ connection error: ${error.message}`);
    });

    this.queue = new Queue(QUEUE_NAME, {
      connection: this.connection,
      prefix: this.config.queuePrefix,
    });

    this.worker = new Worker(
      QUEUE_NAME,
      async (job) => {
        await this.process(job);
      },
      {
        connection: this.connection.duplicate(),
        prefix: this.config.queuePrefix,
        concurrency: 1,
      },
    );
    this.worker.on("failed", (job, error) => {
      this.logger.error(`Job ${job?.name ?? "unknown"} failed: ${error.message}`);
    });

    // Demo job for Phase 0. A stable jobId makes this idempotent across
    // worker restarts: BullMQ will not add a second copy.
    await this.queue.add(
      "hello",
      { at: new Date().toISOString() },
      {
        jobId: "hello-once",
        removeOnComplete: { count: 100 },
        removeOnFail: { count: 100 },
      },
    );

    // Repeatable maintenance job. Idempotent: it only touches accounts whose
    // grace period has actually elapsed, and anonymisation is a single
    // transaction per user.
    await this.queue.upsertJobScheduler(
      "purge-deletions",
      { every: 6 * 60 * 60 * 1_000 },
      {
        name: "purge-deletions",
        data: {},
        opts: { removeOnComplete: { count: 20 }, removeOnFail: { count: 20 } },
      },
    );

    await this.queue.upsertJobScheduler(
      "cleanup-notifications",
      { every: 24 * 60 * 60 * 1_000 },
      {
        name: "cleanup-notifications",
        data: {},
        opts: { removeOnComplete: { count: 20 }, removeOnFail: { count: 20 } },
      },
    );

    await this.queue.upsertJobScheduler(
      "daily-metrics",
      { every: 24 * 60 * 60 * 1_000 },
      {
        name: "daily-metrics",
        data: {},
        opts: { removeOnComplete: { count: 20 }, removeOnFail: { count: 20 } },
      },
    );
    this.logger.log("BullMQ worker started; maintenance jobs enqueued");
  }

  async onModuleDestroy(): Promise<void> {
    await this.worker?.close();
    await this.queue?.close();
    if (this.connection) await this.connection.quit();
  }

  private async process(job: Job): Promise<void> {
    if (job.name === "hello") {
      this.logger.log(`Demo job "hello" processed (id=${job.id ?? "none"})`);
      return;
    }
    if (job.name === "purge-deletions") {
      await this.purgeDeletedAccounts();
      return;
    }
    if (job.name === "cleanup-notifications") {
      const cutoff = new Date(Date.now() - 90 * 24 * 60 * 60 * 1_000);
      const result = await this.prisma.notification.deleteMany({
        where: { createdAt: { lt: cutoff } },
      });
      this.logger.log(`Deleted ${result.count} notifications older than 90 days`);
      return;
    }
    if (job.name === "daily-metrics") {
      await this.snapshotDailyMetrics();
      return;
    }
    this.logger.warn(`No processor registered for job "${job.name}"`);
  }

  private async snapshotDailyMetrics(): Promise<void> {
    const start = new Date();
    start.setUTCHours(0, 0, 0, 0);
    const end = new Date(start.getTime() + 24 * 60 * 60 * 1_000);
    const [usersNew, usersActive, threads, posts, reportsOpen, sanctions] = await Promise.all([
      this.prisma.user.count({ where: { createdAt: { gte: start, lt: end } } }),
      this.prisma.user.count({ where: { lastSeenAt: { gte: start, lt: end } } }),
      this.prisma.thread.count({ where: { createdAt: { gte: start, lt: end }, deletedAt: null } }),
      this.prisma.post.count({ where: { createdAt: { gte: start, lt: end }, deletedAt: null } }),
      this.prisma.report.count({ where: { status: { in: ["open", "triaged"] } } }),
      this.prisma.sanction.count({
        where: {
          revokedAt: null,
          type: { in: ["mute", "suspension", "ban"] },
          OR: [{ endsAt: null }, { endsAt: { gt: new Date() } }],
        },
      }),
    ]);
    await this.prisma.dailyMetric.upsert({
      where: { date: start },
      create: { date: start, usersNew, usersActive, threads, posts, reportsOpen, sanctions },
      update: { usersNew, usersActive, threads, posts, reportsOpen, sanctions },
    });
    this.logger.log("Daily metrics snapshot written");
  }

  private async purgeDeletedAccounts(): Promise<void> {
    const cutoff = new Date(Date.now() - DELETION_GRACE_DAYS * 24 * 60 * 60 * 1_000);
    const users = await this.prisma.user.findMany({
      where: { status: "pending_deletion", deletionRequestedAt: { lte: cutoff } },
      select: { id: true, publicId: true },
      take: 100,
    });

    for (const user of users) {
      try {
        await this.prisma.$transaction(async (tx) => {
          await tx.user.update({
            where: { id: user.id },
            data: {
              status: "deleted",
              email: `deleted+${user.publicId}@deleted.invalid`,
              emailVerifiedAt: null,
              username: `deleted_${user.publicId}`,
              usernameNormalized: `deleted_${user.publicId}`,
              displayName: "Silinmiş kullanıcı",
              passwordHash: null,
              deletionRequestedAt: null,
              mustChangePassword: false,
            },
          });
          await tx.session.deleteMany({ where: { userId: user.id } });
          await tx.authToken.deleteMany({ where: { userId: user.id } });
          await tx.mfaTotp.deleteMany({ where: { userId: user.id } });
          await tx.mfaRecoveryCode.deleteMany({ where: { userId: user.id } });
          await tx.auditLog.create({
            data: {
              id: uuidv7(),
              actorId: user.id,
              actorType: "system",
              action: "auth.deletion.completed",
              targetType: "user",
              targetId: user.id,
            },
          });
        });
        this.logger.log(`Purged account ${user.publicId}`);
      } catch (error: unknown) {
        this.logger.error(
          `Failed to purge account ${user.publicId}: ${
            error instanceof Error ? error.message : "unknown"
          }`,
        );
      }
    }
  }
}
