CREATE TYPE "NotificationType" AS ENUM ('reply', 'quote', 'mention', 'reaction', 'follow', 'watched_thread', 'watched_board', 'mod', 'system');

CREATE TABLE "notifications" (
  "id" text NOT NULL,
  "user_id" text NOT NULL,
  "type" "NotificationType" NOT NULL,
  "actor_id" text,
  "target_type" text,
  "target_id" text,
  "data" jsonb,
  "group_key" text,
  "read_at" timestamptz(6),
  "created_at" timestamptz(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "notifications_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "notifications_user_id_read_at_created_at_idx" ON "notifications"("user_id", "read_at", "created_at");
CREATE INDEX "notifications_user_id_type_idx" ON "notifications"("user_id", "type");
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_actor_id_fkey" FOREIGN KEY ("actor_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

CREATE TABLE "notification_preferences" (
  "user_id" text NOT NULL,
  "type" "NotificationType" NOT NULL,
  "in_app" boolean NOT NULL DEFAULT true,
  "email" boolean NOT NULL DEFAULT true,
  "push" boolean NOT NULL DEFAULT false,
  CONSTRAINT "notification_preferences_pkey" PRIMARY KEY ("user_id", "type")
);
ALTER TABLE "notification_preferences" ADD CONSTRAINT "notification_preferences_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
