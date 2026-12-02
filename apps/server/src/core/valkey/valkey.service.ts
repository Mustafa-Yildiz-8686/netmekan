import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from "@nestjs/common";
import { Redis } from "ioredis";
import { AppConfigService } from "../config/app-config.service.js";

@Injectable()
export class ValkeyService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(ValkeyService.name);
  private readonly client: Redis;

  constructor(config: AppConfigService) {
    this.client = new Redis(config.valkeyUrl, {
      lazyConnect: true,
      maxRetriesPerRequest: 1,
      enableOfflineQueue: false,
      retryStrategy: (attempt: number) => Math.min(attempt * 250, 5_000),
    });
    this.client.on("error", (error: Error) => {
      this.logger.warn(`Valkey connection error: ${error.message}`);
    });
  }

  async onModuleInit(): Promise<void> {
    const timeout = new Promise<never>((_, reject) => {
      setTimeout(() => reject(new Error("Valkey connect timeout")), 3_000).unref();
    });
    try {
      await Promise.race([this.client.connect(), timeout]);
      this.logger.log("Connected to Valkey");
    } catch (error: unknown) {
      this.logger.warn(
        `Valkey not ready at startup: ${error instanceof Error ? error.message : "unknown error"}`,
      );
    }
  }

  async onModuleDestroy(): Promise<void> {
    if (this.client.status === "end") return;
    try {
      await this.client.quit();
    } catch {
      this.client.disconnect();
    }
  }

  get connection(): Redis {
    return this.client;
  }

  async ping(): Promise<number> {
    if (this.client.status !== "ready") {
      throw new Error(`Valkey is not ready (status: ${this.client.status})`);
    }
    const start = performance.now();
    const reply = await this.client.ping();
    if (reply !== "PONG") {
      throw new Error(`Unexpected Valkey reply: ${reply}`);
    }
    return Number((performance.now() - start).toFixed(2));
  }
}
