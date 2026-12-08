ALTER TYPE "NotificationType" ADD VALUE IF NOT EXISTS 'dm';
CREATE TYPE "ConversationKind" AS ENUM ('dm', 'group', 'room');
CREATE TYPE "MemberRole" AS ENUM ('owner', 'mod', 'member');

CREATE TABLE "conversations" (
  "id" text NOT NULL,
  "kind" "ConversationKind" NOT NULL,
  "title" text,
  "slug" text,
  "topic" text,
  "category" text,
  "owner_id" text,
  "dm_key" text,
  "is_public" boolean NOT NULL DEFAULT false,
  "slow_mode_seconds" integer NOT NULL DEFAULT 0,
  "min_trust_to_speak" integer NOT NULL DEFAULT 0,
  "last_message_at" timestamptz(6),
  "created_at" timestamptz(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "conversations_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "conversations_slug_key" ON "conversations"("slug");
CREATE UNIQUE INDEX "conversations_dm_key_key" ON "conversations"("dm_key");
CREATE INDEX "conversations_kind_is_public_idx" ON "conversations"("kind", "is_public");
ALTER TABLE "conversations" ADD CONSTRAINT "conversations_owner_id_fkey" FOREIGN KEY ("owner_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

CREATE TABLE "conversation_members" (
  "conversation_id" text NOT NULL,
  "user_id" text NOT NULL,
  "role" "MemberRole" NOT NULL DEFAULT 'member',
  "joined_at" timestamptz(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "last_read_at" timestamptz(6),
  "muted_until" timestamptz(6),
  CONSTRAINT "conversation_members_pkey" PRIMARY KEY ("conversation_id", "user_id")
);
CREATE INDEX "conversation_members_user_id_idx" ON "conversation_members"("user_id");
ALTER TABLE "conversation_members" ADD CONSTRAINT "conversation_members_conversation_id_fkey" FOREIGN KEY ("conversation_id") REFERENCES "conversations"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "conversation_members" ADD CONSTRAINT "conversation_members_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "messages" (
  "id" text NOT NULL,
  "public_id" text NOT NULL,
  "conversation_id" text NOT NULL,
  "author_id" text NOT NULL,
  "client_msg_id" text,
  "body_md" text NOT NULL,
  "body_html" text NOT NULL,
  "plain_text" text NOT NULL,
  "reply_to_id" text,
  "edited_at" timestamptz(6),
  "deleted_at" timestamptz(6),
  "created_at" timestamptz(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "messages_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "messages_public_id_key" ON "messages"("public_id");
CREATE UNIQUE INDEX "messages_author_id_client_msg_id_key" ON "messages"("author_id", "client_msg_id");
CREATE INDEX "messages_conversation_id_created_at_idx" ON "messages"("conversation_id", "created_at");
ALTER TABLE "messages" ADD CONSTRAINT "messages_conversation_id_fkey" FOREIGN KEY ("conversation_id") REFERENCES "conversations"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "messages" ADD CONSTRAINT "messages_author_id_fkey" FOREIGN KEY ("author_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "messages" ADD CONSTRAINT "messages_reply_to_id_fkey" FOREIGN KEY ("reply_to_id") REFERENCES "messages"("id") ON DELETE SET NULL ON UPDATE CASCADE;
