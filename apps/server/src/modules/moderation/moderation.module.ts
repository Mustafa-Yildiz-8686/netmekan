import { Module } from "@nestjs/common";
import { NotificationsModule } from "../notifications/notifications.module.js";
import { ModerationController } from "./moderation.controller.js";
import { ModerationService } from "./moderation.service.js";

@Module({
  imports: [NotificationsModule],
  controllers: [ModerationController],
  providers: [ModerationService],
  exports: [ModerationService],
})
export class ModerationModule {}
