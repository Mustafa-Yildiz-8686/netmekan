# 09: Legal and compliance

> ⚠️ **Not legal advice.** This is an engineering checklist assembled from public sources in December 2026 so the implementer knows what to build and where a lawyer must decide. Items marked ⚖️ require the owner's decision, ideally with a Turkish lawyer, **before public launch** (or before the related phase). Laws and regulations change; verify against the Official Gazette (resmigazete.gov.tr) and mevzuat.gov.tr.

## 0. Who is the operator? ⚖️

Public sites must identify their operator. Decide whether netmekan is run by the owner as an individual or through a company (şahıs şirketi / limited). This affects KVKK controller identity, VERBİS, tax, contracts with processors, and liability. Record decision in `13-open-questions.md` Q5.

## 1. Law No. 5651 (Internet law): content and hosting provider duties

netmekan is a **content provider** for its own texts and a **hosting provider (yer sağlayıcı)** for user content.

| Obligation (summary) | Implementation |
|---|---|
| Identification information visible on the site (name/title, address, contact) for content/hosting providers | `/legal/5651` page + footer link ⚖️ exact fields |
| Hosting providers are not obliged to monitor user content but must remove illegal content once notified per the law/orders | Notice-and-takedown workflow (`legal_requests`, feature 05); SLA timers |
| Comply with access-blocking/removal decisions (courts, BTK) within legal deadlines | Runbook `legal-request.md`; admin tooling to remove/disable content and record evidence |
| Personal rights violation requests (Art. 9) and privacy requests (Art. 9/A) | Intake form category; priority queue |
| **Traffic information retention** for hosting providers: retain for the period set by regulation (sources cite between 1 and 2 years), ensure accuracy, integrity and confidentiality | Caddy access logs (IP, port, timestamp, path, status, bytes) + app login logs written to a separate, access-restricted, append-only log store; retention set per legal advice ⚖️; hashed/limited elsewhere |
| **Social network provider** rules (Ek Madde 4: representative, reporting, response deadlines; several duties apply above daily access thresholds) | Track daily unique access from Turkey (Umami) and review if growth approaches thresholds ⚖️ |
| **Under-15 rule** (Law 7578 amendment to 5651 Ek Madde 4/7, published 1 May 2026; in force 1 Nov 2026; implementing regulation 10 Oct 2026; existing accounts to be verified by 31 Mar 2027 per commentary): social network providers may not serve under-15s and must take age-verification measures; 15–17 need separated service | netmekan is **18+ only** (O16). Implement: DOB at signup, under-18 rejection, report-a-minor flow, and an **`AgeVerificationProvider` hook** (e.g., e-Devlet-based verification if/when available to providers). Whether netmekan counts as a "social network provider" and whether self-declaration suffices must be confirmed ⚖️ |

## 2. KVKK (Law No. 6698 on Personal Data Protection)

| Topic | Implementation |
|---|---|
| **Aydınlatma metni** (information notice) at collection points (register, contact, newsletter, dating) | `/privacy` page + short notices with link at each form ⚖️ |
| **Legal bases**: contract performance (account), legitimate interest (security logs), legal obligation (5651 logs), **explicit consent** (açık rıza) only where needed (e.g., special-category data in dating; optional processing) | Consent records in `user_consents` with version; consent separate from notice; withdrawal UI |
| **Special-category data** (Art. 6): health, sexual life, religion, political opinions, biometric… Dating orientation data and possibly political-board activity | Dating legal gate (features/17); never infer/collect political opinions as structured data; no biometrics ⚖️ |
| **Data subject rights** (Art. 11): access, correction, deletion, objection, etc.; respond within 30 days | Data export, account deletion, settings; `kvkk_request` type in legal requests ⚖️ |
| **Transfers abroad** (Art. 9, amended 2024: adequacy / appropriate safeguards e.g. standard contracts notified to the Authority) | Choose EU-based hosting (Hetzner Germany/Finland is abroad from TR!). Email providers, Cloudflare, Sentry, TMDB (no personal data sent), AI providers chosen by bot owners. Map every processor, location and safeguard ⚖️ |
| **Data security measures** (technical and administrative) | Security doc; access control; encryption; logging; staff (moderator) confidentiality agreements |
| **Breach notification**: notify the Authority (Kurul) within 72 hours and affected people as soon as possible | Incident runbook |
| **VERBİS registration** | Exemption may apply for small controllers (employee count / balance thresholds) unless processing special-category data as a main activity. Confirm ⚖️ |
| **Retention and destruction policy** | Retention table below; scheduled deletion jobs; destruction log |

### Retention table (initial proposal ⚖️)

