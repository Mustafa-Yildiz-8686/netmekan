import { Injectable, Logger, OnModuleInit } from "@nestjs/common";
import { AppConfigService } from "../../core/config/app-config.service.js";
import { NewsService } from "./news.service.js";

const INTERVAL_MS = 15 * 60 * 1_000;

@Injectable()
export class NewsFetcher implements OnModuleInit {
  private readonly logger = new Logger(NewsFetcher.name);
  private timer?: NodeJS.Timeout;

  constructor(
    private readonly config: AppConfigService,
    private readonly news: NewsService,
  ) {}

  onModuleInit(): void {
    if (this.config.serviceName !== "worker") return;
    this.timer = setInterval(() => {
      void this.tick();
    }, INTERVAL_MS);
    this.timer.unref();
    setTimeout(() => void this.tick(), 20_000).unref();
  }

  private async tick(): Promise<void> {
    try {
      const count = await this.news.refreshAll();
      this.logger.log(`News refresh processed ${count} items`);
    } catch (error: unknown) {
      this.logger.warn(
        `News refresh failed: ${error instanceof Error ? error.message : "unknown"}`,
      );
    }
  }
}
