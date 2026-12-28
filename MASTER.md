# MASTER.md — Smart Poultry Climate & Feed Conversion Tracker

**Software Phase · v2.1 · 25 Dec 2026 · supersedes v2.0 (ignore older copies)**
**UI/visual/motion companion: `docs/UI-GUIDE.md` (authoritative for all UI work) · primary UI reference: `docs/references/ref-01-ui-style.png`**
Owner/architect: **Arpit** (talk to him in Hinglish). Implementer: **Antigravity**. Product spec: `docs/PRD.md` (PRD v2.0).

**Precedence:** Arpit's latest message > this file > PRD. The PRD contains known errors and gaps (Section 3). Never copy it blindly.
**Scope:** software only (web first, then native app). IoT hardware/firmware/edge-agent comes later in `MASTER-IOT.md`, but the software is built **IoT-ready** (Section 16).
**You never edit this file.** If you think it is wrong, write a proposal in `docs/DECISIONS.md` and ask Arpit (Section 18).

---

## 0. How to read this file

Every loop iteration: read **Section 0, Section 2, `docs/PROGRESS.md`**. Read the other sections when your task touches them:

| Task type | Read |
|---|---|
| Anything | 0, 2, 3 |
| Schema / DB | 6, 8 |
| Auth / permissions / any endpoint | 7, 9 |
| Formulas, alerts, ingestion, sync | 8 |
| Realtime, notifications | 10 |
| Any UI work | 11 + `docs/UI-GUIDE.md` (always) |
| Tests / done-check | 12 |
| Infra, CI, release | 13 |
| Picking what to build next | 14, 15 |

### The 20 golden rules

1. **Real product, no dummy data.** Every screen runs on the real API, DB and auth. Empty = a proper empty state, never fake rows. Only two exceptions: the dev-only `tools/sensor-simulator` (Section 16) and Arpit-approved reference data (D6).
2. **Never design UI on your own.** UI follows Arpit's references: the primary visual direction is `docs/references/ref-01-ui-style.png`, implemented exactly as described in `docs/UI-GUIDE.md` (tokens, layout, components, **premium motion**). Take the visual language, build an **original** UI (never copy the reference's brand name/logo/copy). Anything the reference/guide does not cover = ask Arpit, and list invented screens/states for his approval.
3. **When unsure, ask Arpit** (Section 18). Do not guess on security, money, data model, agronomy numbers, legal text or UI.
4. **Security is a feature, not a phase.** Deny-by-default authorization, tenant isolation, validated input, audited actions (Section 7). Nothing "later".
5. **Small, logical, algorithm-driven code.** Pick the right data structure first (Section 8). No boilerplate padding, no clever-for-nothing.
6. **No dead code, unused files, unused dependencies, leftover TODOs, scaffold boilerplate, duplicate utilities.**
7. **Verify everything yourself** (Section 12) and record evidence in `PROGRESS.md`. "Should work" is not done.
8. **Backend must not crash or corrupt data.** Every external call has timeout, retry policy, and a defined failure mode.
9. **Safety principle:** climate/feed control must never depend on cloud or internet. Cloud = intelligence, history, communication. Software must never assume it controls birds' safety.
10. **Sales honesty:** UI/copy/reports never promise FCR or mortality outcomes. Mark every estimate as an estimate.
11. **No naked numbers:** every KPI shows its target/range, and its formula/inputs on demand. Estimated vs measured is labelled. Missing inputs show "not entered", **never zero-filled**.
12. **Hindi + English for every user-facing string.** No hardcoded text. i18n keys only.
13. **Units/time:** timestamps UTC (`Date`); display Asia/Kolkata; farm-local calendar dates stored as `"YYYY-MM-DD"` strings; money = integer paise; mass = integer grams.
14. **Every mutating endpoint is idempotent** (idempotency key or natural key) and concurrency-safe (version field / `If-Match`).
15. **Audit everything the PRD says** (control actions, overrides, rule/profile/threshold changes, alert acks, role changes, logins, exports, deletions).
16. **Never invent** package names, APIs, agronomy values or legal claims. Check the registry/docs/types for the version actually installed. Ask if data is missing.
17. **3-strikes rule:** same failure after 3 fix attempts → stop, write analysis, ask Arpit (Section 2).
18. **Secrets never in git, chat, logs, screenshots, or test fixtures.**
19. **Vertical slices:** every phase ends in something that works end-to-end, is tested, and is demo-able to Arpit.
20. **Keep it boring and maintainable:** modular monolith, explicit modules, shared pure logic in `packages/shared`.

---

## 1. Project snapshot & fixed decisions

- **Product:** poultry (broiler + layer) climate, feed and FCR platform. Roles: farmer/owner, manager, worker, vet, integrator staff, installer, platform admin.
- **Client product:** this is for a client's organization → production-grade quality, no hackathon shortcuts.
- **Arpit's fixed decisions:** Web with **Next.js** first, then **React Native (Expo)** app. **MongoDB**. Backend language = Antigravity's choice (recommendation below). No dummy data. UI strictly from Arpit's references (primary: `ref-01-ui-style.png`, built per `UI-GUIDE.md`, with premium animations such as sliding-line text reveals). High security.
- **Deviations from PRD (intentional, record in DECISIONS.md):** Next.js instead of Vite+React (Arpit's call; PRD §7 rejected Next.js because SSR isn't needed, so treat the dashboard as client-heavy: TanStack Query + Socket.io; use server components only for shell/auth gating). Fastify/Express choice open.
- **Versions:** PRD says Node 20 / React 18. Node 20 reached end-of-life in 2026, so **use the current Active LTS Node (expected Node 24; verify on the official release page) and latest stable Next.js/React/Expo/MongoDB driver at build time.** Pin exact versions, commit the lockfile.

---

## 2. Operating protocol (the LOOP)

```
LOOP until Section 19 passes:
 1 READ    MASTER §0/§2 -> docs/PROGRESS.md -> docs/OPEN_QUESTIONS.md. Never rely on chat memory; files are truth.
 2 PICK    first unchecked, unblocked task in phase order (Section 15). Blocked -> next independent task.
 3 SPEC    write a task spec in PROGRESS.md (template below) BEFORE coding.
 4 ASK     any ambiguity / missing reference / missing key -> Section 18 question, mark BLOCKED, continue elsewhere.
 5 BUILD   smallest tested increment. One logical change per commit.
 6 VERIFY  Section 12 checklist for this task. Fail -> fix -> VERIFY again.
 7 CLEAN   remove dead code/deps/files; re-read the diff as a reviewer.
 8 RECORD  update PROGRESS.md (evidence), DECISIONS.md (new decisions), SECURITY.md (if security-relevant).
 9 GOTO 1
```

**Task spec template (in PROGRESS.md):**
```
### <id> <title>            status: TODO|DOING|BLOCKED|DONE
Goal / PRD refs (FR-x, US-x, TC-x):
Design: data structure + algorithm chosen and why (2-5 lines)
Security impact: authz rule, inputs validated, audit events
Tests: unit / integration / e2e / security / failure-mode (names)
Evidence (filled at DONE): commands run + results, browser checks done, screenshots path
```

**Stop conditions (only these):** (1) need input from Arpit and no independent task is left; (2) all phases done and Section 19 passes → final report; (3) critical security or data-loss risk discovered → stop immediately and report.

**3-strikes rule:** if the same failure survives 3 fix attempts, stop that task. Write root-cause analysis + options in OPEN_QUESTIONS.md and ask. Do not loop forever, do not weaken a test to make it pass.

