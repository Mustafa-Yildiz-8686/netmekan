import { Body, Controller, Get, HttpCode, Param, Post, Query, Req } from "@nestjs/common";
import type { FastifyRequest } from "fastify";
import {
  CreateDebateSchema,
  SubmitDebateRoundSchema,
  VoteDebateSchema,
  type CreateDebate,
  type DebateDetail,
  type DebateListResponse,
  type DebateSummary,
  type SubmitDebateRound,
  type VoteDebate,
} from "@netmekan/contracts";
import { ZodValidationPipe } from "../../common/zod-validation.pipe.js";
import { Public, RequirePermission } from "../../core/security/auth.decorators.js";
import { DebatesService } from "./debates.service.js";

@Controller()
export class DebatesController {
  constructor(private readonly debates: DebatesService) {}

  @Public()
  @Get("debates")
  list(@Query("status") status?: string): Promise<DebateListResponse> {
    return this.debates.list(status);
  }

  @Public()
  @Get("debates/:publicId")
  get(@Param("publicId") publicId: string, @Req() request: FastifyRequest): Promise<DebateDetail> {
    return this.debates.get(request.auth ?? null, publicId);
  }

  @RequirePermission("post:create")
  @Post("debates")
  @HttpCode(200)
  create(
    @Body(new ZodValidationPipe(CreateDebateSchema)) input: CreateDebate,
    @Req() request: FastifyRequest,
  ): Promise<DebateSummary> {
    return this.debates.create(request.auth!, input);
  }

  @RequirePermission("post:create")
  @Post("debates/:publicId/start")
  @HttpCode(200)
  start(
    @Param("publicId") publicId: string,
    @Req() request: FastifyRequest,
  ): Promise<DebateDetail> {
    return this.debates.start(request.auth!, publicId);
  }

  @RequirePermission("post:create")
  @Post("debates/:publicId/rounds")
  @HttpCode(200)
  submit(
    @Param("publicId") publicId: string,
    @Body(new ZodValidationPipe(SubmitDebateRoundSchema)) input: SubmitDebateRound,
    @Req() request: FastifyRequest,
  ): Promise<DebateDetail> {
    return this.debates.submitRound(request.auth!, publicId, input);
  }

  @RequirePermission("post:create")
  @Post("debates/:publicId/votes")
  @HttpCode(200)
  vote(
    @Param("publicId") publicId: string,
    @Body(new ZodValidationPipe(VoteDebateSchema)) input: VoteDebate,
    @Req() request: FastifyRequest,
  ): Promise<DebateDetail> {
    return this.debates.vote(request.auth!, publicId, input);
  }

  @RequirePermission("post:create")
  @Post("debates/:publicId/close")
  @HttpCode(200)
  close(
    @Param("publicId") publicId: string,
    @Req() request: FastifyRequest,
  ): Promise<DebateDetail> {
    return this.debates.close(request.auth!, publicId);
  }
}
