import { Body, Controller, Get, HttpCode, Param, Post, Req } from "@nestjs/common";
import type { FastifyRequest } from "fastify";
import {
  AiCredentialInputSchema,
  AskBotSchema,
  BotInputSchema,
  type AiCredentialInput,
  type AiCredentialView,
  type AskBot,
  type BotInput,
  type BotReply,
  type BotView,
} from "@netmekan/contracts";
import { ZodValidationPipe } from "../../common/zod-validation.pipe.js";
import { RequirePermission } from "../../core/security/auth.decorators.js";
import { AiService } from "./ai.service.js";

@Controller()
export class AiController {
  constructor(private readonly ai: AiService) {}

  @RequirePermission("user:read")
  @Get("me/ai/credentials")
  credentials(@Req() request: FastifyRequest): Promise<AiCredentialView[]> {
    return this.ai.credentials(request.auth!.user.id);
  }

  @RequirePermission("user:update")
  @Post("me/ai/credentials")
  @HttpCode(200)
  add(
    @Body(new ZodValidationPipe(AiCredentialInputSchema)) input: AiCredentialInput,
    @Req() request: FastifyRequest,
  ): Promise<AiCredentialView> {
    return this.ai.addCredential(request.auth!, input);
  }

  @RequirePermission("user:read")
  @Get("me/bots")
  bots(@Req() request: FastifyRequest): Promise<BotView[]> {
    return this.ai.bots(request.auth!);
  }

  @RequirePermission("post:create")
  @Post("me/bots")
  @HttpCode(200)
  createBot(
    @Body(new ZodValidationPipe(BotInputSchema)) input: BotInput,
    @Req() request: FastifyRequest,
  ): Promise<BotView> {
    return this.ai.createBot(request.auth!, input);
  }

  @RequirePermission("post:create")
  @Post("me/bots/:id/ask")
  @HttpCode(200)
  ask(
    @Param("id") id: string,
    @Body(new ZodValidationPipe(AskBotSchema)) input: AskBot,
    @Req() request: FastifyRequest,
  ): Promise<BotReply> {
    return this.ai.ask(request.auth!, id, input);
  }
}
