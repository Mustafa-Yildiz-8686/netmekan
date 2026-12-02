import { Injectable, Logger } from "@nestjs/common";
import { PrismaService } from "../database/prisma.service.js";
import { ValkeyService } from "../valkey/valkey.service.js";

const CACHE_TTL_SECONDS = 60;

@Injectable()
export class FeatureFlagsService {
  private readonly logger = new Logger(FeatureFlagsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly valkey: ValkeyService,
  ) {}

  async isEnabled(key: string): Promise<boolean> {
    const cacheKey = `feature:${key}`;

    try {
      const cached = await this.valkey.connection.get(cacheKey);
      if (cached !== null) return cached === "1";
    } catch {
      // Cache is an optimisation, never a dependency.
    }

    const flag = await this.prisma.featureFlag.findUnique({ where: { key } });
    const enabled = flag?.enabled ?? false;

    try {
      await this.valkey.connection.set(cacheKey, enabled ? "1" : "0", "EX", CACHE_TTL_SECONDS);
    } catch (error: unknown) {
      this.logger.debug(
        `Could not cache feature flag ${key}: ${error instanceof Error ? error.message : "unknown"}`,
      );
    }

    return enabled;
  }

  async setEnabled(key: string, enabled: boolean, updatedBy: string): Promise<void> {
    await this.prisma.featureFlag.upsert({
      where: { key },
      create: { key, enabled, updatedBy },
      update: { enabled, updatedBy },
    });
    try {
      await this.valkey.connection.del(`feature:${key}`);
    } catch {
      // The 60 s TTL is the safety net.
    }
  }
}
