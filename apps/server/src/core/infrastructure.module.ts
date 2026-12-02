import { Global, Module } from "@nestjs/common";
import { AppConfigModule } from "./config/app-config.module.js";
import { PrismaModule } from "./database/prisma.module.js";
import { StorageModule } from "./storage/storage.module.js";
import { ValkeyModule } from "./valkey/valkey.module.js";

/**
 * Infrastructure shared by api, realtime and worker. Global so feature
 * modules never repeat these imports.
 */
@Global()
@Module({
  imports: [AppConfigModule, PrismaModule, StorageModule, ValkeyModule],
  exports: [AppConfigModule, PrismaModule, StorageModule, ValkeyModule],
})
export class InfrastructureModule {}
