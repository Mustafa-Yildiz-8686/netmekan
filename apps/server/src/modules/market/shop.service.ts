import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import type { Checkout, OrderView, ShopItem } from "@netmekan/contracts";
import { createHmac, timingSafeEqual } from "node:crypto";
import { uuidv7 } from "../../common/uuid.js";
import { AppConfigService } from "../../core/config/app-config.service.js";
import { PrismaService } from "../../core/database/prisma.service.js";
import { WalletService } from "./points.service.js";

const PRODUCTS: Record<string, { amountMinor: number; label: string }> = {
  supporter_month: { amountMinor: 10_000, label: "Destekçi (1 ay)" },
  supporter_lifetime: { amountMinor: 25_000, label: "Destekçi (ömür boyu)" },
  np_100: { amountMinor: 5_000, label: "100 NP paketi" },
};

const SHOP: ShopItem[] = [
  { key: "frame-gold", nameTr: "Altın çerçeve", nameEn: "Gold frame", price: 50, kind: "frame" },
  { key: "theme-portal", nameTr: "Portal teması", nameEn: "Portal theme", price: 0, kind: "theme" },
  {
    key: "highlight-listing",
    nameTr: "İlanı öne çıkar (24s)",
    nameEn: "Highlight listing (24h)",
    price: 30,
    kind: "highlight",
  },
  {
    key: "badge-supporter",
    nameTr: "Destekçi rozeti",
    nameEn: "Supporter badge",
    price: 200,
    kind: "badge",
  },
];

