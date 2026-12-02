# 13: Open questions (owner decisions pending)

The implementer must not guess these. Each has a **default** that lets work continue until the owner decides, and a **"needed by"** phase. When answered, move the answer to `01-decisions.md` (section A) and mark it resolved here.

| # | Question | Default until decided | Needed by |
|---|---|---|---|
| Q1 | Create a **GitHub repository** (private) for code, CI and image registry? | Local git only; CI workflow files written but not run | Phase 0 (recommended), required by Phase 8 |
| Q2 | **Domain name** (`netmekan.com`? `.net`? `.com.tr` needs documents) | `netmekan.localhost` in dev | Phase 7 |
| Q3 | **Transactional email provider** for production (e.g., Brevo, Resend, Amazon SES, Postmark, Mailgun), considering KVKK transfer and free tiers | Mailpit in dev | Phase 7 |
| Q4 | **Production object storage**: SeaweedFS on the VPS (simplest, backups via restic) vs managed bucket (Hetzner Object Storage / Cloudflare R2: durability, no VPS disk pressure) | SeaweedFS on VPS | Phase 8 |
| Q5 | **Operator identity**: individual vs company; contact address shown for 5651/KVKK ⚖️ | Placeholders on legal pages | Phase 7 |
| Q6 | **Lawyer review** of privacy notice, terms, retention, traffic log period, VERBİS status, social-network-provider classification ⚖️ | Drafts marked "TASLAK / DRAFT" | Before launch (Phase 8) |
| Q7 | **VPS provider and location** (Hetzner DE/FI, others; latency to Turkey vs price vs KVKK transfers) | Hetzner, Falkenstein/Nuremberg/Helsinki | Phase 8 |
| Q8 | **Error tracking**: self-hosted GlitchTip (RAM cost) vs Sentry SaaS free tier (data abroad) | Sentry SaaS free tier with PII scrubbing | Phase 7 |
| Q9 | **Repository licence**: closed ("all rights reserved") vs open source (AGPL/MIT) | All rights reserved | Phase 0 |
| Q10 | **Payment sandboxes**: enable Stripe test, iyzico sandbox, or both (FakePay always on) | FakePay only | Phase 17 |
| Q11 | **Urban Dictionary**: use the unofficial endpoint (feature-flagged) or only show a search link | Endpoint on with flag, collapsed content | Phase 11 |
| Q12 | **News thumbnails**: store re-encoded thumbnails from feeds or text-only cards | Text-only until decided ⚖️ | Phase 10 |
| Q13 | **AI crawlers** (GPTBot, ClaudeBot, CCBot…) allowed in robots.txt? | Disallow AI-training crawlers, allow search engines | Phase 7 |
| Q14 | **Initial RSS sources list** | Implementer proposes ~30; owner approves | Phase 10 |
| Q15 | **Moderation team**: who besides the owner moderates at launch? | Owner only + recruit TL3 users later (risky for a fully public launch) | Phase 8 |
| Q16 | **Invite-only soft launch** duration before open registration | 3 days with friends, then open | Phase 8 |
| Q17 | **Licensed video provider** (if the owner buys access to a streaming/catalogue API) | None; adapters ready | Phase 15+ |
| Q18 | **Dating legal gate** outcome ⚖️ | Dating stays in backlog | Phase 21 |
| Q19 | **Points earning amounts and shop prices** (economy balancing) | Implementer proposes table; tune with data | Phase 13/17 |
| Q20 | **Brand assets**: logo, colours, mascot? | Text logo "netmekan" with simple mark; neutral teal/indigo palette | Phase 1 (placeholder OK) |
| Q21 | **Alerts channel**: email only, or a Telegram bot as well | Email | Phase 8 |
| Q22 | **Store full birth date** or only "adult confirmed" + birth year ⚖️ | Store full date (needed for dating age display), encrypted at rest | Phase 2 |
