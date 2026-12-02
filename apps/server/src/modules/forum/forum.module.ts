import { Module } from "@nestjs/common";
import { ModerationModule } from "../moderation/moderation.module.js";
import { NotificationsModule } from "../notifications/notifications.module.js";
import { ForumController } from "./forum.controller.js";
import { ForumService } from "./forum.service.js";

@Module({
  imports: [NotificationsModule, ModerationModule],
  controllers: [ForumController],
  providers: [ForumService],
  exports: [ForumService],
})
export class ForumModule {}
