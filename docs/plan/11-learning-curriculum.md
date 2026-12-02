# 11: Learning curriculum

## Who the learner is

The owner is a **beginner** who wants to understand **systems and architecture**: what each service is, why it is used where it is, how data moves, what can go wrong, and how websites are operated. The aim is to become a better **computer engineer** and an effective **AI-assisted software project manager**, *not* to learn to write code line by line or master CSS. Technical depth is welcome (real headers, real SQL plans, real config), syntax tutorials are not.

## Deliverables per phase

1. `docs/learning/phase-NN-<name>.md`: the lesson (template below), 2,000–5,000 words, with diagrams.
2. New terms added to `docs/learning/glossary.md` (term · one-line definition · where it is used in netmekan · lesson link).
3. A short quiz at the end of the lesson (8–12 questions, answers in a collapsed `<details>` block).
4. "Try it yourself" experiments that need no coding.
5. In Supervised mode, the end-of-phase message links the lesson and suggests reading it before approving.

## Lesson template

```markdown
# Lesson NN: <Title>
> Phase NN · Reading time ~XX min · Prerequisites: lessons …

## 1. The big picture
One-paragraph story: what problem this phase solved for netmekan and why it matters for any website.

## 2. Concepts from zero
For each concept: plain-language explanation → analogy → precise technical definition → a real example from netmekan (actual header, query, config, log line).

## 3. How it works in netmekan
Mermaid diagram(s) of the flow; which component does what; the data that moves (with a real sample request/response, redacted).

## 4. Why this design (and not another)
Options we considered, trade-offs, link to ADRs. "If netmekan had 1,000× more users, what would change?"

## 5. What can go wrong
Failure modes and attacks related to this phase; how we defend/monitor; a short real-world incident story (public postmortems are great sources).

## 6. Try it yourself (no coding)
3–6 experiments: browser DevTools (Network, Application → Cookies), curl commands, psql queries, docker commands, deliberately breaking something in dev and observing.

## 7. Project-manager corner
How you could have specified this work for an AI; what acceptance criteria matter; how to review the AI's output (what to look at in the diff, which tests prove it); risks to ask about; rough effort it took.

## 8. Quiz
8–12 questions (mix of "explain why", "what happens if", "which component").

## 9. Glossary additions
List of new terms (also added to glossary.md).

## 10. Go deeper (optional)
2–5 high-quality external resources (MDN, OWASP, PostgreSQL docs, web.dev, well-known engineering blogs).
```

## Concept map by phase

| Phase | Core concepts |
|---|---|
| 0 | Client/server, IP/DNS/TCP/TLS/HTTP, ports and processes, containers, monorepo, git, CI |
| 1 | HTML/CSS/JS roles, SSR/CSR/SSG, hydration, RSC, design systems, accessibility tree, i18n, Turkish-I problem |
| 2 | Cookies, sessions vs tokens, hashing/salting, Argon2id, CSRF, user enumeration, rate limiting, CAPTCHA, TOTP, passkeys, email basics |
| 3 | Object storage, presigned URLs, image formats, EXIF, MIME sniffing, many-to-many relations, background jobs intro |
| 4 | Relational model, SQL, indexes, query plans, transactions/ACID, pagination, caching/invalidation, full-text search, XSS |
| 5 | WebSockets vs alternatives, pub/sub, horizontal scaling, queues, at-least-once, idempotency, outbox pattern |
| 6 | Threat modelling, RBAC/ABAC, trust systems, audit logging, moderation ops, notice-and-takedown |
| 7 | CSP, security headers, OWASP Top 10, SEO mechanics, web performance, privacy analytics, observability, PWAs |
| 8 | Linux servers, SSH, firewalls, DNS records, ACME/TLS, reverse proxy, CI/CD, zero-downtime migrations, backups (RPO/RTO), monitoring, incidents |
| 9 | Message ordering, delivery guarantees, presence, optimistic UI, E2E encryption overview |
| 10 | HTTP caching (ETag/304), crawling etiquette, SSRF, dedup, email at scale |
| 11 | API consumption, 429s, circuit breakers, graceful degradation, text normalisation |
| 12 | State machines, server clocks, voting systems, trees in SQL |
| 13 | Game loops, determinism, client distrust, sorted sets, double-entry bookkeeping |
| 14 | Authoritative servers, latency, matchmaking, ratings (Glicko-2) |
| 15 | Codecs/containers, ABR streaming, CDNs, DRM, adapter pattern, clock sync |
| 16 | LLM APIs, tokens, cost control, prompt injection, envelope encryption |
| 17 | Payment flows, PCI scope, 3-D Secure, webhooks, reconciliation |
| 18 | Spaced repetition, progress modelling, UGC quality |
| 19 | Timezones/DST, recurrence, iCalendar, scoped permissions |
| 20 | Service worker lifecycle, push architecture, theming architecture |
| 21 | Privacy engineering, consent, special-category data, safety by design |
| 22 | SLOs, capacity planning, replication, CDNs, deployment strategies, chaos engineering |

## AI-assisted project management track (woven through all lessons)

Skills the owner should leave with:
1. **Specifying work:** user stories, acceptance criteria, non-functional requirements (security, performance, accessibility), Definition of Done.
2. **Decomposing:** phases → vertical slices → tasks; dependencies; critical path.
3. **Reviewing AI output:** reading diffs at the "what changed and why" level, checking tests prove the acceptance criteria, spotting scope creep, asking for ADRs.
4. **Risk management:** risk register (likelihood × impact), security and legal risks, vendor/API risks (e.g., unofficial Urban Dictionary endpoint).
5. **Quality gates and release management:** CI, staging, go/no-go, rollback plans.
6. **Operations ownership:** SLAs/SLOs, incident response, postmortems without blame.
7. **Working with AI agents:** clear context files (`AGENTS.md`), stop conditions, autonomy levels, verifying claims, keeping plans portable.

A capstone at the end of Phase 8: the owner writes (with AI help) a one-page architecture overview of netmekan from memory, then compares it with `02-architecture.md`.
