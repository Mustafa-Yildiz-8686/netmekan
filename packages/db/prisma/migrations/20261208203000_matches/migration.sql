CREATE TYPE "GameMatchStatus" AS ENUM ('waiting', 'live', 'finished');
CREATE TABLE "game_matches" (
  "id" text NOT NULL,
  "public_id" text NOT NULL,
  "game_key" text NOT NULL,
  "status" "GameMatchStatus" NOT NULL DEFAULT 'waiting',
  "player_one_id" text NOT NULL,
  "player_two_id" text,
  "state" jsonb NOT NULL,
  "move_count" integer NOT NULL DEFAULT 0,
  "winner_id" text,
  "is_draw" boolean NOT NULL DEFAULT false,
  "created_at" timestamptz(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "started_at" timestamptz(6),
  "ended_at" timestamptz(6),
  CONSTRAINT "game_matches_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "game_matches_public_id_key" ON "game_matches"("public_id");
CREATE INDEX "game_matches_game_key_status_created_at_idx" ON "game_matches"("game_key", "status", "created_at");
CREATE INDEX "game_matches_player_one_id_created_at_idx" ON "game_matches"("player_one_id", "created_at");
CREATE INDEX "game_matches_player_two_id_created_at_idx" ON "game_matches"("player_two_id", "created_at");
ALTER TABLE "game_matches" ADD CONSTRAINT "game_matches_player_one_id_fkey" FOREIGN KEY ("player_one_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "game_matches" ADD CONSTRAINT "game_matches_player_two_id_fkey" FOREIGN KEY ("player_two_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
