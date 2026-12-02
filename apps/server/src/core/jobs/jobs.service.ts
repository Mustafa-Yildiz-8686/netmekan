import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from "@nestjs/common";
import { Queue, Worker, type Job } from "bullmq";
import { Redis } from "ioredis";
import { AppConfigService } from "../config/app-config.service.js";

const QUEUE_NAME = "maintenance";

@Injectable()
export class JobsService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(JobsService.name);
  private connection?: Redis;
  private queue?: Queue;
  private worker?: Worker;

  constructor(private readonly config: AppConfigService) {}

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
    this.logger.log("BullMQ worker started; hello job enqueued");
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
    this.logger.warn(`No processor registered for job "${job.name}"`);
  }
}
