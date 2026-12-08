import { Injectable, Logger } from "@nestjs/common";
import type { PushKey, PushSubscriptionInput } from "@netmekan/contracts";
import { uuidv7 } from "../../common/uuid.js";
import { AppConfigService } from "../../core/config/app-config.service.js";
import { PrismaService } from "../../core/database/prisma.service.js";
import webpush from "web-push";

@Injectable()
export class PushService {
  private readonly logger = new Logger(PushService.name);
  private readonly enabled: boolean;

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: AppConfigService,
  ) {
    const publicKey = config.env.VAPID_PUBLIC_KEY;
    const privateKey = config.env.VAPID_PRIVATE_KEY;
    this.enabled = Boolean(publicKey && privateKey);
    if (this.enabled) {
      webpush.setVapidDetails(config.env.VAPID_SUBJECT, publicKey!, privateKey!);
    }
  }

  key(): PushKey {
    return {
      publicKey: this.enabled ? (this.config.env.VAPID_PUBLIC_KEY ?? null) : null,
      enabled: this.enabled,
    };
  }

  async subscribe(userId: string, input: PushSubscriptionInput, userAgent?: string): Promise<void> {
    await this.prisma.pushSubscription.upsert({
      where: { endpoint: input.endpoint },
      create: {
        id: uuidv7(),
        userId,
        endpoint: input.endpoint,
        p256dh: input.p256dh,
        auth: input.auth,
        userAgent: userAgent?.slice(0, 300),
      },
      update: { userId, p256dh: input.p256dh, auth: input.auth },
    });
  }

  async unsubscribe(userId: string, endpoint: string): Promise<void> {
    await this.prisma.pushSubscription.deleteMany({ where: { userId, endpoint } });
  }

  async test(userId: string): Promise<{ sent: number; enabled: boolean }> {
    if (!this.enabled) return { sent: 0, enabled: false };
    const subscriptions = await this.prisma.pushSubscription.findMany({ where: { userId } });
    let sent = 0;
    for (const subscription of subscriptions) {
      try {
        await webpush.sendNotification(
          {
            endpoint: subscription.endpoint,
            keys: { p256dh: subscription.p256dh, auth: subscription.auth },
          },
          JSON.stringify({
            title: "netmekan",
            body: "Bildirimler çalışıyor.",
            url: "/tr/notifications",
          }),
        );
        sent += 1;
      } catch (error: unknown) {
        this.logger.warn(`Push failed: ${error instanceof Error ? error.message : "unknown"}`);
        if (
          error &&
          typeof error === "object" &&
          "statusCode" in error &&
          (error.statusCode === 404 || error.statusCode === 410)
        ) {
          await this.prisma.pushSubscription.delete({ where: { id: subscription.id } });
        }
      }
    }
    return { sent, enabled: true };
  }
}
