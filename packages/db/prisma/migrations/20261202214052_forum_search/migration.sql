-- Turkish full-text search config with accent folding (ç/ğ/ı/ö/ş/ü → c/g/i/o/s/u).
CREATE TEXT SEARCH CONFIGURATION tr_unaccent (COPY = turkish);
ALTER TEXT SEARCH CONFIGURATION tr_unaccent
  ALTER MAPPING FOR asciiword, asciihword, hword_asciipart, word, hword, hword_part
  WITH unaccent, turkish_stem;

ALTER TABLE "threads"
  ADD COLUMN "search_vector" tsvector
  GENERATED ALWAYS AS (
    setweight(to_tsvector('tr_unaccent', coalesce("title", '')), 'A') ||
    setweight(to_tsvector('tr_unaccent', coalesce("excerpt", '')), 'B')
  ) STORED;

ALTER TABLE "posts"
  ADD COLUMN "search_vector" tsvector
  GENERATED ALWAYS AS (
    setweight(to_tsvector('tr_unaccent', coalesce("plain_text", '')), 'B')
  ) STORED;

CREATE INDEX "threads_search_idx" ON "threads" USING GIN ("search_vector");
CREATE INDEX "posts_search_idx" ON "posts" USING GIN ("search_vector");
CREATE INDEX "threads_title_trgm_idx" ON "threads" USING GIN ("title" gin_trgm_ops);
