import { Body, Controller, Delete, Get, HttpCode, Post, Query, Req } from "@nestjs/common";
import type { FastifyRequest } from "fastify";
import {
  PushSubscriptionInputSchema,
  type PushKey,
  type PushSubscriptionInput,
} from "@netmekan/contracts";
import { ZodValidationPipe } from "../../common/zod-validation.pipe.js";
import { RequirePermission } from "../../core/security/auth.decorators.js";
import { PushService } from "./push.service.js";

@Controller()
export class PushController {
  constructor(private readonly push: PushService) {}

  @RequirePermission("user:read")
  @Get("me/push/key")
  key(): PushKey {
    return this.push.key();
  }

  @RequirePermission("user:update")
  @Post("me/push/subscriptions")
  @HttpCode(204)
  async subscribe(
    @Body(new ZodValidationPipe(PushSubscriptionInputSchema)) input: PushSubscriptionInput,
    @Req() request: FastifyRequest,
  ): Promise<void> {
    await this.push.subscribe(request.auth!.user.id, input, request.headers["user-agent"]);
  }

  @RequirePermission("user:update")
  @Delete("me/push/subscriptions")
  @HttpCode(204)
  async unsubscribe(
    @Query("endpoint") endpoint: string,
    @Req() request: FastifyRequest,
  ): Promise<void> {
    await this.push.unsubscribe(request.auth!.user.id, endpoint ?? "");
  }

  @RequirePermission("user:read")
  @Post("me/push/test")
  @HttpCode(200)
  test(@Req() request: FastifyRequest) {
    return this.push.test(request.auth!.user.id);
  }
}
