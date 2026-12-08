CREATE TYPE "EventKind" AS ENUM ('online', 'in_person', 'hybrid');
CREATE TYPE "EventVisibility" AS ENUM ('public', 'members', 'group');
CREATE TYPE "RsvpStatus" AS ENUM ('going', 'maybe', 'not_going', 'waitlist');
CREATE TYPE "GroupVisibility" AS ENUM ('public', 'private', 'secret');
CREATE TYPE "GroupJoinPolicy" AS ENUM ('open', 'request', 'invite');
CREATE TYPE "GroupMemberRole" AS ENUM ('owner', 'mod', 'member');

CREATE TABLE "groups" (
  "id" text NOT NULL, "public_id" text NOT NULL, "slug" text NOT NULL, "name" text NOT NULL,
  "description" text NOT NULL, "category" text, "visibility" "GroupVisibility" NOT NULL DEFAULT 'public',
  "join_policy" "GroupJoinPolicy" NOT NULL DEFAULT 'open', "owner_id" text NOT NULL,
  "created_at" timestamptz(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "groups_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "groups_public_id_key" ON "groups"("public_id");
CREATE UNIQUE INDEX "groups_slug_key" ON "groups"("slug");
CREATE INDEX "groups_visibility_created_at_idx" ON "groups"("visibility", "created_at");
ALTER TABLE "groups" ADD CONSTRAINT "groups_owner_id_fkey" FOREIGN KEY ("owner_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE TABLE "group_members" (
  "group_id" text NOT NULL, "user_id" text NOT NULL, "role" "GroupMemberRole" NOT NULL DEFAULT 'member',
  "joined_at" timestamptz(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "group_members_pkey" PRIMARY KEY ("group_id", "user_id")
);
CREATE INDEX "group_members_user_id_idx" ON "group_members"("user_id");
ALTER TABLE "group_members" ADD CONSTRAINT "group_members_group_id_fkey" FOREIGN KEY ("group_id") REFERENCES "groups"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "group_members" ADD CONSTRAINT "group_members_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "group_join_requests" (
  "id" text NOT NULL, "group_id" text NOT NULL, "user_id" text NOT NULL, "message" text,
  "status" text NOT NULL DEFAULT 'pending', "created_at" timestamptz(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "group_join_requests_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "group_join_requests_group_id_user_id_status_key" ON "group_join_requests"("group_id", "user_id", "status");
CREATE INDEX "group_join_requests_group_id_status_idx" ON "group_join_requests"("group_id", "status");
ALTER TABLE "group_join_requests" ADD CONSTRAINT "group_join_requests_group_id_fkey" FOREIGN KEY ("group_id") REFERENCES "groups"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "group_join_requests" ADD CONSTRAINT "group_join_requests_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "events" (
  "id" text NOT NULL, "public_id" text NOT NULL, "title" text NOT NULL, "description" text NOT NULL,
  "kind" "EventKind" NOT NULL DEFAULT 'online', "visibility" "EventVisibility" NOT NULL DEFAULT 'public',
  "starts_at" timestamptz(6) NOT NULL, "ends_at" timestamptz(6), "timezone" text NOT NULL DEFAULT 'Europe/Istanbul',
  "city" text, "venue" text, "online_url" text, "capacity" integer, "rrule" text, "group_id" text,
  "organizer_id" text NOT NULL, "created_at" timestamptz(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "events_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "events_public_id_key" ON "events"("public_id");
CREATE INDEX "events_starts_at_idx" ON "events"("starts_at");
CREATE INDEX "events_visibility_starts_at_idx" ON "events"("visibility", "starts_at");
ALTER TABLE "events" ADD CONSTRAINT "events_group_id_fkey" FOREIGN KEY ("group_id") REFERENCES "groups"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "events" ADD CONSTRAINT "events_organizer_id_fkey" FOREIGN KEY ("organizer_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "event_rsvps" (
  "event_id" text NOT NULL, "user_id" text NOT NULL, "status" "RsvpStatus" NOT NULL DEFAULT 'going',
  "created_at" timestamptz(6) NOT NULL DEFAULT CURRENT_TIMESTAMP, "updated_at" timestamptz(6) NOT NULL,
  CONSTRAINT "event_rsvps_pkey" PRIMARY KEY ("event_id", "user_id")
);
CREATE INDEX "event_rsvps_event_id_status_idx" ON "event_rsvps"("event_id", "status");
ALTER TABLE "event_rsvps" ADD CONSTRAINT "event_rsvps_event_id_fkey" FOREIGN KEY ("event_id") REFERENCES "events"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "event_rsvps" ADD CONSTRAINT "event_rsvps_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
