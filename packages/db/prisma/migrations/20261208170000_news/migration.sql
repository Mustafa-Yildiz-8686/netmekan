CREATE TABLE "news_sources" (
  "id" text NOT NULL,
  "name" text NOT NULL,
  "url" text NOT NULL,
  "site_url" text,
  "category" text,
  "lang" text NOT NULL DEFAULT 'tr',
  "is_active" boolean NOT NULL DEFAULT true,
  "fetch_interval_min" integer NOT NULL DEFAULT 15,
  "last_fetched_at" timestamptz(6),
  "error_count" integer NOT NULL DEFAULT 0,
  "last_error" text,
  "created_at" timestamptz(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "news_sources_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "news_sources_url_key" ON "news_sources"("url");

CREATE TABLE "news_items" (
  "id" text NOT NULL,
  "public_id" text NOT NULL,
  "source_id" text NOT NULL,
  "guid_hash" text NOT NULL,
  "url" text NOT NULL,
  "title" text NOT NULL,
  "summary" text,
  "image_url" text,
  "author" text,
  "published_at" timestamptz(6) NOT NULL,
  "lang" text NOT NULL DEFAULT 'tr',
  "category" text,
  "created_at" timestamptz(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "news_items_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "news_items_public_id_key" ON "news_items"("public_id");
CREATE UNIQUE INDEX "news_items_guid_hash_key" ON "news_items"("guid_hash");
CREATE INDEX "news_items_published_at_idx" ON "news_items"("published_at");
CREATE INDEX "news_items_source_id_published_at_idx" ON "news_items"("source_id", "published_at");
ALTER TABLE "news_items" ADD CONSTRAINT "news_items_source_id_fkey" FOREIGN KEY ("source_id") REFERENCES "news_sources"("id") ON DELETE CASCADE ON UPDATE CASCADE;
