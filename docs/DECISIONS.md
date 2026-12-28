# DECISIONS.md — Architecture & Implementation Decisions

| ID | Decision | Rationale | Date |
|---|---|---|---|
| D1 | **Fastify + TypeScript (Node 24 LTS)** | High throughput, native JSON schema/zod typing, clean modular monolith plugin architecture, shares pure domain logic with Next.js via `@poultry/shared`. | 2026-12-25 |
| D2 | **Devanagari script for Hindi UI & alerts** | Matches `MASTER.md` E12 & `UI-GUIDE.md` §2.4; self-hosted Noto Sans Devanagari loaded via CSS/fontsource (never character-split for animation). | 2026-12-25 |
| D3 | **Memberships-based RBAC model** | One user can be owner on farm A, worker on farm B, vet on many (`MASTER.md` E6). Roles: `owner`, `manager`, `worker` (`operator` / `view_only`), `vet`, `integrator_staff`, `installer`, `admin`. | 2026-12-25 |
| D4 | **Sale lots (`saleLots[]`) collection** | Supports partial broiler thinning/lifting (`MASTER.md` E8). | 2026-12-25 |
| D5 | **Broiler-first + Layer support ready** | Schema supports both `broiler` and `layer` flocks; egg logging & hen-day % formulas included in `@poultry/shared`. | 2026-12-25 |
| D6 | **Breed profiles are user/vet-configured with `verified` flag** | No unverified agronomy data silently pushed as authoritative; farmers/vets create and version profiles; draft curves carry `verified: false` banner (`MASTER.md` D6). | 2026-12-25 |
| D18 | **Single DB with strict tenant repository scoping** | Every tenant-owned query derives `farmId` from live membership, never trusting client `farmId`. | 2026-12-25 |
| D20 | **Typography (self-hosted open fonts)** | `Instrument Sans` / `Inter` for Latin UI/display, `JetBrains Mono` for eyebrow chips & tabular labels, `Noto Sans Devanagari` for Hindi (via Next.js local/Google font bundling configured cleanly). | 2026-12-25 |
| D21 | **Original Product Name: FlockLine** | Original poultry climate & FCR brand name (does NOT copy reference "Quorum"). Can be changed anytime via single brand token/i18n key. | 2026-12-25 |
| D22 | **Light theme shell (Warm off-white + Deep Aubergine)** | Follows `ref-01-ui-style.png` and `UI-GUIDE.md` §2.1 faithfully. | 2026-12-25 |
| D23 | **Semantic status palette** | Uses warm-harmonized semantic tones from `UI-GUIDE.md` §2.2, always paired with **icon + text** (never colour alone). | 2026-12-25 |
| UI-IMG | **Editorial bespoke poultry imagery** | User explicitly requested premium fitting images; 3 custom images generated matching `#F5F3F1` / `#3C2046` / `#FFDBBA` palette placed in `apps/web/public/images/`. | 2026-12-25 |
| STACK-WEB | **Next.js App Router + Tailwind CSS v4** | Requested explicitly by user; separate pages per route, BFF-compatible cookie auth + API client, responsive across 360–1920px. | 2026-12-25 |
