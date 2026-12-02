# 0002: Local git only and a proprietary licence until the owner decides

Status: accepted (provisional; owner decision pending)
Date: 2026-12-02

## Context

Two owner questions affect the repository from day one:

- **Q1:** create a private GitHub repository for code, CI and image registry?
- **Q9:** choose a licence (closed vs open source).

Both are stop conditions in `AGENTS.md`: the implementer must not create
external accounts or make legal/policy choices. The plan provides defaults that
let work continue.

## Options considered

1. Stop and wait for both answers. Blocks all implementation for a decision that
   is not needed until Phase 8 (CI/CD).
2. Create a GitHub repository unilaterally. Violates the stop conditions.
3. **Apply the documented defaults and keep everything local** (chosen).

## Decision

- Initialise a **local git repository only** (branch `main`). No remote, no
  GitHub account, no push.
- Commit a `LICENSE` file stating **All rights reserved** (proprietary). The
  default from `docs/plan/13-open-questions.md` Q9.
- Write the GitHub Actions workflow in `.github/workflows/ci.yml` so it is ready
  when a remote exists, but treat it as unexecuted until then.
- Keep Q1 and Q9 open in `docs/plan/13-open-questions.md`; do not mark them
  resolved.

## Consequences

Easier: all code, history and automation are ready for a remote; nothing is
published by accident. Harder: no CI feedback, no remote backup. The owner
should create the private repository before Phase 8 at the latest. Changing the
licence later requires a new ADR and, if code was already published, a review of
contributor rights.

## Learning note

Defaults are a project-management tool: they keep work moving without silently
making the owner's decision. The important part is that the default is written
down, visible, and cheap to reverse. "All rights reserved" is the safe default
for a public site with user-generated content; an open-source licence is a
deliberate product decision, not an implementation detail.
