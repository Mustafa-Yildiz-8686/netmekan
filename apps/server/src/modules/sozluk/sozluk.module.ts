import { Module } from "@nestjs/common";
import { ModerationModule } from "../moderation/moderation.module.js";
import { KnowledgeService } from "./knowledge.service.js";
import { SozlukController } from "./sozluk.controller.js";
import { SozlukService } from "./sozluk.service.js";

@Module({
  imports: [ModerationModule],
  controllers: [SozlukController],
  providers: [SozlukService, KnowledgeService],
  exports: [SozlukService, KnowledgeService],
})
export class SozlukModule {}
