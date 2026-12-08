import { Module } from "@nestjs/common";
import { CinemaController } from "./cinema.controller.js";
import { CinemaService } from "./cinema.service.js";

@Module({
  controllers: [CinemaController],
  providers: [CinemaService],
  exports: [CinemaService],
})
export class CinemaModule {}
