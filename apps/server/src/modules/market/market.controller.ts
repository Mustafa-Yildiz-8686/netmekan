import { Body, Controller, Get, HttpCode, Param, Patch, Post, Query, Req } from "@nestjs/common";
import type { FastifyRequest } from "fastify";
import {
  BuyItemSchema,
  CheckoutSchema,
  CreateListingSchema,
  ListingStatusInputSchema,
  type BuyItem,
  type Checkout,
  type CreateListing,
  type ListingDetail,
  type ListingList,
  type ListingStatusInput,
  type ListingSummary,
  type OrderView,
  type ShopItem,
} from "@netmekan/contracts";
import { ZodValidationPipe } from "../../common/zod-validation.pipe.js";
import { Public, RequirePermission } from "../../core/security/auth.decorators.js";
import { MarketService } from "./market.service.js";
import { ShopService } from "./shop.service.js";
import { WalletService } from "./points.service.js";

@Controller()
export class MarketController {
  constructor(
    private readonly market: MarketService,
    private readonly shop: ShopService,
    private readonly wallet: WalletService,
  ) {}

  @Public()
  @Get("market/categories")
  categories() {
    return this.market.categories();
  }

  @Public()
  @Get("market/listings")
  list(
    @Query("q") q: string | undefined,
    @Query("category") category: string | undefined,
    @Query("city") city: string | undefined,
    @Query("maxPrice") maxPrice: string | undefined,
    @Req() request: FastifyRequest,
  ): Promise<ListingList> {
    return this.market.list(request.auth ?? null, {
      q,
      category,
      city,
      maxPrice: maxPrice ? Number(maxPrice) : undefined,
    });
  }

  @Public()
  @Get("market/listings/:publicId")
  detail(
    @Param("publicId") publicId: string,
    @Req() request: FastifyRequest,
  ): Promise<ListingDetail> {
    return this.market.detail(request.auth ?? null, publicId);
  }

  @RequirePermission("post:create")
  @Post("market/listings")
  @HttpCode(200)
  create(
    @Body(new ZodValidationPipe(CreateListingSchema)) input: CreateListing,
    @Req() request: FastifyRequest,
  ): Promise<ListingSummary> {
    return this.market.create(request.auth!, input);
  }

  @RequirePermission("post:create")
  @Patch("market/listings/:publicId/status")
  @HttpCode(200)
  status(
    @Param("publicId") publicId: string,
    @Body(new ZodValidationPipe(ListingStatusInputSchema)) input: ListingStatusInput,
    @Req() request: FastifyRequest,
  ): Promise<ListingSummary> {
    return this.market.setStatus(request.auth!, publicId, input.status);
  }

  @RequirePermission("post:create")
  @Post("market/listings/:publicId/favorite")
  @HttpCode(200)
  favorite(@Param("publicId") publicId: string, @Req() request: FastifyRequest) {
    return this.market.toggleFavorite(request.auth!, publicId);
  }

  @RequirePermission("post:create")
  @Post("market/listings/:publicId/contact")
  @HttpCode(200)
  contact(@Param("publicId") publicId: string, @Req() request: FastifyRequest) {
    return this.market.contact(request.auth!, publicId);
  }

  @RequirePermission("admin:access")
  @Post("market/listings/:publicId/approve")
  @HttpCode(204)
  async approve(
    @Param("publicId") publicId: string,
    @Req() request: FastifyRequest,
  ): Promise<void> {
    await this.market.approve(request.auth!, publicId);
  }

  @RequirePermission("user:read")
  @Get("shop/items")
  items(): ShopItem[] {
    return this.shop.items();
  }

  @RequirePermission("user:read")
  @Post("shop/items/:key/buy")
  @HttpCode(200)
  buy(
    @Param("key") key: string,
    @Body(new ZodValidationPipe(BuyItemSchema)) input: BuyItem,
    @Req() request: FastifyRequest,
  ) {
    return this.shop.buy(request.auth!.user.id, key, input.idempotencyKey);
  }

  @RequirePermission("user:read")
  @Get("me/inventory")
  inventory(@Req() request: FastifyRequest) {
    return this.shop.inventory(request.auth!.user.id);
  }

  @RequirePermission("user:read")
  @Post("me/inventory/:id/equip")
  @HttpCode(204)
  async equip(@Param("id") id: string, @Req() request: FastifyRequest): Promise<void> {
    await this.shop.equip(request.auth!.user.id, id);
  }

  @RequirePermission("user:read")
  @Post("payments/checkout")
  @HttpCode(200)
  checkout(
    @Body(new ZodValidationPipe(CheckoutSchema)) input: Checkout,
    @Req() request: FastifyRequest,
  ): Promise<OrderView> {
    return this.shop.checkout(request.auth!.user.id, input);
  }

  @RequirePermission("user:read")
  @Post("payments/fakepay/:publicId/pay")
  @HttpCode(200)
  fakePay(@Param("publicId") publicId: string, @Req() request: FastifyRequest): Promise<OrderView> {
    return this.shop.fakePay(request.auth!.user.id, publicId);
  }

  @Public()
  @Post("payments/webhooks/:provider")
  @HttpCode(200)
  webhook(
    @Param("provider") provider: string,
    @Body() payload: { eventId?: string; orderPublicId?: string; status?: string },
    @Req() request: FastifyRequest,
  ) {
    return this.shop.webhook(
      provider,
      request.headers["x-fakepay-signature"] as string | undefined,
      payload,
    );
  }

  @RequirePermission("user:read")
  @Get("me/orders")
  orders(@Req() request: FastifyRequest): Promise<OrderView[]> {
    return this.shop.orders(request.auth!.user.id);
  }

  @RequirePermission("admin:access")
  @Post("admin/ledger/reconciliation")
  @HttpCode(200)
  reconcile() {
    return this.wallet.reconcile();
  }
}
