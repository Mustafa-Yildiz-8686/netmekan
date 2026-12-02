import { Module } from "@nestjs/common";
import { createAppLoggerModule } from "../core/logger/logger.module.js";
import { InfrastructureModule } from "../core/infrastructure.module.js";
import { HealthModule } from "../core/health/health.module.js";
import { RealtimeGateway } from "./realtime.gateway.js";

@Module({
  imports: [createAppLoggerModule("realtime"), InfrastructureModule, HealthModule],
  providers: [RealtimeGateway],
})
export class RealtimeModule {}
