import { Module } from "@nestjs/common";
import { InfrastructureModule } from "./core/infrastructure.module.js";
import { createAppLoggerModule } from "./core/logger/logger.module.js";
import { FeatureFlagsModule } from "./core/feature-flags/feature-flags.module.js";
import { JobsModule } from "./core/jobs/jobs.module.js";
import { OutboxModule } from "./core/outbox/outbox.module.js";
import { OutboxRelay } from "./core/outbox/outbox.relay.js";
import { MediaModule } from "./modules/media/media.module.js";
import { LearnLinkChecker } from "./modules/learn/learn.jobs.js";
import { NewsModule } from "./modules/news/news.module.js";

@Module({
  imports: [
    createAppLoggerModule("worker"),
    InfrastructureModule,
    FeatureFlagsModule,
    JobsModule,
    OutboxModule,
    MediaModule,
    NewsModule,
  ],
  providers: [OutboxRelay, LearnLinkChecker],
})
export class WorkerModule {}