@Injectable()
export class ShopService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly wallet: WalletService,
    private readonly config: AppConfigService,
  ) {}

  items(): ShopItem[] {
    return SHOP;
  }

  async buy(
    userId: string,
    key: string,
    idempotencyKey: string,
  ): Promise<{ itemKey: string; balance: number }> {
    const item = SHOP.find((entry) => entry.key === key);
    if (!item) throw new NotFoundException({ code: "shop.item_not_found" });
    if (item.price > 0) {
      await this.wallet.spend({
        userId,
        amount: item.price,
        reason: `shop:${item.key}`,
        idempotencyKey,
        sourceType: "shop_item",
        sourceId: item.key,
      });
    }
    const existing = await this.prisma.inventoryItem.findFirst({
      where: { userId, itemKey: item.key },
    });
    if (!existing) {
      await this.prisma.inventoryItem.create({
        data: { id: uuidv7(), userId, itemKey: item.key, equipped: item.kind === "theme" },
      });
    }
    if (item.kind === "badge") {
      const badge = await this.prisma.badge.findUnique({ where: { key: "supporter" } });
      if (badge) {
        await this.prisma.userBadge.upsert({
          where: { userId_badgeId: { userId, badgeId: badge.id } },
          create: { userId, badgeId: badge.id, reason: "shop" },
          update: {},
        });
      }
    }
    return { itemKey: item.key, balance: await this.wallet.balance(userId) };
  }

  async inventory(userId: string) {
    return this.prisma.inventoryItem.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
    });
  }

  async equip(userId: string, itemId: string): Promise<void> {
    const item = await this.prisma.inventoryItem.findUnique({ where: { id: itemId } });
    if (!item || item.userId !== userId) throw new ForbiddenException({ code: "shop.forbidden" });
    await this.prisma.$transaction([
      this.prisma.inventoryItem.updateMany({ where: { userId }, data: { equipped: false } }),
      this.prisma.inventoryItem.update({ where: { id: itemId }, data: { equipped: true } }),
    ]);
  }

  async checkout(userId: string, input: Checkout): Promise<OrderView> {
    const product = PRODUCTS[input.productKey];
    if (!product) throw new NotFoundException({ code: "shop.product_not_found" });
    const existing = await this.prisma.order.findUnique({
      where: { idempotencyKey: input.idempotencyKey },
    });
    if (existing) return this.toOrder(existing);
    const order = await this.prisma.order.create({
      data: {
        id: uuidv7(),
        publicId: uuidv7().replaceAll("-", "").slice(0, 12),
        userId,
        productKey: input.productKey,
        amountMinor: product.amountMinor,
        idempotencyKey: input.idempotencyKey,
      },
    });
    return this.toOrder(order);
  }

  async fakePay(userId: string, publicId: string): Promise<OrderView> {
    const order = await this.prisma.order.findUnique({ where: { publicId } });
    if (!order || order.userId !== userId)
      throw new NotFoundException({ code: "shop.order_not_found" });
    if (order.status === "pending") {
      await this.markPaid(order.id);
    }
    const updated = await this.prisma.order.findUniqueOrThrow({ where: { id: order.id } });
    return this.toOrder(updated);
  }

  async webhook(
    provider: string,
    signature: string | undefined,
    payload: { eventId?: string; orderPublicId?: string; status?: string },
  ): Promise<{ received: boolean }> {
    if (provider !== "fakepay") throw new NotFoundException({ code: "shop.provider_not_found" });
    const body = JSON.stringify(payload);
    const expected = createHmac("sha256", this.config.env.PAYMENT_WEBHOOK_SECRET)
      .update(body)
      .digest("hex");
    if (
      !signature ||
      signature.length !== expected.length ||
      !timingSafeEqual(Buffer.from(signature), Buffer.from(expected))
    ) {
      throw new ForbiddenException({ code: "shop.invalid_signature" });
    }
    if (!payload.eventId || !payload.orderPublicId) {
      throw new BadRequestException({ code: "shop.invalid_event" });
    }
    const seen = await this.prisma.paymentEvent.findUnique({ where: { eventId: payload.eventId } });
    if (seen) return { received: true };
    try {
      await this.prisma.paymentEvent.create({
        data: { id: uuidv7(), provider, eventId: payload.eventId, payload },
      });
    } catch {
      return { received: true };
    }
    const order = await this.prisma.order.findUnique({
      where: { publicId: payload.orderPublicId },
    });
    if (!order) return { received: true };
    if (payload.status === "paid" && order.status === "pending") {
      await this.markPaid(order.id);
    }
    if (payload.status === "refunded" && order.status === "paid") {
      await this.prisma.order.update({ where: { id: order.id }, data: { status: "refunded" } });
    }
    return { received: true };
  }

  async orders(userId: string): Promise<OrderView[]> {
    const orders = await this.prisma.order.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
    });
    return orders.map((order) => this.toOrder(order));
  }

  private async markPaid(orderId: string): Promise<void> {
    const order = await this.prisma.order.findUnique({ where: { id: orderId } });
    if (!order || order.status !== "pending") return;
    await this.prisma.order.update({
      where: { id: orderId },
      data: { status: "paid", paidAt: new Date() },
    });
    if (order.productKey === "np_100") {
      await this.wallet.award({
        userId: order.userId,
        amount: 100,
        reason: "order:np_100",
        sourceType: "order",
        sourceId: order.id,
      });
    } else {
      const badge = await this.prisma.badge.findUnique({ where: { key: "supporter" } });
      if (badge) {
        await this.prisma.userBadge.upsert({
          where: { userId_badgeId: { userId: order.userId, badgeId: badge.id } },
          create: { userId: order.userId, badgeId: badge.id, reason: order.productKey },
          update: {},
        });
      }
      const itemKey =
        order.productKey === "supporter_lifetime" ? "supporter-lifetime" : "supporter-month";
      const existing = await this.prisma.inventoryItem.findFirst({
        where: { userId: order.userId, itemKey },
      });
      if (!existing) {
        await this.prisma.inventoryItem.create({
          data: { id: uuidv7(), userId: order.userId, itemKey },
        });
      }
    }
  }

  private toOrder(order: {
    id: string;
    publicId: string;
    productKey: string;
    amountMinor: number;
    currency: string;
    status: string;
    paidAt: Date | null;
    createdAt: Date;
  }): OrderView {
    return {
      id: order.id,
      publicId: order.publicId,
      productKey: order.productKey,
      amountMinor: order.amountMinor,
      currency: order.currency,
      status: order.status as OrderView["status"],
      paidAt: order.paidAt?.toISOString() ?? null,
      createdAt: order.createdAt.toISOString(),
    };
  }
}
