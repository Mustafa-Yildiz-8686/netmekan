import { Global, Module } from "@nestjs/common";
import { NotificationsModule } from "../notifications/notifications.module.js";
import { ReputationService } from "./reputation.service.js";

@Global()
@Module({
  imports: [NotificationsModule],
  providers: [ReputationService],
  exports: [ReputationService],
})
export class ReputationModule {}
