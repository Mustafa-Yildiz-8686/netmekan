"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import type { CourseDetail, CourseList, LessonView, QuizResult } from "@netmekan/contracts";
import { Button } from "@netmekan/ui";
import { Link } from "@/i18n/navigation";
import { apiGet, apiPost } from "@/lib/auth-client";

export function LearnIndex() {
  const t = useTranslations("Learn");
  const [courses, setCourses] = useState<CourseList["items"]>([]);
  useEffect(() => {
    apiGet<CourseList>("/learn/courses").then((result) => {
      if (result.ok) setCourses(result.data.items);
    });
  }, []);

  return (
    <div className="mx-auto max-w-5xl py-8">
      <header className="border-b border-[var(--border)] pb-5">
        <h1 className="text-3xl font-black tracking-tight">{t("title")}</h1>
        <p className="mt-2 text-sm text-[var(--text-muted)]">{t("description")}</p>
        <div className="mt-3 flex gap-3 text-sm">
          <Link href="/learn/cards" className="text-[var(--link)] hover:underline">
            {t("flashcards")}
          </Link>
          <Link href="/learn/student" className="text-[var(--link)] hover:underline">
            {t("studentHub")}
          </Link>
        </div>
      </header>
      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        {courses.map((course) => (
          <article
            key={course.id}
            className="rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] p-4"
          >
            <p className="text-xs uppercase tracking-[0.14em] text-[var(--text-muted)]">
              {course.kind === "internal" ? t("internal") : (course.provider ?? t("external"))} ·{" "}
              {t(`level_${course.level}`)}
            </p>
            <h2 className="mt-1 text-lg font-bold">
              <Link href={`/learn/courses/${course.slug}`} className="hover:text-[var(--primary)]">
                {course.title}
              </Link>
            </h2>
            <p className="mt-1 line-clamp-3 text-sm text-[var(--text-muted)]">
              {course.description}
            </p>
            <p className="mt-2 text-xs text-[var(--text-muted)]">
              {course.lessonCount > 0
                ? t("lessonCount", { count: course.lessonCount })
                : t("externalCourse")}
              {course.rating > 0 ? ` · ⭐ ${course.rating} (${course.reviewCount})` : ""}
              {course.estimatedHours ? ` · ~${course.estimatedHours}${t("hours")}` : ""}
            </p>
            <Link
              href={`/learn/courses/${course.slug}`}
              className="mt-3 inline-block text-sm text-[var(--link)] hover:underline"
            >
              {course.kind === "internal" ? t("openCourse") : t("viewCourse")} →
            </Link>
          </article>
        ))}
        {courses.length === 0 ? (
          <p className="text-sm text-[var(--text-muted)]">{t("empty")}</p>
        ) : null}
      </div>
    </div>
  );
}

export function CourseView({ slug }: { slug: string }) {
  const t = useTranslations("Learn");
  const [detail, setDetail] = useState<CourseDetail | null>(null);

  useEffect(() => {
    apiGet<CourseDetail>(`/learn/courses/${slug}`).then((result) => {
      if (result.ok) setDetail(result.data);
    });
  }, [slug]);

  if (!detail) return <p className="py-10 text-sm text-[var(--text-muted)]">{t("loading")}</p>;
  const { course } = detail;

  return (
    <div className="mx-auto max-w-3xl py-8">
      <Link href="/learn" className="text-sm text-[var(--link)] hover:underline">
        ← {t("title")}
      </Link>
      <h1 className="mt-3 text-3xl font-black tracking-tight">{course.title}</h1>
      <p className="mt-2 text-sm text-[var(--text-muted)]">{course.description}</p>
      <p className="mt-2 text-xs text-[var(--text-muted)]">
        {course.kind === "internal" ? t("internal") : course.provider} ·{" "}
        {t(`level_${course.level}`)}
        {course.rating > 0 ? ` · ⭐ ${course.rating} (${course.reviewCount})` : ""}
      </p>
      {course.externalUrl ? (
        <a
          href={course.externalUrl}
          target="_blank"
          rel="noopener noreferrer nofollow"
          className="mt-3 inline-block rounded-[var(--radius-md)] bg-[var(--primary)] px-4 py-2 text-sm font-semibold text-[var(--primary-contrast)]"
        >
          {t("openExternal")}
        </a>
      ) : null}
      {course.kind === "internal" ? (
        <>
          <div className="mt-4 h-2 overflow-hidden rounded-full bg-[var(--surface-2)]">
            <div
              className="h-full bg-[var(--primary)]"
              style={{ width: `${detail.progressPercent}%` }}
            />
          </div>
          <p className="mt-1 text-xs text-[var(--text-muted)]">
            {t("progress", { percent: detail.progressPercent })}
          </p>
          <ol className="mt-4 divide-y divide-[var(--border)] rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)]">
            {detail.lessons.map((lesson) => (
              <li key={lesson.id}>
                <Link
                  href={`/learn/lessons/${lesson.id}`}
                  className="flex items-center gap-3 px-4 py-3 text-sm hover:bg-[var(--surface-2)]"
                >
                  <span className="w-6 text-[var(--text-muted)]">{lesson.position}</span>
                  <span className="flex-1">{lesson.title}</span>
                  {lesson.completed ? <span>✓</span> : null}
                  {lesson.quizCount > 0 ? (
                    <span className="text-xs text-[var(--text-muted)]">quiz</span>
                  ) : null}
                </Link>
              </li>
            ))}
          </ol>
        </>
      ) : null}
    </div>
  );
}

