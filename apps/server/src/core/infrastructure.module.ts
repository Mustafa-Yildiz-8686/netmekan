import { Global, Module } from "@nestjs/common";
import { AppConfigModule } from "./config/app-config.module.js";
import { PrismaModule } from "./database/prisma.module.js";
import { RealtimePublisherModule } from "./realtime/realtime.publisher.module.js";
import { StorageModule } from "./storage/storage.module.js";
import { ValkeyModule } from "./valkey/valkey.module.js";

/**
 * Infrastructure shared by api, realtime and worker. Global so feature
 * modules never repeat these imports.
 */
@Global()
@Module({
  imports: [AppConfigModule, PrismaModule, RealtimePublisherModule, StorageModule, ValkeyModule],
  exports: [AppConfigModule, PrismaModule, RealtimePublisherModule, StorageModule, ValkeyModule],
})
export class InfrastructureModule {}
