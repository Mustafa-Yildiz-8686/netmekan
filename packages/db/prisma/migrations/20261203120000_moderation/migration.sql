CREATE TYPE "ReportReason" AS ENUM ('spam','harassment','hate','sexual','violence','illegal','personal_data','copyright','impersonation','scam','other');
CREATE TYPE "ReportStatus" AS ENUM ('open','triaged','actioned','dismissed');
CREATE TYPE "SanctionType" AS ENUM ('note','warning','mute','suspension','ban');
CREATE TYPE "FilterAction" AS ENUM ('block','flag','replace');
CREATE TYPE "FilterScope" AS ENUM ('global','board');
CREATE TYPE "LegalRequestStatus" AS ENUM ('open','in_review','actioned','refused');
CREATE TYPE "BadgeTier" AS ENUM ('bronze','silver','gold');

CREATE TABLE "reports" (
  "id" text NOT NULL, "reporter_id" text NOT NULL, "target_type" text NOT NULL, "target_id" text NOT NULL,
  "reason" "ReportReason" NOT NULL, "details" text, "status" "ReportStatus" NOT NULL DEFAULT 'open',
  "assignee_id" text, "resolution" text, "created_at" timestamptz(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "resolved_at" timestamptz(6), CONSTRAINT "reports_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "reports_reporter_id_target_type_target_id_key" ON "reports"("reporter_id","target_type","target_id");
CREATE INDEX "reports_status_created_at_idx" ON "reports"("status","created_at");
CREATE INDEX "reports_target_type_target_id_idx" ON "reports"("target_type","target_id");
ALTER TABLE "reports" ADD CONSTRAINT "reports_reporter_id_fkey" FOREIGN KEY ("reporter_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "reports" ADD CONSTRAINT "reports_assignee_id_fkey" FOREIGN KEY ("assignee_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

CREATE TABLE "sanctions" (
  "id" text NOT NULL, "user_id" text NOT NULL, "type" "SanctionType" NOT NULL, "reason" text NOT NULL,
  "rule" text, "points" integer NOT NULL DEFAULT 0, "starts_at" timestamptz(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "ends_at" timestamptz(6), "created_by_id" text, "revoked_at" timestamptz(6), "revoked_by_id" text,
  "created_at" timestamptz(6) NOT NULL DEFAULT CURRENT_TIMESTAMP, CONSTRAINT "sanctions_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "sanctions_user_id_created_at_idx" ON "sanctions"("user_id","created_at");
CREATE INDEX "sanctions_ends_at_idx" ON "sanctions"("ends_at");
ALTER TABLE "sanctions" ADD CONSTRAINT "sanctions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "sanctions" ADD CONSTRAINT "sanctions_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

CREATE TABLE "word_filters" (
  "id" text NOT NULL, "pattern" text NOT NULL, "action" "FilterAction" NOT NULL, "scope" "FilterScope" NOT NULL DEFAULT 'global',
  "board_id" text, "replacement" text, "created_by_id" text, "created_at" timestamptz(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "word_filters_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "word_filters_scope_board_id_idx" ON "word_filters"("scope","board_id");
ALTER TABLE "word_filters" ADD CONSTRAINT "word_filters_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

CREATE TABLE "legal_requests" (
  "id" text NOT NULL, "requester_name" text NOT NULL, "requester_email" text NOT NULL, "organization" text,
  "url" text NOT NULL, "claim" text NOT NULL, "details" text, "status" "LegalRequestStatus" NOT NULL DEFAULT 'open',
  "deadline" timestamptz(6), "resolution" text, "created_at" timestamptz(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "resolved_at" timestamptz(6), CONSTRAINT "legal_requests_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "legal_requests_status_created_at_idx" ON "legal_requests"("status","created_at");

CREATE TABLE "reputation_events" (
  "id" text NOT NULL, "user_id" text NOT NULL, "delta" integer NOT NULL, "reason" text NOT NULL,
  "source_type" text, "source_id" text, "created_at" timestamptz(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "reputation_events_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "reputation_events_user_id_created_at_idx" ON "reputation_events"("user_id","created_at");
ALTER TABLE "reputation_events" ADD CONSTRAINT "reputation_events_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "badges" (
  "id" text NOT NULL, "key" text NOT NULL, "name_tr" text NOT NULL, "name_en" text NOT NULL,
  "description" text NOT NULL, "tier" "BadgeTier" NOT NULL DEFAULT 'bronze', "created_at" timestamptz(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "badges_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "badges_key_key" ON "badges"("key");

CREATE TABLE "user_badges" (
  "user_id" text NOT NULL, "badge_id" text NOT NULL, "granted_at" timestamptz(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "granted_by_id" text, "reason" text, CONSTRAINT "user_badges_pkey" PRIMARY KEY ("user_id","badge_id")
);
ALTER TABLE "user_badges" ADD CONSTRAINT "user_badges_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "user_badges" ADD CONSTRAINT "user_badges_badge_id_fkey" FOREIGN KEY ("badge_id") REFERENCES "badges"("id") ON DELETE CASCADE ON UPDATE CASCADE;
