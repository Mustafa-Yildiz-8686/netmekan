import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from "@nestjs/common";
import { Queue, Worker } from "bullmq";
import { Redis } from "ioredis";
import { AppConfigService } from "../../core/config/app-config.service.js";
import { MediaProcessorService } from "./media.processor.js";

const QUEUE_NAME = "media";

@Injectable()
export class MediaQueueService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(MediaQueueService.name);
  private connection?: Redis;
  private queue?: Queue;
  private worker?: Worker;

  constructor(
    private readonly config: AppConfigService,
    private readonly processor: MediaProcessorService,
  ) {}

  async onModuleInit(): Promise<void> {
    this.connection = new Redis(this.config.valkeyUrl, { maxRetriesPerRequest: null });
    this.connection.on("error", (error: Error) => {
      this.logger.warn(`Media queue connection error: ${error.message}`);
    });
    this.queue = new Queue(QUEUE_NAME, {
      connection: this.connection,
      prefix: this.config.queuePrefix,
    });

    if (this.config.serviceName === "worker") {
      this.worker = new Worker(
        QUEUE_NAME,
        async (job) => {
          if (job.name === "media.orphans") {
            await this.processor.cleanupOrphans();
            return;
          }
          await this.processor.process(job.data.mediaId as string);
        },
        {
          connection: this.connection.duplicate(),
          prefix: this.config.queuePrefix,
          concurrency: 2,
        },
      );
      this.worker.on("failed", (job, error) => {
        this.logger.error(`Media job ${job?.id ?? "unknown"} failed: ${error.message}`);
      });
      await this.queue.upsertJobScheduler(
        "media-orphans",
        { every: 6 * 60 * 60 * 1_000 },
        { name: "media.orphans", data: {} },
      );
      this.logger.log("Media worker started");
    }
  }

  async enqueue(mediaId: string): Promise<void> {
    await this.queue?.add(
      "media.process",
      { mediaId },
      {
        jobId: `media-${mediaId}`,
        attempts: 3,
        backoff: { type: "exponential", delay: 2_000 },
        removeOnComplete: { count: 200 },
        removeOnFail: { count: 200 },
      },
    );
  }

  async onModuleDestroy(): Promise<void> {
    await this.worker?.close();
    await this.queue?.close();
    if (this.connection) await this.connection.quit();
  }
}
