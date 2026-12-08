import { BadRequestException, HttpException, Injectable } from "@nestjs/common";
import type {
  NewsletterConfirm,
  NewsletterSubscriberView,
  NewsletterSubscribe,
  SimpleStatus,
} from "@netmekan/contracts";
import { isLocale, type Locale } from "@netmekan/i18n";
import { uuidv7 } from "../../common/uuid.js";
import { AppConfigService } from "../../core/config/app-config.service.js";
import { PrismaService } from "../../core/database/prisma.service.js";
import { MailService } from "../../core/mail/mail.service.js";
import { CaptchaService } from "../../core/security/captcha.service.js";
import { generateToken, hashIdentifier, hashToken } from "../../core/security/crypto.util.js";
import { RateLimitService } from "../../core/security/rate-limit.service.js";

/**
 * Double opt-in newsletter subscription. Only a hash of the token is stored;
 * the emailed link is the proof of address ownership. The same token doubles
 * as the unsubscribe token so old emails keep working.
 */
@Injectable()
export class NewsletterService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly mail: MailService,
    private readonly captcha: CaptchaService,
    private readonly rateLimiter: RateLimitService,
    private readonly config: AppConfigService,
  ) {}

  async subscribe(input: NewsletterSubscribe, ip: string): Promise<SimpleStatus> {
    if (input.website) {
      throw new BadRequestException({ code: "newsletter.invalid" });
    }
    const elapsed = Date.now() - input.startedAt;
    if (elapsed < 100 || elapsed > 24 * 60 * 60 * 1_000) {
      throw new BadRequestException({ code: "newsletter.invalid" });
    }
    const ipHash = hashIdentifier(ip, this.config.ipHashSalt);
    const limit = await this.rateLimiter.consume(`newsletter:${ipHash}`, 3, 3_600);
    if (!limit.allowed) {
      throw new HttpException(
        { code: "auth.rate_limited", message: "Çok fazla deneme. Daha sonra tekrar dene." },
        429,
      );
    }
    const captchaOk = await this.captcha.verify(input.turnstileToken, ip);
    if (!captchaOk) {
      throw new BadRequestException({ code: "auth.captcha_failed" });
    }

    const locale: Locale = isLocale(input.locale) ? input.locale : "tr";
    const token = generateToken();
    const email = input.email.trim().toLowerCase();
    const tokenHash = hashToken(token);
    const subscriber = await this.prisma.newsletterSubscriber.upsert({
      where: { email },
      create: {
        id: uuidv7(),
        email,
        locale,
        tokenHash,
        consentIpHash: ipHash,
      },
      update: {
        locale,
        tokenHash,
        unsubscribedAt: null,
      },
    });
    if (!subscriber.confirmedAt) {
      await this.mail.sendNewsletterConfirmation(email, locale, token, token);
    } else if (!subscriber.unsubscribedAt) {
      // Re-subscribing an already confirmed address restarts the double opt-in
      // so a third party cannot silently keep someone subscribed.
      await this.mail.sendNewsletterConfirmation(email, locale, token, token);
    }
    return { status: "ok", message: "newsletter_pending" };
  }

  async confirm(input: NewsletterConfirm): Promise<SimpleStatus> {
    const tokenHash = hashToken(input.token);
    const subscriber = await this.prisma.newsletterSubscriber.findUnique({
      where: { tokenHash },
    });
    if (!subscriber) {
      throw new BadRequestException({ code: "newsletter.invalid_token" });
    }
    if (subscriber.unsubscribedAt) {
      throw new BadRequestException({ code: "newsletter.unsubscribed" });
    }
    if (!subscriber.confirmedAt) {
      await this.prisma.newsletterSubscriber.update({
        where: { id: subscriber.id },
        data: { confirmedAt: new Date() },
      });
      const locale: Locale = isLocale(subscriber.locale) ? subscriber.locale : "tr";
      const token = generateToken();
      await this.mail.sendNewsletterWelcome(subscriber.email, locale, token);
      await this.prisma.newsletterSubscriber.update({
        where: { id: subscriber.id },
        data: { tokenHash: hashToken(token) },
      });
    }
    return { status: "ok", message: "newsletter_confirmed" };
  }

  async unsubscribe(token: string): Promise<SimpleStatus> {
    const tokenHash = hashToken(token);
    const subscriber = await this.prisma.newsletterSubscriber.findUnique({
      where: { tokenHash },
    });
    if (!subscriber) {
      throw new BadRequestException({ code: "newsletter.invalid_token" });
    }
    await this.prisma.newsletterSubscriber.update({
      where: { id: subscriber.id },
      data: { unsubscribedAt: new Date() },
    });
    return { status: "ok", message: "newsletter_unsubscribed" };
  }

  async list(): Promise<NewsletterSubscriberView[]> {
    const subscribers = await this.prisma.newsletterSubscriber.findMany({
      where: { confirmedAt: { not: null }, unsubscribedAt: null },
      orderBy: { confirmedAt: "desc" },
      take: 500,
    });
    return subscribers.map((subscriber) => ({
      id: subscriber.id,
      email: subscriber.email,
      locale: subscriber.locale,
      confirmedAt: subscriber.confirmedAt?.toISOString() ?? null,
      createdAt: subscriber.createdAt.toISOString(),
    }));
  }
}
