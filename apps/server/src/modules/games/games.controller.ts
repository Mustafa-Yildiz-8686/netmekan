import { Body, Controller, Get, HttpCode, Param, Post, Query, Req } from "@nestjs/common";
import type { FastifyRequest } from "fastify";
import {
  StartGameSchema,
  SubmitScoreSchema,
  type AchievementView,
  type GameListResponse,
  type GameSessionView,
  type LeaderboardResponse,
  type PointsBalance,
  type ScoreResult,
  type StartGame,
  type SubmitScore,
} from "@netmekan/contracts";
import { ZodValidationPipe } from "../../common/zod-validation.pipe.js";
import { Public, RequirePermission } from "../../core/security/auth.decorators.js";
import { GamesService } from "./games.service.js";
import { PointsService } from "./points.service.js";

@Controller()
export class GamesController {
  constructor(
    private readonly games: GamesService,
    private readonly points: PointsService,
  ) {}

  @Public()
  @Get("games")
  list(@Req() request: FastifyRequest): Promise<GameListResponse> {
    return this.games.list(request.auth ?? null);
  }

  @Public()
  @Get("games/:key/leaderboard")
  leaderboard(
    @Param("key") gameKey: string,
    @Query("period") period = "all",
  ): Promise<LeaderboardResponse> {
    return this.games.leaderboard(gameKey, period);
  }

  @RequirePermission("post:create")
  @Post("games/:key/sessions")
  @HttpCode(200)
  start(
    @Param("key") gameKey: string,
    @Body(new ZodValidationPipe(StartGameSchema)) input: StartGame,
    @Req() request: FastifyRequest,
  ): Promise<GameSessionView> {
    return this.games.start(request.auth!, gameKey, input);
  }

  @RequirePermission("post:create")
  @Post("games/:key/sessions/:id/score")
  @HttpCode(200)
  submit(
    @Param("key") gameKey: string,
    @Param("id") sessionId: string,
    @Body(new ZodValidationPipe(SubmitScoreSchema)) input: SubmitScore,
    @Req() request: FastifyRequest,
  ): Promise<ScoreResult> {
    return this.games.submit(request.auth!, gameKey, sessionId, input);
  }

  @RequirePermission("user:read")
  @Get("me/points")
  myPoints(@Req() request: FastifyRequest): Promise<PointsBalance> {
    return this.points.statement(request.auth!.user.id);
  }

  @RequirePermission("user:read")
  @Get("me/achievements")
  achievements(@Req() request: FastifyRequest): Promise<AchievementView[]> {
    return this.games.achievements(request.auth!.user.id);
  }
}
