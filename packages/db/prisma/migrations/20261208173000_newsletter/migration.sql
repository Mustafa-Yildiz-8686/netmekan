CREATE TABLE "newsletter_subscribers" (
  "id" text NOT NULL,
  "email" citext NOT NULL,
  "locale" text NOT NULL DEFAULT 'tr',
  "token_hash" text,
  "confirmed_at" timestamptz(6),
  "unsubscribed_at" timestamptz(6),
  "consent_ip_hash" text,
  "created_at" timestamptz(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "newsletter_subscribers_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "newsletter_subscribers_email_key" ON "newsletter_subscribers"("email");
CREATE UNIQUE INDEX "newsletter_subscribers_token_hash_key" ON "newsletter_subscribers"("token_hash");
CREATE INDEX "newsletter_subscribers_confirmed_at_idx" ON "newsletter_subscribers"("confirmed_at");
