import { Module } from "@nestjs/common";
import { MediaController } from "./media.controller.js";
import { MediaProcessorService } from "./media.processor.js";
import { MediaQueueService } from "./media.queue.js";
import { MediaService } from "./media.service.js";

@Module({
  controllers: [MediaController],
  providers: [MediaService, MediaProcessorService, MediaQueueService],
  exports: [MediaService],
})
export class MediaModule {}
