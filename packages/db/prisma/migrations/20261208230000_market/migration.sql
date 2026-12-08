CREATE TYPE "ListingKind" AS ENUM ('sell', 'wanted', 'trade', 'free', 'service');
CREATE TYPE "ListingCondition" AS ENUM ('new', 'like_new', 'good', 'fair', 'parts');
CREATE TYPE "ListingStatus" AS ENUM ('pending', 'active', 'reserved', 'sold', 'rejected', 'expired');
CREATE TYPE "OrderStatus" AS ENUM ('pending', 'paid', 'failed', 'refunded');

CREATE TABLE "market_categories" (
  "id" text NOT NULL, "slug" text NOT NULL, "name_tr" text NOT NULL, "name_en" text NOT NULL,
  "restricted" boolean NOT NULL DEFAULT false,
  CONSTRAINT "market_categories_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "market_categories_slug_key" ON "market_categories"("slug");

CREATE TABLE "listings" (
  "id" text NOT NULL, "public_id" text NOT NULL, "seller_id" text NOT NULL, "category_id" text NOT NULL,
  "kind" "ListingKind" NOT NULL DEFAULT 'sell', "title" varchar(120) NOT NULL, "description" text NOT NULL,
  "description_html" text NOT NULL, "price_minor" integer, "condition" "ListingCondition" NOT NULL DEFAULT 'good',
  "city" text, "images" jsonb, "status" "ListingStatus" NOT NULL DEFAULT 'pending',
  "is_restricted" boolean NOT NULL DEFAULT false, "approved_at" timestamptz(6), "expires_at" timestamptz(6) NOT NULL,
  "created_at" timestamptz(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "listings_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "listings_public_id_key" ON "listings"("public_id");
CREATE INDEX "listings_status_created_at_idx" ON "listings"("status", "created_at");
CREATE INDEX "listings_category_id_status_created_at_idx" ON "listings"("category_id", "status", "created_at");
CREATE INDEX "listings_seller_id_created_at_idx" ON "listings"("seller_id", "created_at");
ALTER TABLE "listings" ADD CONSTRAINT "listings_seller_id_fkey" FOREIGN KEY ("seller_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "listings" ADD CONSTRAINT "listings_category_id_fkey" FOREIGN KEY ("category_id") REFERENCES "market_categories"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE TABLE "listing_favorites" (
  "listing_id" text NOT NULL, "user_id" text NOT NULL, "created_at" timestamptz(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "listing_favorites_pkey" PRIMARY KEY ("listing_id", "user_id")
);
ALTER TABLE "listing_favorites" ADD CONSTRAINT "listing_favorites_listing_id_fkey" FOREIGN KEY ("listing_id") REFERENCES "listings"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "listing_favorites" ADD CONSTRAINT "listing_favorites_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "saved_searches" (
  "id" text NOT NULL, "user_id" text NOT NULL, "query" text NOT NULL, "category" text, "city" text,
  "max_price_minor" integer, "created_at" timestamptz(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "saved_searches_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "saved_searches_user_id_idx" ON "saved_searches"("user_id");
ALTER TABLE "saved_searches" ADD CONSTRAINT "saved_searches_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "saved_search_listings" (
  "saved_search_id" text NOT NULL, "listing_id" text NOT NULL, "notified_at" timestamptz(6),
  CONSTRAINT "saved_search_listings_pkey" PRIMARY KEY ("saved_search_id", "listing_id")
);
ALTER TABLE "saved_search_listings" ADD CONSTRAINT "saved_search_listings_saved_search_id_fkey" FOREIGN KEY ("saved_search_id") REFERENCES "saved_searches"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "saved_search_listings" ADD CONSTRAINT "saved_search_listings_listing_id_fkey" FOREIGN KEY ("listing_id") REFERENCES "listings"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "inventory_items" (
  "id" text NOT NULL, "user_id" text NOT NULL, "item_key" text NOT NULL, "equipped" boolean NOT NULL DEFAULT false,
  "created_at" timestamptz(6) NOT NULL DEFAULT CURRENT_TIMESTAMP, "expires_at" timestamptz(6),
  CONSTRAINT "inventory_items_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "inventory_items_user_id_item_key_idx" ON "inventory_items"("user_id", "item_key");
ALTER TABLE "inventory_items" ADD CONSTRAINT "inventory_items_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "wallet_balances" (
  "user_id" text NOT NULL, "balance" integer NOT NULL DEFAULT 0, "updated_at" timestamptz(6) NOT NULL,
  CONSTRAINT "wallet_balances_pkey" PRIMARY KEY ("user_id")
);
ALTER TABLE "wallet_balances" ADD CONSTRAINT "wallet_balances_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "orders" (
  "id" text NOT NULL, "public_id" text NOT NULL, "user_id" text NOT NULL, "product_key" text NOT NULL,
  "provider" text NOT NULL DEFAULT 'fakepay', "amount_minor" integer NOT NULL, "currency" text NOT NULL DEFAULT 'TRY',
  "status" "OrderStatus" NOT NULL DEFAULT 'pending', "idempotency_key" text NOT NULL, "provider_ref" text,
  "created_at" timestamptz(6) NOT NULL DEFAULT CURRENT_TIMESTAMP, "paid_at" timestamptz(6),
  CONSTRAINT "orders_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "orders_public_id_key" ON "orders"("public_id");
CREATE UNIQUE INDEX "orders_idempotency_key_key" ON "orders"("idempotency_key");
CREATE INDEX "orders_user_id_created_at_idx" ON "orders"("user_id", "created_at");
ALTER TABLE "orders" ADD CONSTRAINT "orders_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "payment_events" (
  "id" text NOT NULL, "provider" text NOT NULL, "event_id" text NOT NULL, "payload" jsonb NOT NULL,
  "created_at" timestamptz(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "payment_events_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "payment_events_event_id_key" ON "payment_events"("event_id");
