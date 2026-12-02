ALTER TABLE "threads" ADD COLUMN "is_held" boolean NOT NULL DEFAULT false;
ALTER TABLE "posts" ADD COLUMN "is_held" boolean NOT NULL DEFAULT false;