**Git hygiene:** branch per phase (`phase-3-logs`), Conventional Commits, small commits, never force-push, never commit `.env`/keys/dumps, pre-commit secret scan, CI must be green before merge to `main`.

**Dependency policy:** every dependency needs a reason in DECISIONS.md. Check it is maintained, licensed compatibly, not a typosquat, and has no known advisories. Prefer the platform/stdlib over a package. Install with scripts disabled by default (`--ignore-scripts`) and enable per-package only when required.

**Context hygiene:** after ~every 3 tasks, re-read MASTER §0/§2 and PROGRESS. Large refactors need a DECISIONS.md entry first.

**Definition of Done (per task):** typecheck + lint + unit + integration pass; authz/IDOR/validation tests exist for new endpoints; failure-mode test exists; for UI: Section 12.5 checks pass in a real browser; no dead code; docs/OpenAPI updated; evidence recorded.

---

## 3. PRD errata & conflicts (audit results — resolve exactly as written)

| # | Where in PRD | Problem | Resolution |
|---|---|---|---|
| E1 | Fig. 14 | Top bar says "QuickKart-style" (stray text from another product) | Ignore |
| E2 | App. E | Column "Cum. feed kg/1000 birds" holds ~0.11…~3.85 which are **kg per bird** | Treat as kg/bird (×1000 for per-1000). Unit mistake in PRD |
| E3 | Fig. 12 vs §11 table | Chart: day 28 = 21 °C, day 42 = 19 °C. Table: week 4 = 24-26 °C, week 5-6 = 21-24 °C. Also §2.1 "suffers above 28 °C by week 6" is a stress threshold, not a target | Neither is authoritative. Climate/feed data = config data from breed guide/vet (D6) |
| E4 | Fig. 13 vs §11.1 | −0.05 FCR = 1,100 kg/₹46,200 (22,000 kg, no mortality) vs 1,056 kg/₹44,352 (21,120 kg sold) | Both illustrative. Any ROI view must compute from real batch inputs and be labelled estimate |
| E5 | §7.3 API | `?from&to;&res;` and `?lat&lng;` contain stray `;` (HTML-entity artifacts) | Use `from`, `to`, `res` / `lat`, `lng` |
| E6 | §7.2, §13, US-27, FR-64 | `users.role` is a single global field, but one person can be owner on farm A, worker on farm B, vet on many. Roles table lacks **Installer**; US-27 mentions "operator/view-only" | Use a **memberships** model (Section 6). Roles: owner, manager, worker (with `permission: operator|view_only`), vet, integrator_staff, installer, admin (platform staff) |
| E7 | Fig. 9 vs App. B | Lifecycle has PLANNED; schema enum omits it | Statuses: `planned, brooding, growing, finishing, closed` (layers: D5) |
| E8 | `batches.sale` | Single sale object, but broiler lifting is often **partial (thinning)** | Ask D4. Default: `saleLots[]` collection |
| E9 | `profiles` | Only climate/feed/light curves, but PRD needs standard **weight, FCR, mortality** (US-17, Journey B "standard 1.52", FR-16 "% vs standard") and layer lay-% curves | Extend profile schema with `weightCurve`, `fcrCurve`, `mortalityCurve`, `layCurve` |
| E10 | §11.1 | "Mortality-corrected FCR" and "EPEF" are named but undefined | Proposed formulas in §8.1; confirm with vet (D9) |
| E11 | §29.8 / FR-18 | Uniformity needs **individual weights**, but entry captures only count + total/avg. Uniformity is defined two ways (% within ±10% of mean in dictionary; CV in §11) | Sample entry accepts optional individual weights (or farmer-entered "within ±10% band" count). Compute both; primary = ±10 %, CV secondary. Without data → "not entered" |
| E12 | App. B/C vs §12.1 | `messageHi` examples are **Roman-script** ("taapmaan") but a Devanagari font is mandated | Ask D2. Default: Devanagari for UI + alerts |
| E13 | §22.1 | Dedupe on `(deviceId, ts, sequence)` — **MongoDB time-series collections do not support unique indexes** | Use the anti-replay design in §8.2 (do not rely on a unique index) |
| E14 | Alert matrix | "Mortality > 2× 7-day avg" breaks when the avg is ~0 | Add floor: also require ≥ max(3 birds, 0.05% of alive flock) (tunable) |
| E15 | Alert matrix vs §22.2, Journey A | Alert thresholds (profile max +1.5 °C for 5 min) and control stage thresholds are different things | Keep two separate configs: `controlBands` (edge, future) and `alertRules` |
| E16 | §10 FR-39 vs FR-63 | "Immutable audit" conflicts with DPDP erasure | **Crypto-shredding:** audit rows store PII only as encrypted references/tokens; erasure deletes the key/mapping, chain stays valid |
| E17 | §22.11 | "Revoked sharing disappears within one sync cycle" is too weak | Revocation is **immediate**: query scope uses live membership/share state, sockets disconnected within seconds |
| E18 | Fig. 8, Fig. 11 | ER arrows garbled; use-case actors overlap/unlabelled | Use text tables (§7.2 + Section 6) |
| E19 | §1, FR-26 vs Arpit | Farmers are mobile-first; Arpit wants web first | Web must be fully responsive. D11: optional PWA bridge. Offline-safe sync API is built in Phase 3 regardless |
| E20 | App. B vs §7.2 | `waterFlow` vs `waterFlowLpm`; `readingsDaily` vs `readingsHourly/Daily` | Use `waterFlowLpm`; collections `readingsHourly`, `readingsDaily`. Daily water: add `waterSource: manual|metered` |
| E21 | FR-22 vs FR-50 | Voice escalation appears in both | One channel `voice` (IVR), Should-priority |
| E22 | Fig. 10 | Lifecycle shows ESCALATED as a sequential state | Model as state machine `triggered→notified→acknowledged→resolved` with escalation as timers/flag in parallel |
| E23 | §22.9 / FR-40 | Plans, retention entitlements, GST/recurring-UPI details unspecified | D10 |

---

## 4. Decision register (ask Arpit at Phase 0; defaults apply if no answer)

