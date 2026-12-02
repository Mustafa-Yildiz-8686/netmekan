import { Module } from "@nestjs/common";
import { InfrastructureModule } from "./core/infrastructure.module.js";
import { createAppLoggerModule } from "./core/logger/logger.module.js";
import { FeatureFlagsModule } from "./core/feature-flags/feature-flags.module.js";
import { JobsModule } from "./core/jobs/jobs.module.js";
import { OutboxModule } from "./core/outbox/outbox.module.js";
import { OutboxRelay } from "./core/outbox/outbox.relay.js";

@Module({
  imports: [
    createAppLoggerModule("worker"),
    InfrastructureModule,
    FeatureFlagsModule,
    JobsModule,
    OutboxModule,
  ],
  providers: [OutboxRelay],
})
export class WorkerModule {}