export function LessonViewPage({ lessonId }: { lessonId: string }) {
  const t = useTranslations("Learn");
  const [lesson, setLesson] = useState<LessonView | null>(null);
  const [results, setResults] = useState<Record<string, QuizResult>>({});
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiGet<LessonView>(`/learn/lessons/${lessonId}`).then((result) => {
      if (result.ok) setLesson(result.data);
    });
  }, [lessonId]);

  async function attempt(questionId: string, choice: number) {
    const result = await apiPost<QuizResult>(
      `/learn/quizzes/${questionId}/attempts`,
      { choice },
      true,
    );
    if (!result.ok) {
      setError(result.error.status === 401 ? t("login") : result.error.message);
      return;
    }
    setResults((current) => ({ ...current, [questionId]: result.data }));
  }

  async function complete() {
    if (!lesson) return;
    await apiPost(`/learn/lessons/${lesson.id}/complete`, {}, true);
    setLesson({ ...lesson, completed: true });
  }

  if (!lesson) return <p className="py-10 text-sm text-[var(--text-muted)]">{t("loading")}</p>;

  return (
    <div className="mx-auto max-w-3xl py-8">
      <Link
        href={`/learn/courses/${lesson.courseSlug}`}
        className="text-sm text-[var(--link)] hover:underline"
      >
        ← {t("backToCourse")}
      </Link>
      <h1 className="mt-3 text-2xl font-black tracking-tight">{lesson.title}</h1>
      <div
        className="prose-netmekan mt-4 text-sm"
        dangerouslySetInnerHTML={{ __html: lesson.bodyHtml }}
      />

      {lesson.quiz.map((question) => {
        const result = results[question.id];
        return (
          <section
            key={question.id}
            className="mt-5 rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] p-4"
          >
            <h2 className="text-sm font-bold">{question.prompt}</h2>
            <div className="mt-2 flex flex-col gap-2">
              {question.options.map((option, index) => (
                <button
                  key={option}
                  type="button"
                  disabled={Boolean(result)}
                  onClick={() => attempt(question.id, index)}
                  className={`rounded-[var(--radius-md)] border px-3 py-2 text-left text-sm ${
                    result && index === result.correctIndex
                      ? "border-[var(--primary)] bg-[var(--primary)]/10"
                      : "border-[var(--border)] hover:bg-[var(--surface-2)]"
                  }`}
                >
                  {option}
                </button>
              ))}
            </div>
            {result ? (
              <p
                className={`mt-2 text-xs ${result.correct ? "text-[var(--primary)]" : "text-[var(--danger)]"}`}
              >
                {result.correct ? t("correct") : t("wrong")} {result.explanation}
              </p>
            ) : null}
          </section>
        );
      })}

      <div className="mt-5 flex items-center gap-3">
        <Button onClick={complete} disabled={lesson.completed}>
          {lesson.completed ? t("completed") : t("markComplete")}
        </Button>
        {error ? <p className="text-xs text-[var(--danger)]">{error}</p> : null}
      </div>
    </div>
  );
}
