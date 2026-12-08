import { Module } from "@nestjs/common";
import { ModerationModule } from "../moderation/moderation.module.js";
import { DebatesController } from "./debates.controller.js";
import { DebatesService } from "./debates.service.js";
import { PollsController } from "./polls.controller.js";
import { PollsService } from "./polls.service.js";

@Module({
  imports: [ModerationModule],
  controllers: [PollsController, DebatesController],
  providers: [PollsService, DebatesService],
})
export class PollsModule {}
