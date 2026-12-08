CREATE TYPE "CourseKind" AS ENUM ('external', 'internal');
CREATE TYPE "CourseLevel" AS ENUM ('beginner', 'intermediate', 'advanced');
CREATE TYPE "LinkStatus" AS ENUM ('unknown', 'ok', 'dead');
CREATE TYPE "QuizKind" AS ENUM ('single', 'true_false');

CREATE TABLE "courses" (
  "id" text NOT NULL, "slug" text NOT NULL, "title" text NOT NULL, "description" text NOT NULL,
  "kind" "CourseKind" NOT NULL DEFAULT 'external', "provider" text, "external_url" text,
  "language" text NOT NULL DEFAULT 'tr', "level" "CourseLevel" NOT NULL DEFAULT 'beginner',
  "topics" text[] NOT NULL DEFAULT '{}', "estimated_hours" integer,
  "is_published" boolean NOT NULL DEFAULT false, "link_status" "LinkStatus" NOT NULL DEFAULT 'unknown',
  "last_checked_at" timestamptz(6), "created_by_id" text,
  "created_at" timestamptz(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "courses_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "courses_slug_key" ON "courses"("slug");
CREATE INDEX "courses_is_published_language_idx" ON "courses"("is_published", "language");
ALTER TABLE "courses" ADD CONSTRAINT "courses_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

CREATE TABLE "course_lessons" (
  "id" text NOT NULL, "course_id" text NOT NULL, "slug" text NOT NULL, "title" text NOT NULL,
  "body_md" text NOT NULL, "body_html" text NOT NULL, "position" integer NOT NULL DEFAULT 0,
  CONSTRAINT "course_lessons_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "course_lessons_course_id_slug_key" ON "course_lessons"("course_id", "slug");
CREATE INDEX "course_lessons_course_id_position_idx" ON "course_lessons"("course_id", "position");
ALTER TABLE "course_lessons" ADD CONSTRAINT "course_lessons_course_id_fkey" FOREIGN KEY ("course_id") REFERENCES "courses"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "course_enrollments" (
  "course_id" text NOT NULL, "user_id" text NOT NULL, "created_at" timestamptz(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "course_enrollments_pkey" PRIMARY KEY ("course_id", "user_id")
);
ALTER TABLE "course_enrollments" ADD CONSTRAINT "course_enrollments_course_id_fkey" FOREIGN KEY ("course_id") REFERENCES "courses"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "course_enrollments" ADD CONSTRAINT "course_enrollments_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "course_reviews" (
  "id" text NOT NULL, "course_id" text NOT NULL, "user_id" text NOT NULL, "rating" integer NOT NULL,
  "body" text, "created_at" timestamptz(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "course_reviews_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "course_reviews_course_id_user_id_key" ON "course_reviews"("course_id", "user_id");
ALTER TABLE "course_reviews" ADD CONSTRAINT "course_reviews_course_id_fkey" FOREIGN KEY ("course_id") REFERENCES "courses"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "course_reviews" ADD CONSTRAINT "course_reviews_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "lesson_progress" (
  "lesson_id" text NOT NULL, "user_id" text NOT NULL, "completed_at" timestamptz(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "lesson_progress_pkey" PRIMARY KEY ("lesson_id", "user_id")
);
ALTER TABLE "lesson_progress" ADD CONSTRAINT "lesson_progress_lesson_id_fkey" FOREIGN KEY ("lesson_id") REFERENCES "course_lessons"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "lesson_progress" ADD CONSTRAINT "lesson_progress_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "quiz_questions" (
  "id" text NOT NULL, "lesson_id" text NOT NULL, "kind" "QuizKind" NOT NULL DEFAULT 'single',
  "prompt" text NOT NULL, "options" jsonb NOT NULL, "correct_index" integer NOT NULL,
  "explanation" text, "position" integer NOT NULL DEFAULT 0,
  CONSTRAINT "quiz_questions_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "quiz_questions_lesson_id_position_idx" ON "quiz_questions"("lesson_id", "position");
ALTER TABLE "quiz_questions" ADD CONSTRAINT "quiz_questions_lesson_id_fkey" FOREIGN KEY ("lesson_id") REFERENCES "course_lessons"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "quiz_attempts" (
  "id" text NOT NULL, "question_id" text NOT NULL, "user_id" text NOT NULL, "choice" integer NOT NULL,
  "correct" boolean NOT NULL, "created_at" timestamptz(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "quiz_attempts_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "quiz_attempts_user_id_created_at_idx" ON "quiz_attempts"("user_id", "created_at");
ALTER TABLE "quiz_attempts" ADD CONSTRAINT "quiz_attempts_question_id_fkey" FOREIGN KEY ("question_id") REFERENCES "quiz_questions"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "quiz_attempts" ADD CONSTRAINT "quiz_attempts_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "flashcard_decks" (
  "id" text NOT NULL, "owner_id" text, "title" text NOT NULL, "is_public" boolean NOT NULL DEFAULT false,
  "created_at" timestamptz(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "flashcard_decks_pkey" PRIMARY KEY ("id")
);
ALTER TABLE "flashcard_decks" ADD CONSTRAINT "flashcard_decks_owner_id_fkey" FOREIGN KEY ("owner_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "flashcards" (
  "id" text NOT NULL, "deck_id" text NOT NULL, "front" text NOT NULL, "back" text NOT NULL,
  "ease" double precision NOT NULL DEFAULT 2.5, "interval" integer NOT NULL DEFAULT 0,
  "repetitions" integer NOT NULL DEFAULT 0, "due_at" timestamptz(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "flashcards_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "flashcards_deck_id_due_at_idx" ON "flashcards"("deck_id", "due_at");
ALTER TABLE "flashcards" ADD CONSTRAINT "flashcards_deck_id_fkey" FOREIGN KEY ("deck_id") REFERENCES "flashcard_decks"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "flashcard_reviews" (
  "id" text NOT NULL, "card_id" text NOT NULL, "user_id" text NOT NULL, "grade" integer NOT NULL,
  "interval" integer NOT NULL, "ease" double precision NOT NULL, "reviewed_at" timestamptz(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "flashcard_reviews_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "flashcard_reviews_user_id_reviewed_at_idx" ON "flashcard_reviews"("user_id", "reviewed_at");
ALTER TABLE "flashcard_reviews" ADD CONSTRAINT "flashcard_reviews_card_id_fkey" FOREIGN KEY ("card_id") REFERENCES "flashcards"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "flashcard_reviews" ADD CONSTRAINT "flashcard_reviews_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "universities" (
  "id" text NOT NULL, "name" text NOT NULL, "city" text, "slug" text NOT NULL, "threshold" integer NOT NULL DEFAULT 20,
  "created_at" timestamptz(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "universities_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "universities_name_key" ON "universities"("name");
CREATE UNIQUE INDEX "universities_slug_key" ON "universities"("slug");

CREATE TABLE "education_profiles" (
  "user_id" text NOT NULL, "university_id" text NOT NULL, "department" text, "start_year" integer,
  "is_public" boolean NOT NULL DEFAULT true, "updated_at" timestamptz(6) NOT NULL,
  CONSTRAINT "education_profiles_pkey" PRIMARY KEY ("user_id")
);
CREATE INDEX "education_profiles_university_id_idx" ON "education_profiles"("university_id");
ALTER TABLE "education_profiles" ADD CONSTRAINT "education_profiles_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "education_profiles" ADD CONSTRAINT "education_profiles_university_id_fkey" FOREIGN KEY ("university_id") REFERENCES "universities"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
