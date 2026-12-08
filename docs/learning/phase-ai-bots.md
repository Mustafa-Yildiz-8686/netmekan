# AI bots — bring your own key

> **What you will understand:** how to store a third-party secret, why the
> browser never sees it after save, and how a budget check prevents surprise
> bills.

## 1. Never store a plaintext key

```text
browser --HTTPS--> API --AES-256-GCM--> database
```

The master key lives only in the process environment. The database stores a
nonce, tag and ciphertext. Listing credentials returns the label, provider and
usage — never the key.

## 2. Adapter boundary

Anthropic and OpenAI-compatible APIs differ in headers, body shape and response
parsing. A small adapter keeps those differences out of the bot logic. All
outbound calls go through `SafeHttpClient`, so a malicious `baseUrl` cannot hit
`169.254.169.254` or `localhost`.

The trade-off: local Ollama at `http://localhost:11434` is blocked. Supporting
it would need an explicit, separately reviewed private-network exception.

## 3. Budget before request

```text
if used >= monthly_budget: 403 ai.budget_exhausted
else call provider; used += estimate(prompt + reply)
```

Checking before the network call prevents spending money on a request that will
be rejected anyway. The estimate (characters/4) is good enough for a guardrail,
not for invoicing.

## 4. Bots are users

A bot has a `users` row with `is_bot`, an owner and no password. This reuses
mentions, profiles and moderation. The UI must label it AI; otherwise users may
think a human is answering.

## 5. What we built

- Encrypted credentials, provider adapters, monthly budget.
- Bot user creation with ownership, persona and credential binding.
- `/me/ai` settings: add key, create bot, test prompt, show usage.
- Integration test: key ciphertext differs from plaintext; bot user is flagged;
  exhausted budget returns `403` without a provider call.

**Deferred:** forum/chat mention triggers, streaming, per-room permissions,
output moderation, owner notifications, provider token accounting, local models.

## 6. Check yourself

- Why is encrypting the key not enough if the API returns it to the browser?
- What attack does `SafeHttpClient` block for a user-supplied base URL?
- Why check the budget before calling the provider?
- Why create a real `users` row for a bot?
- What should happen when a user deletes a bot's credential?
