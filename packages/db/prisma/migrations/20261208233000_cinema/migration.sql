CREATE TYPE "VideoKind" AS ENUM ('trailer', 'full', 'clip');
CREATE TYPE "PartyStatus" AS ENUM ('scheduled', 'live', 'ended');
CREATE TABLE "cinema_titles" (
  "id" text NOT NULL, "public_id" text NOT NULL, "slug" text NOT NULL, "title" text NOT NULL,
  "original_title" text NOT NULL, "year" integer, "overview" text NOT NULL, "poster_url" text,
  "backdrop_url" text, "genres" text[] NOT NULL DEFAULT '{}', "language" text NOT NULL DEFAULT 'en',
  "tmdb_id" integer, "cached_at" timestamptz(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "cinema_titles_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "cinema_titles_public_id_key" ON "cinema_titles"("public_id");
CREATE UNIQUE INDEX "cinema_titles_slug_key" ON "cinema_titles"("slug");
CREATE INDEX "cinema_titles_year_idx" ON "cinema_titles"("year");
CREATE TABLE "video_sources" (
  "id" text NOT NULL, "title_id" text NOT NULL, "provider" text NOT NULL,
  "kind" "VideoKind" NOT NULL DEFAULT 'trailer', "external_id" text NOT NULL, "licence" text,
  "is_enabled" boolean NOT NULL DEFAULT true,
  CONSTRAINT "video_sources_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "video_sources_title_id_kind_idx" ON "video_sources"("title_id", "kind");
ALTER TABLE "video_sources" ADD CONSTRAINT "video_sources_title_id_fkey" FOREIGN KEY ("title_id") REFERENCES "cinema_titles"("id") ON DELETE CASCADE ON UPDATE CASCADE;
CREATE TABLE "watch_parties" (
  "id" text NOT NULL, "public_id" text NOT NULL, "title_id" text NOT NULL, "source_id" text NOT NULL,
  "host_id" text NOT NULL, "status" "PartyStatus" NOT NULL DEFAULT 'scheduled', "is_public" boolean NOT NULL DEFAULT true,
  "state" jsonb NOT NULL, "created_at" timestamptz(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "watch_parties_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "watch_parties_public_id_key" ON "watch_parties"("public_id");
CREATE INDEX "watch_parties_status_created_at_idx" ON "watch_parties"("status", "created_at");
ALTER TABLE "watch_parties" ADD CONSTRAINT "watch_parties_title_id_fkey" FOREIGN KEY ("title_id") REFERENCES "cinema_titles"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "watch_parties" ADD CONSTRAINT "watch_parties_source_id_fkey" FOREIGN KEY ("source_id") REFERENCES "video_sources"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "watch_parties" ADD CONSTRAINT "watch_parties_host_id_fkey" FOREIGN KEY ("host_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
CREATE TABLE "watch_party_members" (
  "party_id" text NOT NULL, "user_id" text NOT NULL, "joined_at" timestamptz(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "watch_party_members_pkey" PRIMARY KEY ("party_id", "user_id")
);
ALTER TABLE "watch_party_members" ADD CONSTRAINT "watch_party_members_party_id_fkey" FOREIGN KEY ("party_id") REFERENCES "watch_parties"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "watch_party_members" ADD CONSTRAINT "watch_party_members_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
