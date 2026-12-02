import { Controller, Get, Res } from "@nestjs/common";
import type { FastifyReply } from "fastify";
import type { HealthResponse, ReadyResponse } from "@netmekan/contracts";
import { Public } from "../security/auth.decorators.js";
import { AppConfigService } from "../config/app-config.service.js";
import { HealthService } from "./health.service.js";

@Public()
@Controller()
export class HealthController {
  constructor(
    private readonly health: HealthService,
    private readonly config: AppConfigService,
  ) {}

  @Get("healthz")
  healthz(): HealthResponse {
    return this.health.liveness(this.config.serviceName);
  }

  @Get("readyz")
  async readyz(@Res({ passthrough: true }) reply: FastifyReply): Promise<ReadyResponse> {
    const result = await this.health.readiness(this.config.serviceName);
    reply.status(result.status === "ready" ? 200 : 503);
    return result;
  }
}