| Data | Retention |
|---|---|
| Account data | Life of account + 30-day deletion grace |
| Content (posts, entries) | Until deleted by user/moderation; on account deletion anonymised or deleted per policy |
| Session records | 90 days after expiry |
| Login attempts / security logs (hashed IP) | 1 year |
| Traffic logs (5651) | As required (1–2 years), separate store |
| Contact messages | 2 years |
| Newsletter consent proof | Subscription lifetime + limitation period |
| Payment events (sandbox) | 2 years (no real personal financial data) |
| Dating likes/passes | 90 days; profile until deletion |
| Backups | Up to 6 months rolling (deleted data disappears from backups as they expire) |

## 3. Electronic commerce and messaging (Law 6563, ETK/İYS)

- Newsletter is **non-commercial community information**. If any commercial electronic message is ever sent (promotions, sponsored content), **İYS registration** and İYS-based consent checks are required, and an easy free opt-out must exist ⚖️.
- Transactional emails (verification, security, notifications the user enabled) are not marketing.
- Marketplace: netmekan does not sell; if it ever intermediates payments or becomes commercial, intermediary service provider obligations under e-commerce law and consumer law (distance contracts, pre-information) apply ⚖️.
- Sandbox payments: clearly labelled test mode; no real transactions; no distance-sales contracts needed while nothing is sold.

## 4. Points, games, gambling

- Points have **no monetary value**, cannot be bought with real money (sandbox only) or cashed out, prizes are cosmetic → avoids e-money and gambling regulation. Never add real-money wagering, loot boxes for money, or betting ⚖️.

## 5. Copyright and third-party content

- **User content licence** in terms: users keep ownership; grant netmekan a licence to host/display; users warrant they have rights.
- **Copyright complaints** workflow (feature 05 legal requests; Law 5846 FSEK). Repeat infringer policy.
- **News:** headline + short feed summary + link only; thumbnails behind flag ⚖️.
- **Course notes:** only self-created; no textbooks/exam leaks.
- **Video:** only licensed/legal sources (YouTube embeds per YouTube terms; public domain; licensed providers with contracts). Watch parties sync users' own playback; no re-streaming.
- **Games:** original implementations, original names/art; CC0/CC-BY assets credited.
- **Word lists, datasets:** check licences (e.g., word game list).

## 6. API terms summary

| API | Key terms to honour |
|---|---|
| TMDB | Non-commercial free use; attribution + "This product uses the TMDB API but is not endorsed or certified by TMDB."; logo per guidelines in About/Credits; commercial use needs a written agreement |
| JustWatch (via TMDB watch providers) | Credit JustWatch as the source of watch-provider data; don't use their logo/name beyond allowed |
| YouTube API Services | ToS + Developer Policies + Required Minimum Functionality; identify via Referer; don't modify player/ads; privacy notice must mention YouTube embeds (Google privacy policy) |
| Wikimedia | User-Agent policy; rate limits; CC BY-SA attribution and licence link |
| Urban Dictionary | Unofficial endpoint, no granted API licence; link back; feature flag; owner decides ⚖️ |
| Cloudflare Turnstile | Mention in privacy notice (processor; transfers) |
| Stripe / iyzico | Sandbox terms; no live use |
| AI providers | Bot owners accept provider terms; site terms require compliance |

## 7. Accessibility law

Turkey has accessibility obligations mainly for public bodies; for a private site WCAG 2.2 AA is a quality goal (and the EU Accessibility Act applies to certain services for EU users, mainly commercial ones). Publish an accessibility statement.

## 8. Required legal documents (drafted in Phase 7 by the implementer as **drafts**, reviewed ⚖️)

Privacy notice (KVKK aydınlatma metni, tr + en), Terms of use, Community rules, Cookie policy, Marketplace rules + prohibited items, AI bot policy, Copyright/takedown policy, 5651 identification and notice page, Dating terms + explicit consent text (Phase 21), Newsletter consent text, Responsible disclosure policy, Accessibility statement, Moderation/appeals policy, Retention & destruction policy (internal).

## 9. Pre-launch legal gate ✅

- [ ] Operator identity decided and shown ⚖️
- [ ] Privacy notice + terms + rules + cookie policy reviewed ⚖️
- [ ] Processor list with locations and transfer safeguards ⚖️
- [ ] VERBİS status confirmed ⚖️
- [ ] Traffic log retention configured as advised ⚖️
- [ ] Notice-and-takedown + legal contact working
- [ ] 18+ gate and minor-report flow working; social-network-provider classification assessed ⚖️
- [ ] TMDB/JustWatch/Wikipedia attributions in place (when those modules ship)
