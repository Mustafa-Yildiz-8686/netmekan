import { Module } from "@nestjs/common";
import { MarketController } from "./market.controller.js";
import { MarketService } from "./market.service.js";
import { WalletService } from "./points.service.js";
import { ShopService } from "./shop.service.js";

@Module({
  controllers: [MarketController],
  providers: [MarketService, ShopService, WalletService],
})
export class MarketModule {}