| ID | Question | Recommended default | Needed by |
|---|---|---|---|
| D1 | Backend framework | Node LTS + TypeScript + **Fastify** (shares logic with web/mobile/edge). Justify in DECISIONS.md if different | P0 |
| D2 | Hindi script in UI/alerts | Devanagari; Roman optional later | P1 |
| D3 | Roles model (E6) | Memberships with roles above + installer | P1 |
| D4 | Partial sale lots (E8) | Yes, `saleLots[]` | P2 |
| D5 | Layer lifecycle & depth (PRD OQ5) | Broiler first. Layer: states `rearing, pre_lay, laying, culled`, egg module (FR-17/53) in Phase 4b | P2 |
| D6 | Source of breed/standard curves (E3, E9) | Arpit/vet provides breed guide data. Until then PRD App. E may be loaded only as `verified:false` "starter draft" that shows a warning banner, and **blocks any future automation** until a vet verifies | P2 |
| D7 | Initial breed list | From Arpit/client | P2 |
| D8 | Mortality cause tags list | Arpit/vet provides | P3 |
| D9 | Formulas to confirm: mortality-corrected FCR, heat-risk index + bands | Proposal in §8.1; config data, not hardcoded | P4 |
| D10 | Plans/limits/GST/invoice fields/recurring UPI | PRD prices as placeholders in config only (₹499 / ₹999 per shed, estimates) | P7 |
| D11 | PWA/offline bridge for web | Not in MVP; revisit after web phase | P8 |
| D12 | Cloud/branding/domain | AWS Mumbai + Atlas Mumbai; client domain | P0 |
| D13 | Notification providers + final Hindi template wording | Providers in Section 17; wording from client | P6 |
| D14 | Privacy policy/ToS text, retention, DPDP data-fiduciary details | Client legal provides | P7 |
| D15 | Integrator data-sharing consent (PRD OQ4) | Opt-in per farm, recorded consent, instantly revocable | P7 |
| D16 | Pricing basis: per shed vs bird capacity (PRD OQ3) | Per shed; schema keeps `capacityBirds` for later | P7 |
| D17 | Admin/integrator-staff MFA | Mandatory (TOTP or passkey) | P1 |
| D18 | Tenancy model | Single DB, strict tenant scoping in repository layer | P0 |
| D19 | Sandbox keys/test phone numbers for OTP/WhatsApp/payments | Arpit provides | P1/P6/P7 |
| D20 | Font families (Latin headline/UI, mono, Devanagari) and licences | Inter Tight or Instrument Sans + Inter, JetBrains Mono or Geist Mono, Noto Sans Devanagari (all self-hosted) | P1 |
| D21 | Product brand name, logo, tagline (the reference's "Quorum" must NOT be used) | Neutral functional copy until Arpit provides | P1 (UI-A) |
| D22 | Light theme only for MVP? | Light only (reference is a light shell); dark mode later | P1 |
| D23 | Semantic status colours (ok/warning/critical/stale/info), icon + text always | Proposal in UI-GUIDE §2.2, needs Arpit's approval | P1 |

---

## 5. Architecture & stack

**Modular monolith** (PRD names premature microservices a risk). Separate processes only for `api` and `worker`.

```
smart-poultry/
  apps/
    api/        REST + Socket.io gateway + MQTT ingestion subscriber
    worker/     BullMQ: alerts, notifications, rollups, reports, cron
    web/        Next.js (App Router, TS strict)
    mobile/     Expo React Native (Phase 9)
  packages/
    shared/     zod schemas, types, pure domain logic (formulas, rules, schedules). Used by api+worker+web+mobile+future edge-agent
    ui/         design tokens + components derived from Arpit's references (Phase-gated)
    config/     tsconfig, eslint, prettier
  tools/
    sensor-simulator/   dev-only (Section 16)
  infra/        docker-compose (dev), Dockerfiles, nginx, CI, (terraform optional)
  docs/         PRD.md, MASTER.md, UI-GUIDE.md, references/ (ref-01-ui-style.png), qa/ui/ (screenshots + motion recordings), PROGRESS.md, DECISIONS.md, OPEN_QUESTIONS.md, SECURITY.md, EXTERNAL_SERVICES.md, runbooks/, openapi/
```

| Concern | Choice |
|---|---|
| Runtime | Node Active LTS, TypeScript strict, pnpm workspaces + Turborepo |
| API | Fastify (or justified alternative), zod validation + serialization, OpenAPI generated from zod, `/api/v1` |
| DB | MongoDB Atlas (replica set; transactions need it). Mongoose (strict, `sanitizeFilter`) or native driver behind repositories |
| Queue/cache | Redis + BullMQ; rate limits; live-state cache; Socket.io Redis adapter |
| Devices | MQTT over TLS, EMQX; ingestion uses **shared subscription** (`$share/ingest/...`) for horizontal scaling |
| Realtime | Socket.io with authenticated handshake, per-farm/shed rooms |
| Web | Next.js, TanStack Query, Zustand (UI state), ECharts, i18next (or next-intl), Socket.io client |
| Mobile | Expo React Native, shared packages, MMKV/SQLite offline queue, secure storage |
| Auth libs | `jose` (JWT), `argon2`, `otplib` (TOTP) / WebAuthn for admin |
| PDF | Playwright/Chromium HTML→PDF in an isolated worker (correct Devanagari shaping, unlike pdfmake/PDFKit). Bundle Noto Sans Devanagari |
| Observability | pino, OpenTelemetry, prom-client + Grafana, Sentry |
| Tests | Vitest/Jest, light-my-request/Supertest, Testcontainers, Playwright, fast-check, k6 |
| Maps | MapLibre/Leaflet + OSM (farm geo pin) — avoids paid map keys |
| Fonts | Self-host Latin + mono + Noto Sans Devanagari (no Google Fonts CDN: CSP, privacy, offline); choices per D20 |
| Motion | CSS transitions/keyframes + the **Motion** library for React (layout/shared-element/stagger; verify current package name at build time); Reanimated on mobile. Shared tokens in `packages/ui/motion`. No GSAP/Lottie/Three without a DECISIONS.md justification |
| Icons | One line-icon set (e.g. Lucide), ~1.5 px stroke |

**Dev infra (`infra/docker-compose.dev.yml`):** MongoDB single-node replica set, Redis, EMQX, Mailpit (if email). One command to start; seeds nothing except via real flows (Section 1 rule 1).

**Next.js specifics:** tokens never reach browser JS (BFF route handlers proxy to the API; refresh token in `HttpOnly; Secure; SameSite` cookie). **Next.js middleware is NOT a security boundary** (see the 2025 middleware auth-bypass advisory, CVE-2025-29927): all authorization is enforced in the API. Keep Next.js on the latest patched release.

**Config:** env only, validated by zod at boot (invalid/missing = refuse to start). Feature flags in DB.

---

## 6. Data model (authoritative list; extends PRD §7.2)

Conventions: ObjectId `_id`; `createdAt/updatedAt`; `version` integer (optimistic concurrency); `schemaVersion`; every tenant document has `farmId` (integrator data also `orgId`); soft-delete = `archivedAt`; money = integer paise; mass = integer grams (feed too); local dates `"YYYY-MM-DD"` + farm `tz` (default Asia/Kolkata).

| Group | Collections |
|---|---|
| Identity & tenancy | `users` (mobile as encrypted value + HMAC blind index, language, status), `organizations` (integrators), `memberships` {userId, scope{farm\|org}, role, permission, shedIds[], status}, `invites`, `sessions` (refresh token families, hashed), `otpChallenges`, `consents`, `shareGrants` (vet/integrator access, revocable), `integratorContracts` |
| Core | `farms`, `sheds`, `batches` (status incl. `planned`), `saleLots`, `profiles` (versioned: climate, feed, light, **weight, fcr, mortality, lay** curves, `verified` flag), `thresholds` (per-shed overrides within guardrails) |
| Logs | `logEntries` (append-only ledger of taps/entries), `dailyLogs` (derived aggregate), `weightSamples`, `feedTypes`, `feedEvents`, `mealSchedules`, `siloLevels`, `feedStock` (deliveries/adjustments), `eggGrades`, `chickQuality`, `medicineSchedules`, `checklistTemplates`, `checklistRuns`, `visitNotes`, `expenses` |
| Telemetry | `devices`, `deviceCredentials` (hashed), `claimCodes`, `ingestionState` (per-device sequence window), `readings` (time-series), `readingsHourly`, `readingsDaily`, `controlActions` |
| Alerts & comms | `alerts`, `alertEvents` (timeline), `notificationOutbox`, `notificationPrefs`, `messageTemplates` |
| Business | `plans`, `subscriptions`, `invoices`, `paymentEvents` (webhook ledger) |
| Platform | `auditLogs`, `auditAnchors`, `idempotencyKeys`, `reportJobs`, `shareLinks`, `supportTickets`, `featureFlags`, `apiKeys` (partner, hashed), `webhooks`, `firmwareReleases` (IoT phase) |

**Key rules**
- **Offline-safe logging:** every tap/entry is a `logEntries` row with a client-generated `entryId` (unique) → `dailyLogs` is derived. This avoids conflicts when two workers log mortality on the same date offline. PRD's "duplicate-date edit with audit" is implemented as an audited correction entry.
- **Alive birds** = placed − Σ(mortality + culled) − Σ(saleLots.count). All KPIs derive from this.
- **Time-series `readings`:** `timeField: ts`, `metaField: meta{deviceId, shedId, farmId, source}`, granularity matched to 30-60 s sampling, raw TTL 30 days. **No unique index is possible** → dedupe via `ingestionState` (§8.2). Do not plan to update raw docs. Verify exact feature limits against the Atlas version in use.
- **Retention:** raw 30 d, hourly 13 months, daily indefinite (plan entitlements may shorten user-visible history).
- **Indexes:** start from PRD §7.2, add per query; every list endpoint verified with `explain()` (no COLLSCAN). Cursor pagination (never offset).
- **Audit log:** per-farm hash chain with a sequence number (see §7), DB user for the app has **insert-only** rights on `auditLogs`.
- **Profile age advance:** pure function `profileTargetsFor(batch, now)` (IST day boundary).

---

## 7. Security specification (target: OWASP ASVS L2 + API Top 10 + DPDP principles)

Every item below needs an implementation note in `docs/SECURITY.md` (item → where → which test). Generic "helmet + JWT" security is **not acceptable**.

**Identity & sessions**
- Mobile-number OTP. 6 digits from CSPRNG, stored as HMAC (server pepper), 5 min expiry, single-use, max 5 attempts, resend cooldown, identical responses for existing/non-existing users.
- **Do not hard-lock numbers** (attacker could lock a victim out). Use escalating cooldowns per number + per IP + per device.
- **SMS-pumping/toll-fraud protection:** +91 only (configurable), per-IP/ASN/device limits, daily SMS budget cap with alert, anomaly alerts.
- Access token 15 min (EdDSA/ES256, `kid` rotation, reject `alg:none`); **refresh rotation with reuse detection** (reuse → revoke family + audit + notify). Session check against Redis for instant revocation (membership change, logout-all, reuse).
- **Step-up** (fresh OTP / PIN) for billing, user management, ownership transfer, account deletion, bulk export. Shared-family-phone case: PIN-protected owner actions (PRD §22.6).
- **SIM swap / number change:** re-verification + owner approval for farm transfer (PRD §22.6).
- **Admin, integrator_staff, support:** mandatory MFA (TOTP/passkey). No impersonation feature. Support access to a farm is consent-flagged, time-boxed and audited (PRD §22.12).

**Authorization & tenancy (most critical)**
- One centralized **policy layer**: role × resource × action × scope (farm, shed, contract, share). Deny-by-default. No ad-hoc `if (role===...)` in handlers.
- Never trust client `farmId/shedId/orgId`; derive from live membership. Repository layer injects tenant filters so forgetting is impossible.
- Automated **IDOR matrix tests** for every resource × role. Integrator sees contracted farms only; vet sees shared farms only; revocation effective immediately (E17).
- Socket.io: authenticate handshake, authorize each room join against live membership, re-check on membership change (force-disconnect), rate-limit events, origin allowlist.

**Input & injection**
- zod strict schemas on body/query/params/headers (unknown keys rejected). Responses serialized through schemas (no field leaks, no `passwordHash`-style accidents).
- NoSQL injection: user input never becomes operators; Mongoose `sanitizeFilter`; build queries server-side.
- Uploads (photos): MIME + magic bytes, size caps, re-encode images, random keys, private bucket, short-lived signed URLs, EXIF stripped.
- Outbound fetch allowlist (weather/payment/providers) to prevent SSRF.
- **PDF renderer isolation:** render only our own templates, escape all data, JS disabled, network blocked, separate container, no secrets mounted.

**Data protection**
- TLS 1.2+ everywhere, HSTS; Atlas encryption at rest; encrypted backups.
- **Field-level encryption** (AES-256-GCM, envelope keys from a KMS, key rotation plan) for mobile numbers and other PII + HMAC blind index for lookups.
- PII never in logs/Sentry (redaction middleware + test). Secrets only from secret manager/env.
- **Crypto-shredding** for erasure (E16). Retention enforced by jobs.
- **DPDP:** consent records, purpose limitation, export/erasure endpoints, breach-response runbook, privacy notice (Hindi+English from client, D14). Confirm obligations with the client's legal team.

**Web & API hardening**
- Nonce-based CSP, HSTS, `frame-ancestors 'none'`, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`, strict CORS allowlist, CSRF protection on cookie flows (SameSite + Origin check + double-submit).
- No `dangerouslySetInnerHTML` (or sanitized with documented reason).
- Public share-link endpoint: 256-bit random tokens (stored hashed), expiry (default 7 d), revocable, downloads audited, tight rate limit.
- Payment/other webhooks: signature verification + replay window + idempotent processing + provider IP allowlist where available.

**Abuse & availability**
- Redis sliding-window/token-bucket rate limits per user/IP/route class (auth tightest); body size/timeouts; pagination caps; query cost limits; anomaly alert on bulk export.

**Audit**
- Immutable, **tamper-evident**: hash chain **per farm stream** with monotonically increasing `seq` (single writer per stream via transactional head update or a serial audit queue), app DB role insert-only, daily chain-head anchoring to object-lock storage. Viewer for admin/owner.

**Devices (design now, enable in IoT phase)**
- Per-device credentials (hashed), topic ACL (device may only publish `farm/{f}/shed/{s}/device/{d}/#`), unclaimed devices rejected, credentials revocable remotely, TLS (X.509 later).

**Supply chain & process**
- Lockfile, install scripts disabled by default, audit in CI, minimal deps, SBOM, secret scanning, signed releases/provenance if available, Dockerfiles non-root with minimal base images.
- `docs/SECURITY.md`: STRIDE threat model, data classification, key rotation, incident runbook, security test inventory. Phase 8 = self-audit table + recommend external pen-test before production.

---

## 8. Domain logic & algorithms (pure functions in `packages/shared`, 100% unit-tested)

### 8.1 Formulas
- **Alive birds**, `mortalityPct = (dead+culled)/placed × 100`, `livabilityPct = 100 − mortalityPct`.
- **FCR (final)** = feed kg ÷ live weight sold kg (PRD §11.1; worked example must reproduce 1.65).
- **FCR (in-batch estimate)** = cumulative feed ÷ biomass estimate. Biomass(d) = alive(d) × w(d). `w(d)` = **linear interpolation** between weight samples; after the last sample, extrapolate by `w_last × std(d)/std(d_last)` from the standard weight curve; with no samples, use the standard curve and label **"estimate — add a weight sample"** (PRD §29.5).
- **Mortality-adjusted FCR (proposed, confirm D9):** feed ÷ (live weight sold + Σ dead-bird weight at death day from the standard weight curve).
- **EPEF** = (livability% × avg live weight kg × 100) ÷ (age days × FCR).
- **ADG** from weight samples; **uniformity %** = share of individual weights within ±10 % of mean; **CV** = σ/mean.
- **Layers:** `henDayPct = eggs/hensAlive×100`, `feedPerEggG = feedG/eggs`, cracked %.
- **Water:** ml/bird/day; water:feed ratio (typical 1.8-2.2 is an estimate → advisory only).
- **Cost:** `costPerKg = total cost ÷ live kg sold`; margin = revenue − cost (missing inputs → "not entered").
- **Degree-hours above limit:** trapezoidal integral of `max(0, T − profileTempMax(age))` over time; gaps are flagged, not interpolated.
- **Silo days-left** = kgRemaining ÷ projected daily intake (`feedCurve g/bird × alive`, blended with trailing actual intake).
- **Heat-risk index:** formula and bands are vet-approved **config data** (D9), not hardcoded.
- **Advisories need minimum data** (e.g. ≥7 days feed + ≥1 weight sample) and show reasoning.
- Late/offline data → recompute affected KPIs and write an audit note (PRD §22.4).

### 8.2 Telemetry ingestion (at-least-once MQTT QoS 1 ⇒ duplicates are normal)
1. Subscribe with a shared subscription; parse + validate against versioned zod schema.
2. Authenticate the device identity (claimed, not revoked) and match topic ids to the registry.
3. **Anti-replay/dedupe:** per device keep `maxSeq` + a bitmap window (like IPsec anti-replay) in `ingestionState`/Redis. Seen → drop (idempotent ack). Older than window but within the 7-day late-data rule → accept via a slower exact-check path.
4. Range checks (temp −10..60 °C etc.) → `quality: suspect|fault`, never silent drop. Timestamps >5 min in the future → flagged (clock skew, TC-27).
5. Write to `readings` (bulk insert), update Redis live-state **only if newer** (monotonic), publish Socket.io event.
6. Mark `(shedId, hour)` / `(shedId, day)` buckets **dirty**; worker recomputes rollups idempotently (min/avg/max, degree-hours) — handles late data.
7. **Stale** after 3 missed intervals; device offline after 15 min without heartbeat (MQTT last-will + `lastSeenAt`).
8. **Sensor faults:** stuck (zero variance over window, tunable), out-of-range, drift; control-average uses healthy nodes only; if nodes disagree >2 °C use the higher (bird-safe) and raise a sensor-fault alert (shared function for future edge use).
9. Charts API reads rollups only beyond 48 h; downsample with **LTTB** for point budgets.

### 8.3 Alert engine
- Rule types: threshold-sustained (value vs limit for N minutes), rate-of-change, absence-of-data, anomaly (feed reconciliation, mortality spike with floor E14, intake deviation >10 %, water zero-flow in **daylight** using sunrise/sunset computed from farm geo with a standard solar-position algorithm).
- Sustained windows kept as per-shed rolling state (persisted for restart-safety), not DB scans.
- State machine: `triggered → notified → acknowledged → resolved` (resolve = normal for 10 min, hysteresis); escalation (15 min manager, 30 min owner/integrator, configurable) via **BullMQ delayed jobs that re-check state when they fire** (restart-safe, idempotent).
- Flapping/alert storms: debounce + per-type token bucket + summary alert.
- Every alert: what, where, current value, limit, auto-action taken, suggested action (Hindi + English). Critical bypasses quiet hours; warnings bundle into digests.
- **Notification outbox** pattern: durable rows → workers → channel adapters (push → WhatsApp → SMS → voice) with retry/backoff, provider fallback (template rejected → SMS), dead-letter, dedupe per alert+channel+recipient.
- Alert thresholds = profile-derived defaults + per-shed overrides inside guardrails (FR-58); changes audited.

### 8.4 Offline sync (mobile + any future client)
- Client sends batches of entries with `entryId`s + `Idempotency-Key`; server applies in order, returns per-entry result (applied/duplicate/rejected+reason). Never partially corrupts.
- `GET /sync/bootstrap` + delta by `updatedAt` cursor for read caches. Conflict policy documented per entity (ledger = no conflicts; profile/threshold edits = version check → 409 with server state).

### 8.5 Benchmarking & ranking
- Rank by **delta vs breed standard at the same age**, then cohort z-score; show raw values alongside; farms with insufficient data are listed separately, never ranked; cursor-paginated, stable sort.

### 8.6 Time & locale
- Use a tz-aware lib (Luxon/date-fns-tz/Temporal), never manual offsets. "Today" = farm-local date. Cron "daily 05:00 IST" jobs are tz-explicit. `Intl.NumberFormat('en-IN')` for lakh/crore grouping.

### 8.7 Algorithm cheat-sheet (use where it genuinely fits)
LTTB downsampling · running stats/EWMA/median filter (spike & stuck detection) · hysteresis state machine + min on/off timers (shared with edge) · delayed-job/min-heap timers (escalation) · token bucket / sliding window (rate limit, alert flapping) · anti-replay bitmap window (dedupe) · interpolation (biomass) · trapezoid integration (degree-hours) · hash chain (audit) · cursor pagination · dirty-bucket rollups · property-based tests (fast-check) for formulas.

---

## 9. API conventions & surface

**Conventions:** `/api/v1`, JSON, cursor pagination, `Idempotency-Key` on mutations, `If-Match`/`version` on edits, rate-limit headers, consistent errors `{error:{code, messageHi, messageEn, requestId}}`, OpenAPI generated from zod, `GET /version` returns min supported app version (force-update), `/health/live` + `/health/ready` (checks DB/Redis/broker).

**Baseline = PRD §7.3 (48 endpoints, fixing E5).** **Required additions (PRD omits them but features need them):**
- **Auth/session:** logout, logout-all, session list/revoke, step-up verify, profile update (language, quiet hours), push-token register/unregister, MFA enrol/verify, phone-change request/verify.
- **Tenancy:** farm members list/invite/accept/revoke, transfer ownership, vet share grants (create/revoke), integrator contracts + consent, organizations.
- **Structure:** list/update/archive sheds, list batches (filters), batch close, **sale lots**, compare batches, KPI endpoint with formula/inputs breakdown.
- **Logging:** log entries (create/correct), daily-logs list, weight samples list (with individual weights), mortality cause tags, egg grades, chick-quality, feed types, **meal schedule (get/put, pause/skip)**, silo/feed stock (deliveries, adjustments), expenses, medicine/vaccine schedule + completion, checklists (templates/runs), visit notes (+uploads).
- **Config:** profile get/versions/patch (new version), integrator profile push + farm accept/decline, per-shed thresholds get/put, notification prefs.
- **Alerts:** get alert, timeline, ack (existing), test-alert.
- **Devices/installer:** get device, revoke, claim codes, installer survey submit, calibration checklist sign-off.
- **Reports:** create job, job status, share (create/revoke), public share download.
- **Billing:** plans, invoices (+PDF), change plan.
- **Support:** list tickets, ticket messages.
- **Data rights:** async farm export (JSON/CSV) job + download; deletion status.
- **Partner API (FR-48):** API-key CRUD, read-only `/partner/v1/*`, webhooks CRUD.
- **Admin:** user/farm lookup, feature flags, audit viewer, fleet health (existing), metrics (existing).

---

## 10. Realtime & notifications
- Socket.io events: `shed:live`, `shed:stale`, `alert:new|update`, `batch:kpi`, `device:status`. On (re)connect/join, **send a full state snapshot** then deltas. Redis adapter for multiple API instances. Backpressure: coalesce high-frequency updates (max 1 live event/shed/s).
- Dashboard tile update ≤5 s end-to-end; stale tiles greyed with last-updated time.
- Notification provider adapters behind one interface (`push`, `sms`, `whatsapp`, `voice`, `email`). WhatsApp requires pre-approved templates (Hindi + English); SMS in India requires DLT-registered templates/sender (Arpit manual task, Section 17). Provider sandbox/test mode in dev/CI; no real sends from tests.

---

## 11. UI protocol

**Source of truth: `docs/UI-GUIDE.md`** (tokens sampled from the reference, layout, component inventory, motion system, step-by-step build, QA). Read it before any UI task. **Primary reference:** `docs/references/ref-01-ui-style.png`: warm off-white page, deep-aubergine shell with an inset white main panel, peach/orange accent, mono eyebrow chips, hatched "no data" areas, highlight band + now-line timeline, skeleton-loading insight panel.

**How to use references:** take the *visual language* and build an *original* product UI. Do **not** reuse the reference's brand ("Quorum"), logo, workspace name, copy or people. Arpit wants **premium animations** (sliding text reveals, smooth transitions, shared-element and list animations); they are specified in UI-GUIDE §5 and must be implemented, within its performance and reduced-motion guardrails. If Arpit later supplies an MP4, it overrides UI-GUIDE §5.

**You may build UI now** for any gate, following UI-GUIDE Steps 0-8. For anything the reference/guide does not show (KPI tiles, charts, alerts, forms, wizard, mobile), design **in the same visual language** and **list those screens/states for Arpit's approval** after each gate. If a gate needs a new reference (e.g. a Hindi-first mobile layout), ask (Section 18).

| Gate | Screens (PRD §12 numbers) | Unlocks after |
|---|---|---|
| UI-A | 1 Login, 24 Onboarding wizard, language picker | P1 / P2 |
| UI-C1 | 7 Daily log, 8 Weight sample | P3 |
| UI-C2 | 6 Batch overview, 5 Feed & FCR, 17 Weather | P4 / P6 |
| UI-B | 2 Farm home, 3 Shed live, 4 Climate charts | P5 |
| UI-D | 9 Alerts, 10 Alert detail, 11 Control panel, 21 Settings, 12 Profiles | P6 |
| UI-E | 14 Reports, 18 Billing, 19 Users & roles, 20 Support, 13 Devices, 22 Installer | P7 |
| UI-F | 15 Integrator ranking, 16 Farm comparison, 23 Admin console | P7 |
| UI-M | all mobile screens | P9 |

Tokens, motion presets and components live in `packages/ui` (never hardcode colours, durations, spacing or strings in screens). A dev-only `/_design` route shows the system and must not ship to production.

**PRD UX constraints that still apply on top of any reference** (if a reference conflicts, flag it to Arpit; do not silently deviate):
- Body text ≥16 px on mobile and farmer screens; touch targets ≥48 dp; usable one-handed and in bright sunlight (high-contrast mode).
- Status never by colour alone (icon + text). Every critical number shows target/range. No naked numbers.
- Explicit empty/loading/offline/stale/error states on every screen.
- Hindi default for farmer roles, English for integrator/admin; one-tap language switch; Indian number/date formats; Devanagari font bundled; tabular numerals. **Never split Devanagari text per character for animation.**
- Large steppers for mortality/egg entry; entry in ≤10 s (US-05). Wizard: farm→shed→batch <5 min (US-32 says 2 min for a new batch).
- Low-end Android (2 GB RAM) performance: route code-splitting, virtualized lists, light images, "lite motion" mode; app size <40 MB (mobile).
- Animations never delay or hide safety-critical information (alerts appear immediately).

---

## 12. Testing & verification

### 12.1 Static
typecheck strict · lint · no unused exports/deps · secret scan · `audit` clean (or documented exceptions).

### 12.2 Layers
Unit (shared logic, ≥70 % overall, 100 % formulas/rules) · integration with real Mongo/Redis via Testcontainers (no DB mocks) · authz/IDOR matrix · contract tests (OpenAPI) · E2E Playwright · load (k6) · failure-mode.

### 12.3 Failure modes (each must be tested)
Mongo down/slow · Redis down · broker down · provider timeout/5xx · duplicate request · concurrent edit (409) · partial batch failure · worker crash mid-job · clock skew · malformed payload flood. Expected: graceful degradation, no crash, no corruption.

### 12.4 Security tests
Rate limit trips · OTP abuse · refresh-token reuse → family revoked · CSP/headers present · injection payloads rejected · cross-tenant access denied · socket room authorization · share-link expiry/revoke · audit chain verifies and detects tampering · PII absent from logs.

### 12.5 UI verification (use your browser tool, in a real browser)
1. Real flow, real data (e.g. login → create farm/shed/batch → log mortality → KPIs update).
2. **Dynamic:** change data → UI reflects without reload; nothing hardcoded.
3. **Real-time:** simulator publishes a reading → tile updates ≤5 s; stale/offline marking; reconnect resync.
4. **Responsive:** 360, 768, 1280, 1920 px; no overflow; touch targets; long Hindi strings.
5. **States:** loading/empty/error/offline/stale on each screen.
6. **a11y:** keyboard, labels, contrast, non-colour status.
7. **i18n:** Hindi switch shows no English-only strings; Indian number formats.
8. Compare structure and tokens against `ref-01-ui-style.png` per UI-GUIDE Step 8 (1600×1200 side-by-side); list any deviation.
9. **Motion:** record the key animations; check timing vs UI-GUIDE §5; `prefers-reduced-motion` and lite-motion behave; 4× CPU-throttle stays smooth; CLS = 0; no long tasks during animation.
10. Save QA screenshots/recordings in `docs/qa/ui/<gate>/`; Arpit approves each gate; invented screens/states listed.

### 12.6 PRD test-case mapping (TC-xx)
- **Software now:** TC-06 (P4), TC-24 (P4b), TC-07 (P3 API), TC-08 (P1), TC-09/17/18/19/29/30 (P7), TC-11/25 (P6), TC-12 (each UI gate), TC-15/16 (P6, simulated), TC-20/27 (P5/P8), TC-21 (P2), TC-01 (P6, alert path with simulator).
- **Alert/API path now, hardware path later:** TC-03, TC-04, TC-10, TC-22, TC-23.
- **IoT/mobile later:** TC-02, TC-05, TC-14, TC-26, TC-28 (IoT); TC-13 (mobile).

---

## 13. NFR targets, observability, DevOps

| Area | Target | Verified in |
|---|---|---|
| Live tile update | ≤5 s end-to-end | P5 e2e |
| API read p95 | <300 ms in-region | P8 load |
| Alert latency (breach→notification) | <60 s | P6 |
| Ingestion | ≥5,000 msg/s burst, no loss | P8 load |
| Scale design target | 10k farms / 40k sheds / 250k devices | P8 review |
| Availability (cloud API+alerts) | 99.5 % MVP | monitoring |
| Backup/DR | daily backup, RPO 24 h, RTO 4 h, restore drill | P8 |
| Data completeness | ≥98 % | metric |
| Coverage | ≥70 % core services | CI |
| Mobile | <40 MB install, <3 s core screens on 2 GB Android | P9 |
| Web UI performance | CLS = 0, INP <200 ms, 60 fps animations, LCP <2.5 s on mid-range device; lite-motion on low-end | each UI gate + P8 |

**Observability:** dashboards for ingestion lag, alert latency, heartbeat/offline count, queue depth, API latency/errors, SMS spend. Alerts on auth-failure spikes and 5xx.
**DevOps:** Dockerized services (non-root), Nginx/TLS, environments dev → staging → prod, GitHub Actions (lint, types, tests, scan, build, deploy staging on merge, prod on tag with rollback), DB migrations tool (versioned, reversible where possible), feature flags, runbooks in `docs/runbooks/` (device offline, broker down, alert storm, payment failure, restore) each with a Hindi farmer-comms template.

---

## 14. Functional requirement coverage (FR-1…FR-64)

`SW` = built in software phase · `SIM` = software side built, real data/actuation needs IoT · `IOT` = deferred to MASTER-IOT.md (only software contract now) · `DEFER` = not in this MASTER (revisit with Arpit)

| FR | Phase | Status | FR | Phase | Status |
|---|---|---|---|---|---|
| 1 Climate monitoring | P5 | SIM | 33 Roles/permissions | P1 | SW |
| 2 Age-wise profiles | P2 | SW | 34 OTP + Hindi UI | P1 | SW |
| 3-5 Fan/fogger/heater control | P5 (shared logic) | IOT | 35 Device provisioning | P5 | SIM |
| 6 Curtain control | — | IOT | 36 Device health/OTA | P5 (health) | SIM / OTA IOT |
| 7 Light programme | P2/P5 (schedule+evaluator) | SIM | 37 Sensor fault detection | P5 | SIM |
| 8 Heat-risk scoring | P4 | SW (config D9) | 38 Data quality flags | P5 | SW |
| 9 Feeding schedules | P3 | SW (dispense IOT) | 39 Audit trail | P1 | SW |
| 10 Weighed dispensing | P5 (ingest) | IOT | 40 Billing | P7 | SW |
| 11 Silo & days-left | P3 | SW (sensor IOT) | 41 Support tickets | P7 | SW |
| 12 Wastage detection | P4 | SIM | 42 Benchmarking opt-in | — | DEFER |
| 13 Live FCR | P4 | SW | 43-44 AI risk/FCR forecast | — | DEFER (needs ≥30 batches; keep clean data) |
| 14 Intake deviation | P4/P6 | SW | 45 Camera | — | DEFER |
| 15 Water monitoring | P3/P6 | SW (meter IOT) | 46 Feed supplier integ. | — | DEFER (stock ledger prepares) |
| 16 Mortality logging | P3 | SW | 47 Lender reports | — | DEFER (reports prepare) |
| 17 Egg production | P4b | SW | 48 Partner API | P7 | SW |
| 18 Weight sampling | P3 | SW | 49 More languages | — | DEFER (i18n-ready) |
| 19 Batch management | P2 | SW | 50 Voice IVR | P6 | SW (provider) |
| 20 Multi shed/farm | P2 | SW | 51 Energy monitoring | — | IOT |
| 21 Alert engine | P6 | SW | 52 Litter advisory | — | DEFER |
| 22 Alert channels | P6 | SW | 53 Egg grading | P4b | SW |
| 23 Ack & escalation | P6 | SW | 54 Feed type tracking | P3 | SW (**Must**) |
| 24 Manual override | P6 (API+audit) | SIM | 55 Chick quality log | P3 | SW |
| 25 Offline edge | — | IOT | 56 Visit notes | P7 | SW |
| 26 Offline mobile entry | P3 API / P9 | SW | 57 Checklists | P7 | SW |
| 27 Farmer dashboard | P5+ | SW | 58 Threshold customisation | P6 | SW |
| 28 Integrator dashboard | P7 | SW | 59 Quiet hours | P6 | SW |
| 29 Reports | P7 | SW | 60 Historical comparison | P4/P7 | SW |
| 30 Cost & margin | P3/P4 | SW | 61 Public status page | — | DEFER |
| 31 Medicine/vaccine | P3 | SW | 62 Data export | P7 | SW |
| 32 Weather integration | P6 | SW (curtain rules IOT) | 63 Account deletion | P7 | SW |
| 64 Installer mode | P5 API / UI-E | SIM | | | |

Track FR status in `PROGRESS.md` using these ids.

---

## 15. Phases (vertical slices; each ends with tested, demo-able software)

### P0 — Setup & clarity
0.1 Monorepo, tooling, strict TS, lint, hooks (secret scan) · 0.2 dev infra compose (Mongo RS, Redis, EMQX) · 0.3 env validation, logging, error model, request-id · 0.4 CI pipeline · 0.5 docs scaffold, PROGRESS generated from Sections 14-15 · 0.6 finalize stack + verify current versions → DECISIONS · 0.7 send Arpit the D-list batch (Section 4, incl. D20-D23); the UI-A reference already exists (`ref-01-ui-style.png`).
**Exit:** `pnpm dev` starts everything; CI green on empty skeleton; docs exist.

### P1 — Identity, tenancy, audit (+ UI-A login)
1.1 Tenant-scoped repository layer · 1.2 users, OTP service (provider interface; dev-only console provider guarded by env) · 1.3 sessions + refresh rotation/reuse detection · 1.4 memberships + policy engine + authz matrix tests · 1.5 audit log (per-farm chain, insert-only role, verifier) · 1.6 rate limits + SMS-pumping guards · 1.7 MFA for staff roles · 1.8 Next.js BFF auth plumbing · 1.8a **UI foundation** per UI-GUIDE Steps 0-4 (sampled tokens, self-hosted fonts, primitives, motion kit, AppShell, dev-only `/_design` route) · 1.9 **UI-A login** (UI-GUIDE Step 7, after D20-D23 are answered or defaults logged).
**Exit:** TC-08; security tests 12.4 for auth; token-reuse test; audit chain verifies; UI foundation QA (UI-GUIDE Step 8) approved by Arpit.

### P2 — Farms, sheds, batches, profiles (+ UI-A onboarding)
2.1 farms/sheds CRUD + invites/membership flows · 2.2 profiles (versioned curves, guardrails, `verified` flag, D6 handling) · 2.3 batch lifecycle state machine + wizard API + sale lots · 2.4 `profileTargetsFor` age-advance (TC-21) · 2.5 light schedule model + evaluator · 2.6 **UI-A onboarding wizard**.
**Exit:** wizard creates real farm→shed→batch with profile applied; authz + audit + `explain` verified.

### P3 — Logs, feed, offline-safe sync (+ UI-C1)
3.1 `logEntries` ledger + derived `dailyLogs` · 3.2 weight samples (individual weights optional) · 3.3 feed types, manual feed, meal schedule + rescale on bird-count change, stock ledger + days-left · 3.4 manual water, medicine/vaccine schedule (+withdrawal notes), chick quality, expenses · 3.5 sync endpoints (idempotent, per-entry results, bootstrap/delta) · 3.6 photo upload pipeline · 3.7 **UI-C1** (daily log, weight sample).
**Exit:** TC-07 (API); retry/duplicate/offline-replay tests; two-worker same-day conflict test.

### P4 — Analytics (+ UI-C2); P4b Layers
4.1 shared formulas (§8.1) with fixtures (TC-06) · 4.2 KPI service with formula/input breakdown, recompute on late data + audit note · 4.3 advisories (min-data rules), feed/water ratio, intake deviation · 4.4 heat-risk (config D9) · 4.5 batch compare/historical · 4.6 **UI-C2**. **P4b:** layer lifecycle (D5), hen-day, feed-per-egg, egg grading (TC-24).
**Exit:** fixtures match hand calculations to 2 decimals; every KPI shows formula + measured/estimated label.

### P5 — Telemetry, devices, realtime (+ UI-B)
5.1 device registry + claim/provision + installer survey API · 5.2 MQTT ingestion (§8.2) with anti-replay · 5.3 time-series + rollups worker · 5.4 live-state cache + Socket.io gateway (auth, rooms, snapshot) · 5.5 sensor-fault/stale/offline detection · 5.6 charts API (rollups + LTTB) · 5.7 feedEvents/siloLevels ingest · 5.8 **simulator** with modes (normal, heat spike, stuck sensor, gap/offline, duplicates/replay, late data, clock skew) · 5.9 **UI-B**.
**Exit:** simulator→UI ≤5 s; TC-20 (burst), TC-27; dedupe/late-data tests; socket authz tests.

### P6 — Alerts, notifications, weather (+ UI-D)
6.1 alert engine + lifecycle + escalation · 6.2 outbox + channel adapters (push/SMS/WhatsApp/voice) + fallback · 6.3 Hindi/English templates · 6.4 thresholds per shed (guardrails) · 6.5 quiet hours/digests · 6.6 weather advisory (evening heat warning) · 6.7 override API (expiry, audit, "no gateway connected" state) · 6.8 vaccine reminders + mortality spike + feed anomalies · 6.9 **UI-D**.
**Exit:** TC-01/11/15/16/25 (simulated); alert latency <60 s with provider sandbox; escalation survives worker restart.

### P7 — Reports, integrator/vet, billing, platform (+ UI-E, UI-F)
7.1 reports (Playwright PDF + CSV), share links · 7.2 organizations, contracts, consent, ranking/exceptions, profile push · 7.3 vet shares · 7.4 subscriptions, invoices (GST-ready), webhooks, grace logic (never disables safety) · 7.5 support tickets with diagnostics · 7.6 checklists, visit notes · 7.7 data export + account deletion (crypto-shredding) · 7.8 partner API + webhooks · 7.9 admin APIs · 7.10 **UI-E, UI-F**.
**Exit:** TC-09/17/18/19/29/30.

### P8 — Hardening & web release gate
Security self-audit table · load + chaos tests · backup/restore drill · observability dashboards · dependency/unused-code sweep · deployment docs + runbooks · decide D11 (PWA) with Arpit.

### P9 — Native app (after web is DONE)
Expo app reusing `packages/shared`; secure token storage; offline queue + sync; push; biometric/PIN step-up; low-end Android tests; **UI-M references first**.

---

## 16. IoT-ready contract (prepare now, activate later)

- MQTT topics exactly as PRD App. D; payload schemas versioned (`schemaVersion`) in `packages/shared`.
- Command APIs (`cmd/actuator`, `cmd/feed`) exist with expiry + audit; with no gateway they return a clear "no device connected" state (never pretend success).
- Control logic (staging, hysteresis, feed rescale, sensor-disagreement rule) = pure functions in `packages/shared`, reusable by the future edge agent.
- **Simulator rules:** dev-only; refuses to run when `NODE_ENV=production` or the DB isn't local/dev; tags data `source:"simulator"`; creates farms/devices through the real API flows; CI check proves production bundles never import `tools/`.
- **Deferred to `MASTER-IOT.md`:** ESP32 firmware, gateway agent + SQLite buffer, relay/feeder/load-cell control, OTA waves, energy monitoring, calibration tooling. **Safety non-negotiables to carry over:** manual override works with gateway removed; fail-safe thermostat independent of software; fans default ON if all temp sensors fail; licensed-electrician mains work.

---

## 17. External services & manual work (Arpit provides; document in `docs/EXTERNAL_SERVICES.md`)

Ask early with: what, why, by when. Use sandbox/test credentials in dev/CI. Production keys are set by Arpit directly in the secret manager (never chat/git/logs).

| Service | Why | Suggested | Arpit provides | Needed by |
|---|---|---|---|---|
| MongoDB hosting | DB, time-series, backups | Atlas (Mumbai) | connection string, network rules, backup policy | P0 |
| Redis | queues, limits, live-state | Upstash / ElastiCache Mumbai | URL/password | P0 |
| Cloud hosting | API/worker/web | AWS Mumbai (or Azure India) | account/deploy access | P0/P8 |
| Domain + TLS | HTTPS | client domain | DNS access | P1 |
| OTP/SMS | login + SMS alerts | MSG91 (or Twilio) | API key, **DLT registration + approved templates + sender ID** | P1 |
| WhatsApp | primary alert channel | Meta Cloud API / Gupshup | business verification, approved Hindi+English templates | P6 |
| Push | app alerts | Firebase Cloud Messaging | Firebase project, service account | P6/P9 |
| Voice/IVR | critical escalation (FR-50) | Exotel / Twilio Voice | account, caller ID | P6 |
| Payments (UPI) | subscriptions | Razorpay (check UPI AutoPay limits/rules) | merchant KYC, keys, webhook secret | P7 |
| Weather | heat-risk | OpenWeather / Tomorrow.io | API key | P6 |
| Email | invites/reports | AWS SES | verified domain | P7 |
| Object storage | photos, reports, audit anchors | S3-compatible (object lock for anchors) | bucket + IAM | P3 |
| Secrets/KMS | keys, field encryption | AWS Secrets Manager + KMS / Doppler | access setup | P1 |
| Monitoring | errors/metrics | Sentry + Grafana/Prometheus | DSN / hosting | P0/P8 |
| MQTT broker | device messaging | EMQX Cloud / self-host | account (prod) | P5/IoT |
| Mobile release | native app | Expo EAS, Google Play, Apple Developer | accounts/signing keys | P9 |
| Legal text | privacy/ToS (D14) | client legal | Hindi+English docs | P7 |
| Pen-test | final assurance | third party | vendor decision | P8 |

---

## 18. How to ask Arpit (Hinglish, when confused)

Stop that task, mark BLOCKED, log in `OPEN_QUESTIONS.md`, ask in this format, then continue an independent task:

```
❓ QUESTION [P<phase>.<task>]
Context: <1-2 lines>
Confusion: <exact unclear point>
Options: A) ... (pros/cons)  B) ... (pros/cons)
Meri recommendation: <A/B + reason>
Agar reply nahi aaya to: <default I will use / task stays BLOCKED>
```

**Always ask (never guess):** UI references, branding/domain, external keys, pricing/limits, legal text, final Hindi wording, agronomy data (curves, thresholds, cause tags, formulas), client compliance needs, retention policy, anything destructive/irreversible.

---

## 19. Definition of Done (whole software phase)

- [ ] P0-P9 DONE with evidence in PROGRESS.md; FR matrix (Section 14) all `SW`/`SIM` items done
- [ ] Section 7 self-audit complete; no open High/Critical security issue; external pen-test recommended to Arpit
- [ ] Section 12 checks pass: unit, integration, authz, security, failure-mode, E2E (dynamic, real-time, responsive, states, a11y, i18n)
- [ ] No dummy/hardcoded business data (grep + manual audit); simulator absent from production builds
- [ ] No dead code, unused files, unused dependencies, leftover TODOs
- [ ] NFR targets (Section 13) measured and recorded
- [ ] UI matches `UI-GUIDE.md` (tokens, structure, motion, states); reduced-motion + lite-motion verified; QA artifacts saved; Arpit approved every UI gate
- [ ] Docs complete: README, setup, env vars, deployment, runbooks, OpenAPI, SECURITY.md, EXTERNAL_SERVICES.md, DECISIONS.md
- [ ] Final report to Arpit: what was built, how verified, known limitations, DEFER list, IoT hand-off notes

**Start now:** place PRD at `docs/PRD.md`, this file at `docs/MASTER.md`, `UI-GUIDE.md` at `docs/UI-GUIDE.md` and the reference image at `docs/references/ref-01-ui-style.png` → do **P0** → send Arpit the D-list (including D20-D23) in one message → keep working on independent tasks while waiting.
