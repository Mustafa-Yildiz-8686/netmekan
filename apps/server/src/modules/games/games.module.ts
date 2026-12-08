import { Module } from "@nestjs/common";
import { GamesController } from "./games.controller.js";
import { GamesService } from "./games.service.js";
import { PointsService } from "./points.service.js";

@Module({
  controllers: [GamesController],
  providers: [GamesService, PointsService],
  exports: [GamesService, PointsService],
})
export class GamesModule {}
