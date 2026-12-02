# Feature 15: Learning hub and student hub

**Phase:** 18. **Depends on:** 03, 10 (quizzes reuse poll-like components), 16-events for study sessions. **Owner decision O11:** learning hub selected; student forum named as a first-wave community.

## 1. Learning hub (`/learn`)

### Course directory (external courses)
- Curated catalogue of free/open courses with metadata: title, provider (MIT OpenCourseWare, Khan Academy, freeCodeCamp, The Odin Project, CS50, BTK Akademi, Türkiye Açık Kaynak Platformu, Coursera/edX audit options, YouTube playlists…), language, level, topics/tags, format (video/text/interactive), estimated hours, certificate availability, cost, link.
- Community: ratings and reviews, "I'm taking this" (study buddies list), discussion thread per course, curated **learning paths** ("Sıfırdan Web Geliştirme", "Bilgisayar Mühendisliği Temelleri", "YKS Matematik") composed of external courses + internal lessons.
- Submissions by users (TL2+) → moderation queue; link health checker (worker, monthly) flags dead links.
- Only links and metadata; no copying of course content ⚖️.

### Internal mini-courses
- Authors (TL3+ or approved creators) write courses: ordered lessons (Markdown, images, embeds of allowed video providers, code blocks), each with optional quiz.
- **Quizzes:** single/multiple choice, true/false, short text (exact/regex match), with explanations; attempts stored; pass mark; retry.
- **Progress tracking:** per lesson completion, course percentage, streaks, completion "certificate" page (fun, shareable, clearly not an accredited certificate).
- **Flagship course: "netmekan Nasıl Yapıldı / How netmekan was built"**: the lessons from `docs/learning/` published as a course (owner approves each). The project teaches its own architecture to its users. 
- **Flashcards:** personal and public decks; **spaced repetition (SM-2)** scheduling; daily review queue; import/export CSV; decks attachable to courses (e.g., "HTTP status codes", "İngilizce kelimeler").
- Study timer (Pomodoro) widget with optional "study together" room (chatroom with shared timer via realtime).

## 2. Student hub (`/learn/student`)

- **Universities and departments** directory (seeded from a public list of Turkish universities; admins maintain). Users optionally add education to profile (university, department, start year, visibility setting).
- **Per-university boards** created on demand when ≥ N users from that university join (avoid empty boards): sub-forum with categories (Genel, Dersler, Yurt & Barınma, Etkinlikler, Alım-Satım shortcut).
- **Course notes & resources:** users share **their own** notes (uploads: images/PDF later; initially Markdown + images), syllabus discussions, exam experiences. Copyright policy: only self-created material; reporting for copyrighted textbooks/exams ⚖️.
- **Exam calendar:** national exams (YKS, KPSS, ALES, YDS, DGS, etc.) as events (admin-maintained with official links; no scraping of official sites without permission), countdown widgets, study groups per exam.
- **Study groups:** groups module (features/16) with templates for study groups; scheduled study sessions as events; shared flashcard decks.
- **Q&A:** homework-help board in `qa` mode with academic integrity rules (help to understand, not to cheat during exams).
- Optional student verification via university email domain (`.edu.tr`) → "Öğrenci" badge (email ownership verification only; we store the domain, not the email if different) ⚖️ minimal.

## API (examples)
`GET /learn/courses?topic=&lang=&level=&provider=`, `GET /learn/courses/:slug`, `POST /learn/courses` (submit external / create internal), `POST /learn/courses/:id/reviews`, `POST /learn/courses/:id/enroll`, `GET /learn/lessons/:id`, `POST /learn/lessons/:id/complete`, `POST /learn/quizzes/:id/attempts`, `CRUD /learn/decks`, `GET /learn/reviews/due`, `POST /learn/cards/:id/review` `{grade}`, `GET /student/universities?q=`, `PUT /me/education`, `POST /me/education/verify-email`.

## Acceptance criteria
- SM-2 scheduling matches reference intervals for grades 0–5 (unit tests).
- Quiz answers are validated server-side; correct answers are not present in the page payload before submission.
- Dead external links are flagged in the admin queue by the checker job.
- University boards appear only after the membership threshold.
