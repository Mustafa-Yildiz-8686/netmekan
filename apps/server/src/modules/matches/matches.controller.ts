import { Body, Controller, Get, HttpCode, Param, Post, Query, Req } from "@nestjs/common";
import type { FastifyRequest } from "fastify";
import {
  CreateMatchSchema,
  MatchMoveSchema,
  type CreateMatch,
  type MatchMove,
  type MatchList,
  type MatchView,
} from "@netmekan/contracts";
import { ZodValidationPipe } from "../../common/zod-validation.pipe.js";
import { Public, RequirePermission } from "../../core/security/auth.decorators.js";
import { MatchesService } from "./matches.service.js";

@Controller()
export class MatchesController {
  constructor(private readonly matches: MatchesService) {}

  @Public()
  @Get("matches")
  list(@Query("gameKey") gameKey?: string): Promise<MatchList> {
    return this.matches.list(gameKey);
  }

  @Public()
  @Get("matches/:publicId")
  get(@Param("publicId") publicId: string, @Req() request: FastifyRequest): Promise<MatchView> {
    return this.matches.get(request.auth ?? null, publicId);
  }

  @RequirePermission("post:create")
  @Post("matches")
  @HttpCode(200)
  create(
    @Body(new ZodValidationPipe(CreateMatchSchema)) input: CreateMatch,
    @Req() request: FastifyRequest,
  ): Promise<MatchView> {
    return this.matches.create(request.auth!, input.gameKey);
  }

  @RequirePermission("post:create")
  @Post("matches/:publicId/moves")
  @HttpCode(200)
  move(
    @Param("publicId") publicId: string,
    @Body(new ZodValidationPipe(MatchMoveSchema)) input: MatchMove,
    @Req() request: FastifyRequest,
  ): Promise<MatchView> {
    return this.matches.move(request.auth!, publicId, input.cell);
  }

  @RequirePermission("post:create")
  @Post("matches/:publicId/join")
  @HttpCode(200)
  join(@Param("publicId") publicId: string, @Req() request: FastifyRequest): Promise<MatchView> {
    return this.matches.join(request.auth!, publicId);
  }
}
