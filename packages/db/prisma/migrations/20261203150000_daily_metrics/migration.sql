CREATE TABLE "daily_metrics" (
  "date" date NOT NULL,
  "users_new" integer NOT NULL DEFAULT 0,
  "users_active" integer NOT NULL DEFAULT 0,
  "threads" integer NOT NULL DEFAULT 0,
  "posts" integer NOT NULL DEFAULT 0,
  "reports_open" integer NOT NULL DEFAULT 0,
  "sanctions" integer NOT NULL DEFAULT 0,
  "created_at" timestamptz(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "daily_metrics_pkey" PRIMARY KEY ("date")
);
