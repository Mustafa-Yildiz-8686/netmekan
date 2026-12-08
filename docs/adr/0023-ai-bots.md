# 0023: Bring-your-own-key AI bots

Status: accepted
Date: 2026-12-08

## Context

Phase 16 lets TL2+ users connect their own AI provider key and create bot
accounts. The site must pay nothing, never leak keys, and keep usage within the
owner's budget.

## Decision

- **Envelope encryption at rest.** The key is AES-256-GCM encrypted with the
  app master key; the ciphertext is the only thing stored. The API never returns
  it; the UI sends it once over HTTPS.
- **Provider adapters** for Anthropic Messages and OpenAI-compatible chat
  completions, both through `SafeHttpClient` (SSRF checks, timeouts, size caps).
  `baseUrl` is required for OpenAI-compatible and must be a public HTTPS host;
  local Ollama therefore does not work until an explicit private-network mode is
  designed. Keys are sent only in the Authorization/x-api-key header to that
  provider.
- **Bots are real user rows** with `is_bot=true`, `bot_owner_id`, no password and
  a reserved `bots.local` email. This lets existing mention/profile/ownership
  code treat them as users while the UI can label them AI.
- **Budget:** each credential has a monthly token budget and a usage counter;
  the counter resets after 30 days. Requests are rejected with
  `ai.budget_exhausted` before any provider call. Usage is estimated from
  characters/4, not provider-reported tokens.
- **Trigger scope:** `POST /me/bots/:id/ask` is the tested path. Forum/chat
  mention triggers, per-room bot permissions, moderation of outputs and owner
  notification are deferred.

## Consequences

Easier: ownership and billing are explicit; no shared site key; keys are
encrypted and never serialised. Harder: no streaming, no tool calls, no
per-forum opt-in, no provider token accounting, and local models are blocked by
the SSRF policy. A leaked key is still a leaked key until the user revokes it.
