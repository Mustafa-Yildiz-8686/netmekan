# Phase 15 — Learning hub, quizzes and spaced repetition

> **What you will understand after this lesson:** why quiz answers must live on
> the server, how SM-2 decides when to show a card again, why external course
> links rot, and how a community board can wait for a threshold.

---

## 1. Courses: links vs content

There are two kinds of course:

| Kind     | What we store                                    | What we never do         |
| -------- | ------------------------------------------------ | ------------------------ |
| External | title, provider, URL, level, topics, link health | copy lessons/videos      |
| Internal | Markdown lessons, quizzes, progress              | pretend to be accredited |

External courses are metadata and a link. The licence/copyright question is
avoided by not reproducing content; the attribution and outbound link are part
of the UI.

---

## 2. Quiz integrity

A quiz is only meaningful if the answer is not in the page source. The lesson
endpoint returns:

```json
{ "quiz": [{ "id": "...", "prompt": "...", "options": ["A", "B"] }] }
```

It does **not** return `correctIndex` or `explanation`. The attempt endpoint
checks the choice, stores it, and only then returns the answer. A modified client
can still guess, but it cannot read the key.

This is the same boundary rule as every other write: validate on the server,
return the minimum the UI needs.

---

## 3. SM-2 in one page

Each card has `ease` (start 2.5), `interval` (days) and `repetitions`.

- Grade 0–2: repetitions reset to 0, interval 1 day, ease unchanged.
- Grade 3–5:
  - first success: interval 1 day
  - second: 6 days
  - later: `round(interval × ease)`
  - ease changes by `0.1 − (5−q) × (0.08 + (5−q) × 0.02)`, floor 1.3

Perfect grades produce 1 → 6 → 16 days. A grade of 3 lowers ease, so future
intervals grow more slowly. The tests pin these numbers; scheduling is easy to
get subtly wrong.

The due queue is `due_at <= now`, so a card you fail comes back tomorrow (or
immediately if you choose interval 0; we use 1 day).

---

## 4. Link rot

External URLs die. A worker checks published external courses daily:

```mermaid
flowchart LR
    J[Daily job] --> F[SafeHttpClient GET]
    F -->|2xx/3xx| OK[link_status=ok]
    F -->|4xx/5xx/timeout| DEAD[link_status=dead]
```

Checks go through the SSRF-safe client for the same reason feeds do. The result
is stored with a timestamp so admins can review it; a dead link does not delete
the course or hide it automatically.

---

## 5. Student hub thresholds

A university with three users does not need its own forum. The rule is explicit:

```text
boardVisible = memberCount >= threshold (default 20)
```

Until then the UI says “pano 20 kişide açılır” instead of showing an empty
board. The API exposes the count and the flag; board creation itself is a later
step. This avoids dozens of ghost communities.

---

## 6. What we built

- Course/lesson/enrollment/review/quiz/progress tables.
- Flashcard decks, cards, reviews with SM-2 tests.
- University and education tables; threshold flag.
- Public course list/detail/lesson; enroll/review/complete/attempt.
- Deck/card creation, due queue, review endpoint.
- University search and education upsert.
- Daily external-link checker in the worker.
- Seeded external courses, flagship internal course, ten universities.
- UI: `/learn`, course, lesson/quiz, `/learn/cards`, `/learn/student`.
- Integration test: no answer leak, wrong attempt reveals key, university
  threshold, flashcard review reschedules into the future.

**Deferred:** course authoring UI, reviews UI on course page, CSV import/export,
study timer/rooms, exam calendar, per-university boards, email-domain
verification, dead-link admin queue, certificates.

---

## 7. Check yourself

- Why is it wrong to ship `correctIndex` and hide it with CSS?
- Walk through SM-2 for grades 5, 5, 5: what are the intervals?
- What does a failed review do to repetitions and interval?
- Why check external links server-side instead of in the browser?
- Why is a 20-member threshold better than creating a board per university?
- What legal risk does copying course content create?
