import {
  BadRequestException,
  Body,
  Controller,
  HttpCode,
  HttpException,
  Post,
  Req,
} from "@nestjs/common";
import type { FastifyRequest } from "fastify";
import { ContactRequestSchema, type ContactRequest, type SimpleStatus } from "@netmekan/contracts";
import { ZodValidationPipe } from "../../common/zod-validation.pipe.js";
import { AppConfigService } from "../../core/config/app-config.service.js";
import { MailService } from "../../core/mail/mail.service.js";
import { Public } from "../../core/security/auth.decorators.js";
import { CaptchaService } from "../../core/security/captcha.service.js";
import { hashIdentifier } from "../../core/security/crypto.util.js";
import { RateLimitService } from "../../core/security/rate-limit.service.js";

@Controller()
export class ContactController {
  constructor(
    private readonly config: AppConfigService,
    private readonly captcha: CaptchaService,
    private readonly mail: MailService,
    private readonly rateLimiter: RateLimitService,
  ) {}

  @Public()
  @Post("contact")
  @HttpCode(200)
  async submit(
    @Body(new ZodValidationPipe(ContactRequestSchema)) input: ContactRequest,
    @Req() request: FastifyRequest,
  ): Promise<SimpleStatus> {
    if (input.website) {
      throw new BadRequestException({ code: "contact.invalid", message: "Form doğrulanamadı." });
    }
    const elapsed = Date.now() - input.startedAt;
    if (elapsed < 100 || elapsed > 24 * 60 * 60 * 1_000) {
      throw new BadRequestException({ code: "contact.invalid", message: "Form doğrulanamadı." });
    }

    const ipHash = hashIdentifier(request.ip, this.config.ipHashSalt);
    const limit = await this.rateLimiter.consume(`contact:${ipHash}`, 3, 3_600);
    if (!limit.allowed) {
      throw new HttpException(
        {
          code: "auth.rate_limited",
          message: "Çok fazla mesaj gönderdin. Daha sonra tekrar dene.",
        },
        429,
      );
    }

    const captchaOk = await this.captcha.verify(input.turnstileToken, request.ip);
    if (!captchaOk) {
      throw new BadRequestException({
        code: "auth.captcha_failed",
        message: "Bot doğrulaması başarısız oldu.",
      });
    }

    await this.mail.sendContactMessage({
      name: input.name,
      email: input.email,
      subject: input.subject,
      message: input.message,
      ipHash,
      requestId: request.id,
    });

    return { status: "ok", message: "contact_sent" };
  }
}
