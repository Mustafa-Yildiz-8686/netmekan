# 0019: Learning hub, quizzes and SM-2 flashcards

Status: accepted
Date: 2026-12-08

## Context

Phase 18 (implemented here as Phase 15) adds external course curation, internal
mini-courses with quizzes, flashcard scheduling and a student hub. Two rules
shape the design: quiz answers must never ship before submission, and legal
content must remain links/metadata only.

## Decision

- **Courses table covers both kinds.** `kind=external|internal`; external rows
  carry provider/URL/link status, internal rows own ordered lessons. No course
  content is copied from providers; the UI links out with attribution.
- **Lessons store Markdown + sanitised HTML.** They reuse the shared renderer.
  The lesson payload contains quiz prompts and options only; `correctIndex` and
  the explanation are absent until an attempt is recorded server-side.
- **Quiz attempts are append-only.** Every attempt stores choice and correctness;
  the response reveals the answer and explanation. There is no “correct answer”
  in the page payload to inspect.
- **SM-2 flashcards.** Cards carry ease, interval, repetitions and due date.
  Reviews apply the SM-2 formula (grades 0–2 reset; 3–5 grow intervals), store a
  history row and schedule the next due date. Unit tests pin reference intervals.
- **Link checker.** A worker job fetches external course URLs daily through
  `SafeHttpClient` and stores `link_status=ok|dead` plus `last_checked_at`.
  Admin surfacing is deferred; the data is already queryable.
- **Student hub.** `universities` and `education_profiles`; the API returns
  `boardVisible` only when `memberCount >= threshold` (default 20). The actual
  forum board creation is deferred; the UI shows the lock state honestly.
- **Seed content.** Three external courses and a flagship internal course with
  three lessons and two quizzes, plus ten Turkish universities.

## Consequences

Easier: quiz integrity is server-enforced; flashcards are reusable for language
learning; university boards have an explicit activation rule. Harder: course
authoring is seed/admin-only (no creator UI yet); the link checker GETs pages
rather than HEAD and may see bot blocks; no email-domain student verification,
no university forum board, no dead-link admin queue, no CSV import/export, no
spaced-repetition timezone nuance (due dates are UTC instants).
