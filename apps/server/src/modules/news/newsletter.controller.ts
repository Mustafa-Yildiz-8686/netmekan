import { Body, Controller, Get, HttpCode, Post, Query, Req } from "@nestjs/common";
import type { FastifyRequest } from "fastify";
import {
  NewsletterConfirmSchema,
  NewsletterSubscribeSchema,
  type NewsletterConfirm,
  type NewsletterSubscriberView,
  type NewsletterSubscribe,
  type SimpleStatus,
} from "@netmekan/contracts";
import { ZodValidationPipe } from "../../common/zod-validation.pipe.js";
import { Public, RequirePermission } from "../../core/security/auth.decorators.js";
import { NewsletterService } from "./newsletter.service.js";

@Controller()
export class NewsletterController {
  constructor(private readonly newsletter: NewsletterService) {}

  @Public()
  @Post("newsletter/subscribe")
  @HttpCode(200)
  subscribe(
    @Body(new ZodValidationPipe(NewsletterSubscribeSchema)) input: NewsletterSubscribe,
    @Req() request: FastifyRequest,
  ): Promise<SimpleStatus> {
    return this.newsletter.subscribe(input, request.ip);
  }

  @Public()
  @Post("newsletter/confirm")
  @HttpCode(200)
  confirm(
    @Body(new ZodValidationPipe(NewsletterConfirmSchema)) input: NewsletterConfirm,
  ): Promise<SimpleStatus> {
    return this.newsletter.confirm(input);
  }

  @Public()
  @Get("newsletter/unsubscribe")
  @HttpCode(200)
  unsubscribe(@Query("token") token: string): Promise<SimpleStatus> {
    return this.newsletter.unsubscribe(token ?? "");
  }

  @RequirePermission("admin:access")
  @Get("admin/newsletter/subscribers")
  list(): Promise<NewsletterSubscriberView[]> {
    return this.newsletter.list();
  }
}
