import { Injectable, Logger } from "@nestjs/common";
import type {
  DependencyCheck,
  HealthResponse,
  ReadyResponse,
  ServiceName,
} from "@netmekan/contracts";
import { PrismaService } from "../database/prisma.service.js";
import { ValkeyService } from "../valkey/valkey.service.js";
import { APP_VERSION } from "../version.js";

@Injectable()
export class HealthService {
  private readonly logger = new Logger(HealthService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly valkey: ValkeyService,
  ) {}

  liveness(service: ServiceName): HealthResponse {
    return {
      status: "ok",
      service,
      version: APP_VERSION,
      uptimeSeconds: Number(process.uptime().toFixed(3)),
      time: new Date().toISOString(),
    };
  }

  async readiness(service: ServiceName): Promise<ReadyResponse> {
    const [database, valkey] = await Promise.all([
      this.checkDependency("database", () => this.prisma.ping()),
      this.checkDependency("valkey", () => this.valkey.ping()),
    ]);

    const ready = database.status === "up" && valkey.status === "up";
    return {
      status: ready ? "ready" : "degraded",
      service,
      checks: { database, valkey },
      version: APP_VERSION,
      time: new Date().toISOString(),
    };
  }

  private async checkDependency(
    name: string,
    probe: () => Promise<number>,
  ): Promise<DependencyCheck> {
    try {
      const latencyMs = await probe();
      return { status: "up", latencyMs };
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : "unknown error";
      this.logger.warn(`${name} readiness probe failed: ${message}`);
      return { status: "down", latencyMs: null, error: `${name} unavailable` };
    }
  }
}
