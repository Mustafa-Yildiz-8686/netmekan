import { Body, Controller, Get, HttpCode, Param, Post, Query, Req } from "@nestjs/common";
import type { FastifyRequest } from "fastify";
import {
  CreatePollSchema,
  PollListQuerySchema,
  VotePollSchema,
  type CreatePoll,
  type PollListQuery,
  type PollListResponse,
  type StandalonePollView,
  type VotePoll,
} from "@netmekan/contracts";
import { ZodValidationPipe } from "../../common/zod-validation.pipe.js";
import { Public, RequirePermission } from "../../core/security/auth.decorators.js";
import { PollsService } from "./polls.service.js";

@Controller()
export class PollsController {
  constructor(private readonly polls: PollsService) {}

  @Public()
  @Get("polls")
  list(
    @Query(new ZodValidationPipe(PollListQuerySchema)) query: PollListQuery,
    @Req() request: FastifyRequest,
  ): Promise<PollListResponse> {
    return this.polls.list(request.auth ?? null, query.cursor, query.limit);
  }

  @Public()
  @Get("polls/:publicId")
  get(
    @Param("publicId") publicId: string,
    @Req() request: FastifyRequest,
  ): Promise<StandalonePollView> {
    return this.polls.get(request.auth ?? null, publicId);
  }

  @RequirePermission("post:create")
  @Post("polls")
  @HttpCode(200)
  create(
    @Body(new ZodValidationPipe(CreatePollSchema)) input: CreatePoll,
    @Req() request: FastifyRequest,
  ): Promise<StandalonePollView> {
    return this.polls.create(request.auth!, input);
  }

  @RequirePermission("post:create")
  @Post("polls/:publicId/votes")
  @HttpCode(200)
  vote(
    @Param("publicId") publicId: string,
    @Body(new ZodValidationPipe(VotePollSchema)) input: VotePoll,
    @Req() request: FastifyRequest,
  ): Promise<StandalonePollView> {
    return this.polls.vote(request.auth!, publicId, input);
  }
}
