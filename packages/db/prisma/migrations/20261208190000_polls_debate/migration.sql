CREATE TYPE "StandalonePollKind" AS ENUM ('single', 'multiple', 'ranked');
CREATE TYPE "ResultsVisibility" AS ENUM ('always', 'after_vote', 'after_close');
CREATE TYPE "DebateStatus" AS ENUM ('scheduled', 'live', 'voting', 'finished');

CREATE TABLE "standalone_polls" (
  "id" text NOT NULL,
  "public_id" text NOT NULL,
  "question" varchar(200) NOT NULL,
  "kind" "StandalonePollKind" NOT NULL DEFAULT 'single',
  "max_choices" integer NOT NULL DEFAULT 1,
  "closes_at" timestamptz(6),
  "results_visibility" "ResultsVisibility" NOT NULL DEFAULT 'after_vote',
  "allow_change" boolean NOT NULL DEFAULT false,
  "min_trust_level" integer NOT NULL DEFAULT 0,
  "is_anonymous" boolean NOT NULL DEFAULT true,
  "created_by_id" text NOT NULL,
  "created_at" timestamptz(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "standalone_polls_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "standalone_polls_public_id_key" ON "standalone_polls"("public_id");
CREATE INDEX "standalone_polls_created_at_idx" ON "standalone_polls"("created_at");
ALTER TABLE "standalone_polls" ADD CONSTRAINT "standalone_polls_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "standalone_poll_options" (
  "id" text NOT NULL,
  "poll_id" text NOT NULL,
  "label" varchar(120) NOT NULL,
  "position" integer NOT NULL DEFAULT 0,
  CONSTRAINT "standalone_poll_options_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "standalone_poll_options_poll_id_position_idx" ON "standalone_poll_options"("poll_id", "position");
ALTER TABLE "standalone_poll_options" ADD CONSTRAINT "standalone_poll_options_poll_id_fkey" FOREIGN KEY ("poll_id") REFERENCES "standalone_polls"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "standalone_poll_votes" (
  "id" text NOT NULL,
  "poll_id" text NOT NULL,
  "option_id" text NOT NULL,
  "user_id" text NOT NULL,
  "rank" integer NOT NULL DEFAULT 1,
  "created_at" timestamptz(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "standalone_poll_votes_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "standalone_poll_votes_poll_id_user_id_option_id_key" ON "standalone_poll_votes"("poll_id", "user_id", "option_id");
CREATE INDEX "standalone_poll_votes_poll_id_option_id_idx" ON "standalone_poll_votes"("poll_id", "option_id");
CREATE INDEX "standalone_poll_votes_poll_id_user_id_idx" ON "standalone_poll_votes"("poll_id", "user_id");
ALTER TABLE "standalone_poll_votes" ADD CONSTRAINT "standalone_poll_votes_poll_id_fkey" FOREIGN KEY ("poll_id") REFERENCES "standalone_polls"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "standalone_poll_votes" ADD CONSTRAINT "standalone_poll_votes_option_id_fkey" FOREIGN KEY ("option_id") REFERENCES "standalone_poll_options"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "standalone_poll_votes" ADD CONSTRAINT "standalone_poll_votes_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "debates" (
  "id" text NOT NULL,
  "public_id" text NOT NULL,
  "motion" varchar(240) NOT NULL,
  "format" text NOT NULL DEFAULT 'oxford',
  "topic" text,
  "pro_user_id" text NOT NULL,
  "con_user_id" text NOT NULL,
  "created_by_id" text NOT NULL,
  "moderator_id" text,
  "status" "DebateStatus" NOT NULL DEFAULT 'scheduled',
  "starts_at" timestamptz(6) NOT NULL,
  "current_round" integer NOT NULL DEFAULT 0,
  "round_seconds" integer NOT NULL DEFAULT 300,
  "round_deadline" timestamptz(6),
  "closed_at" timestamptz(6),
  "winner_side" text,
  "created_at" timestamptz(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "debates_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "debates_public_id_key" ON "debates"("public_id");
CREATE INDEX "debates_status_starts_at_idx" ON "debates"("status", "starts_at");
ALTER TABLE "debates" ADD CONSTRAINT "debates_pro_user_id_fkey" FOREIGN KEY ("pro_user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "debates" ADD CONSTRAINT "debates_con_user_id_fkey" FOREIGN KEY ("con_user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "debates" ADD CONSTRAINT "debates_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "debates" ADD CONSTRAINT "debates_moderator_id_fkey" FOREIGN KEY ("moderator_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

CREATE TABLE "debate_rounds" (
  "id" text NOT NULL,
  "debate_id" text NOT NULL,
  "side" text NOT NULL,
  "round_no" integer NOT NULL,
  "body_md" text NOT NULL,
  "body_html" text NOT NULL,
  "plain_text" text NOT NULL,
  "created_at" timestamptz(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "debate_rounds_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "debate_rounds_debate_id_side_round_no_key" ON "debate_rounds"("debate_id", "side", "round_no");
ALTER TABLE "debate_rounds" ADD CONSTRAINT "debate_rounds_debate_id_fkey" FOREIGN KEY ("debate_id") REFERENCES "debates"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "debate_votes" (
  "debate_id" text NOT NULL,
  "user_id" text NOT NULL,
  "phase" text NOT NULL,
  "choice" text NOT NULL,
  "created_at" timestamptz(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "debate_votes_pkey" PRIMARY KEY ("debate_id", "user_id", "phase")
);
ALTER TABLE "debate_votes" ADD CONSTRAINT "debate_votes_debate_id_fkey" FOREIGN KEY ("debate_id") REFERENCES "debates"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "debate_votes" ADD CONSTRAINT "debate_votes_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
