CREATE TABLE "sozluk_topics" (
  "id" text NOT NULL,
  "public_id" text NOT NULL,
  "title" text NOT NULL,
  "title_normalized" text NOT NULL,
  "created_by_id" text,
  "entry_count" integer NOT NULL DEFAULT 0,
  "favorite_count" integer NOT NULL DEFAULT 0,
  "last_entry_at" timestamptz(6),
  "created_at" timestamptz(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "sozluk_topics_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "sozluk_topics_public_id_key" ON "sozluk_topics"("public_id");
CREATE UNIQUE INDEX "sozluk_topics_title_normalized_key" ON "sozluk_topics"("title_normalized");
CREATE INDEX "sozluk_topics_last_entry_at_idx" ON "sozluk_topics"("last_entry_at");

CREATE TABLE "sozluk_entries" (
  "id" text NOT NULL,
  "public_id" text NOT NULL,
  "topic_id" text NOT NULL,
  "author_id" text NOT NULL,
  "entry_number" integer NOT NULL,
  "body_md" text NOT NULL,
  "body_html" text NOT NULL,
  "plain_text" text NOT NULL,
  "is_novice" boolean NOT NULL DEFAULT false,
  "favorite_count" integer NOT NULL DEFAULT 0,
  "edited_at" timestamptz(6),
  "deleted_at" timestamptz(6),
  "created_at" timestamptz(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "sozluk_entries_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "sozluk_entries_public_id_key" ON "sozluk_entries"("public_id");
CREATE UNIQUE INDEX "sozluk_entries_topic_id_entry_number_key" ON "sozluk_entries"("topic_id", "entry_number");
CREATE INDEX "sozluk_entries_topic_id_created_at_idx" ON "sozluk_entries"("topic_id", "created_at");
CREATE INDEX "sozluk_entries_author_id_created_at_idx" ON "sozluk_entries"("author_id", "created_at");
CREATE INDEX "sozluk_entries_created_at_favorite_count_idx" ON "sozluk_entries"("created_at", "favorite_count");
ALTER TABLE "sozluk_entries" ADD CONSTRAINT "sozluk_entries_topic_id_fkey" FOREIGN KEY ("topic_id") REFERENCES "sozluk_topics"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "sozluk_entries" ADD CONSTRAINT "sozluk_entries_author_id_fkey" FOREIGN KEY ("author_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "sozluk_favorites" (
  "entry_id" text NOT NULL,
  "user_id" text NOT NULL,
  "created_at" timestamptz(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "sozluk_favorites_pkey" PRIMARY KEY ("entry_id", "user_id")
);
CREATE INDEX "sozluk_favorites_user_id_idx" ON "sozluk_favorites"("user_id");
ALTER TABLE "sozluk_favorites" ADD CONSTRAINT "sozluk_favorites_entry_id_fkey" FOREIGN KEY ("entry_id") REFERENCES "sozluk_entries"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "sozluk_favorites" ADD CONSTRAINT "sozluk_favorites_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "sozluk_topic_follows" (
  "topic_id" text NOT NULL,
  "user_id" text NOT NULL,
  "created_at" timestamptz(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "sozluk_topic_follows_pkey" PRIMARY KEY ("topic_id", "user_id")
);
CREATE INDEX "sozluk_topic_follows_user_id_idx" ON "sozluk_topic_follows"("user_id");
ALTER TABLE "sozluk_topic_follows" ADD CONSTRAINT "sozluk_topic_follows_topic_id_fkey" FOREIGN KEY ("topic_id") REFERENCES "sozluk_topics"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "sozluk_topic_follows" ADD CONSTRAINT "sozluk_topic_follows_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "knowledge_cache" (
  "key" text NOT NULL,
  "payload" jsonb NOT NULL,
  "expires_at" timestamptz(6) NOT NULL,
  "created_at" timestamptz(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "knowledge_cache_pkey" PRIMARY KEY ("key")
);
CREATE INDEX "knowledge_cache_expires_at_idx" ON "knowledge_cache"("expires_at");
