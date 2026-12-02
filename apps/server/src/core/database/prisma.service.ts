import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from "@nestjs/common";
import { NetmekanPrismaClient } from "@netmekan/db";
import { AppConfigService } from "../config/app-config.service.js";

@Injectable()
export class PrismaService extends NetmekanPrismaClient implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(PrismaService.name);

  constructor(config: AppConfigService) {
    super(config.databaseUrl);
  }

  async onModuleInit(): Promise<void> {
    try {
      await this.$connect();
      this.logger.log("Connected to PostgreSQL");
    } catch (error: unknown) {
      // Do not crash the process: /readyz must be able to report "down" and
      // the process manager can restart it if the outage persists.
      this.logger.error({ err: error }, "PostgreSQL connection failed at startup");
    }
  }

  async onModuleDestroy(): Promise<void> {
    await this.$disconnect();
  }

  /** Round-trip latency in milliseconds; throws if the DB is unreachable. */
  async ping(): Promise<number> {
    const start = performance.now();
    await this.$queryRaw`SELECT 1`;
    return Number((performance.now() - start).toFixed(2));
  }
}
