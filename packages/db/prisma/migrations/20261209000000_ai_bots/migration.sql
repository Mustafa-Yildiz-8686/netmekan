CREATE TYPE "AiProvider" AS ENUM ('anthropic', 'openai_compatible');
CREATE TABLE "ai_credentials" (
  "id" text NOT NULL, "user_id" text NOT NULL, "provider" "AiProvider" NOT NULL, "label" text NOT NULL,
  "key_encrypted" text NOT NULL, "base_url" text, "model" text NOT NULL,
  "monthly_token_budget" integer NOT NULL DEFAULT 100000, "tokens_used" integer NOT NULL DEFAULT 0,
  "period_started_at" timestamptz(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "created_at" timestamptz(6) NOT NULL DEFAULT CURRENT_TIMESTAMP, "last_used_at" timestamptz(6),
  CONSTRAINT "ai_credentials_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "ai_credentials_user_id_idx" ON "ai_credentials"("user_id");
ALTER TABLE "ai_credentials" ADD CONSTRAINT "ai_credentials_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
CREATE TABLE "bots" (
  "id" text NOT NULL, "user_id" text NOT NULL, "owner_id" text NOT NULL, "credential_id" text,
  "persona" text NOT NULL, "created_at" timestamptz(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "bots_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "bots_user_id_key" ON "bots"("user_id");
CREATE INDEX "bots_owner_id_idx" ON "bots"("owner_id");
ALTER TABLE "bots" ADD CONSTRAINT "bots_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "bots" ADD CONSTRAINT "bots_owner_id_fkey" FOREIGN KEY ("owner_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "bots" ADD CONSTRAINT "bots_credential_id_fkey" FOREIGN KEY ("credential_id") REFERENCES "ai_credentials"("id") ON DELETE SET NULL ON UPDATE CASCADE;
