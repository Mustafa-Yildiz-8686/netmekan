import { Module } from "@nestjs/common";
import { InfrastructureModule } from "./core/infrastructure.module.js";
import { createAppLoggerModule } from "./core/logger/logger.module.js";
import { FeatureFlagsModule } from "./core/feature-flags/feature-flags.module.js";
import { HealthModule } from "./core/health/health.module.js";
import { OutboxModule } from "./core/outbox/outbox.module.js";
import { SecurityModule } from "./core/security/security.module.js";

@Module({
  imports: [
    createAppLoggerModule("api"),
    InfrastructureModule,
    FeatureFlagsModule,
    HealthModule,
    OutboxModule,
    SecurityModule,
  ],
})
export class AppModule {}
