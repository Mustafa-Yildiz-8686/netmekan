CREATE TYPE "GameSessionStatus" AS ENUM ('open', 'finished');

CREATE TABLE "game_sessions" (
  "id" text NOT NULL,
  "user_id" text NOT NULL,
  "game_key" text NOT NULL,
  "mode" text NOT NULL DEFAULT 'solo',
  "seed" text NOT NULL,
  "status" "GameSessionStatus" NOT NULL DEFAULT 'open',
  "score" integer,
  "duration_ms" integer,
  "moves" jsonb,
  "verified" boolean NOT NULL DEFAULT false,
  "started_at" timestamptz(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "ended_at" timestamptz(6),
  CONSTRAINT "game_sessions_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "game_sessions_game_key_score_idx" ON "game_sessions"("game_key", "score");
CREATE INDEX "game_sessions_game_key_mode_ended_at_idx" ON "game_sessions"("game_key", "mode", "ended_at");
CREATE INDEX "game_sessions_user_id_game_key_ended_at_idx" ON "game_sessions"("user_id", "game_key", "ended_at");
ALTER TABLE "game_sessions" ADD CONSTRAINT "game_sessions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "points_ledger_entries" (
  "id" text NOT NULL,
  "transaction_id" text NOT NULL,
  "account_type" text NOT NULL,
  "account_id" text NOT NULL,
  "delta" integer NOT NULL,
  "reason" text NOT NULL,
  "source_type" text,
  "source_id" text,
  "created_at" timestamptz(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "points_ledger_entries_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "points_ledger_entries_transaction_id_account_type_account_id_key" ON "points_ledger_entries"("transaction_id", "account_type", "account_id");
CREATE INDEX "points_ledger_entries_account_type_account_id_created_at_idx" ON "points_ledger_entries"("account_type", "account_id", "created_at");
CREATE INDEX "points_ledger_entries_source_type_source_id_idx" ON "points_ledger_entries"("source_type", "source_id");
