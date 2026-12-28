# UI-GUIDE.md — Premium UI & Motion Build Guide (Smart Poultry)

**Version 1.0 · 25 Dec 2026 · companion to `MASTER.md` (Section 11)**
Authoritative for **every visual, layout and motion decision**. If this guide and MASTER.md disagree on UI, this guide wins. If something is not covered here, **ask Arpit** (MASTER Section 18); do not invent.

**Primary reference image:** `docs/references/ref-01-ui-style.png` (1600×1200). Arpit chose it as the visual direction. Open it before every UI task.
**Colours below were sampled from the image pixels** (not guessed). Re-verify with the script in Step 0.

---

## 0. Rules for using the reference (IMPORTANT)

1. **Take the visual language, not the product.** Build an *original* UI in this direction. Do **not** copy the reference's brand name ("Quorum"), logo, workspace name ("Fieldnote"), copy ("Find a time", "Every calendar, on one line."), people names or any text. The product is a scheduling tool; ours is poultry climate/feed. This is a client's production product, so we avoid cloning someone else's design.
2. **Premium = restraint.** One accent family (peach/orange), one dark (aubergine), warm neutrals, generous whitespace, large confident type, tiny mono labels, soft depth. No extra gradients, glassmorphism, neon, stock illustrations or emoji-as-icons.
3. **The image is static; motion is specified in Section 5** (Arpit asked for premium animation: sliding text, smooth transitions). If Arpit later provides an MP4, it overrides Section 5.
4. **Screens that the reference does not show** (KPI tiles, charts, alerts, forms, tables, wizards, mobile) must be designed *in the same visual language* using the components in Section 4. After building each gate, **list the invented screens/states for Arpit's approval.**
5. **PRD constraints always apply on top** (MASTER Section 11): Hindi-first for farmers, body ≥16 px mobile, touch ≥48 dp, status never by colour alone, no naked numbers, explicit empty/loading/offline/stale/error states.

---

## 1. Reference anatomy (what to learn from the image)

| Zone | What it shows | Learn this |
|---|---|---|
| Top nav | Logo left, 5 links centered, "Sign in" text + dark primary pill button with arrow right | Calm, airy header on warm off-white; one strong CTA |
| Hero | Mono eyebrow chip (peach), giant tight headline, muted paragraph on the right | Big type hierarchy; asymmetric layout |
| Product frame | Deep aubergine rounded frame containing a **dark sidebar + inset white main panel** | The signature **"dark shell, white inset panel"** look; soft large shadow |
| Sidebar | Workspace switcher, nav with line icons, selected item = lighter aubergine pill, small mono section label ("UPCOMING · THU"), compact upcoming list, user chip at bottom | Dense but calm navigation |
| Main header | Breadcrumb (muted) + bold page title left; control pills right (date stepper, duration select, timezone select) | Page header pattern |
| Timeline grid | Person rows with avatar+name+location, hour columns, pale-lilac event blocks, **hatched = unavailable**, **peach highlight band** with check chip and a dark "now" line with dot, aggregate bar row, legend | Data-dense yet readable grid; highlight band is the hero |
| Insight panel | Right card, mono chip ("EARLIEST MATCH"), skeleton-loading lines | Loading skeleton + advisory panel pattern |
| Below | "Suggested times" section heading | Secondary content stacked under the grid |

### Mapping to our product (use this to translate)

| Reference element | Our equivalent |
|---|---|
| Workspace switcher ("Fieldnote") | **Farm switcher** (farm name + initial chip) |
| Sidebar nav (Home, Meetings, Calendar…) | Farm home, Sheds, Batches, Feed & FCR, Alerts, Reports, Devices, Settings (role-based) |
| "Upcoming · Thu" list | **Upcoming tasks** (vaccine due, weight sample due, feed delivery) |
| Page header + control pills (date, duration, timezone) | Breadcrumb + title + pills (date range, shed, batch, language) |
| Attendee rows (avatar, name, city) | **Shed rows** (initial chip, shed name, batch day-age) |
| Hour columns | Time axis (24 h / 7 d / batch) |
| Pale-lilac "Busy" blocks | Events: feed meal, fan stage, medicine, weight sample |
| Hatched "Outside working hours" | **No data / device offline / stale** (never interpolated) |
| Peach highlight band + check chip | **Active or selected window** (e.g. heat event) + chip "Auto-action: fans stage 2 ON" |
| Dark "now" line with dot | Current time / live cursor |
| "Everyone" aggregate bar row (bar height = people free) | **"All sheds" row** (bar height = % of sheds within target band) |
| "Earliest match" panel with skeleton | **Advisory / Insight panel** (today's advice; skeleton while computing) |
| Legend (Busy, Outside hours, Everyone free, Private) | Legend (Event, No data, In range, Alert) |
| "Suggested times" | "Suggested actions" / upcoming checklist |

---

## 2. Design tokens (sampled from the image)

Create `packages/ui/tokens` (CSS variables + TS object). **No hardcoded colours in screens.**

### 2.1 Colour (sampled)

| Token | Hex | Where |
|---|---|---|
| `--bg-page` | `#F5F3F1` | page background (warm off-white) |
| `--bg-nav` | `#F7F5F4` | top bar |
| `--surface` | `#FFFFFF` | main panel, cards |
| `--shell` (sidebar / frame) | `#3C2046` | dark aubergine shell |
| `--shell-selected` | `#543859` | selected nav pill |
| `--primary` | `#3B2046` | primary button (same family as shell) |
| `--ink` (headings, now-line) | `#241026` | headings, strongest text |
| `--text` | `#484349` | body text |
| `--text-muted` | derive ≈ `#6E6872` (verify ≥4.5:1 on `--bg-page`) | secondary text |
| `--on-shell` | `#FFF2FC` | text on dark shell |
| `--accent-peach` (chip, highlight) | `#FFDBBA` / `#FFDEBF` | eyebrow chip, highlight band, selection |
| `--accent-orange` | `#FBAC73` | bars, active data accent (**fill only, never text on white**) |
| `--tint-lilac` | `#F1E9EF` | event blocks, subtle fills |
| `--hatch-base` | `#F3F1ED` | hatched/no-data background |
| `--neutral-bar` | `#CFC8CC` | inactive bars |
| `--border` | `#EAEAEA` | card & control borders |
| `--shadow-frame` | soft, long, low-opacity aubergine-tinted | product frame (sampled shadow fades `#C9C2C6`→`#E4E2E0` below the frame) |

### 2.2 Semantic status colours — **PROPOSED, needs Arpit's approval (D23)**
The reference has no status colours. Propose within the same warm palette, always **icon + text** (never colour alone):

| Status | Text | Background | Icon |
|---|---|---|---|
| OK / in range | `#2F7A5A` | `#E4F2EA` | check-circle |
| Warning | `#B45309` | `#FEF0D6` | alert-triangle |
| Critical | `#B42318` | `#FDE7E4` | octagon-alert |
| Stale / no data | `#6E6872` | hatched `--hatch-base` | clock-off / wifi-off |
| Info | `#5B3A6B` | `--tint-lilac` | info |

Check all text/background pairs for **WCAG AA** (≥4.5:1 body, ≥3:1 large/UI). Fix tokens if any fail. Peach/orange are **fills**, not text colours.

### 2.3 Shape, depth, spacing (measured on the 1600 px canvas; scale responsively)
- **Radii:** product frame ≈ 28 px · main panel ≈ 20 px · cards ≈ 12-16 px · controls/pills ≈ 8-10 px · chips ≈ 4-6 px (squarish mono chips) · avatars full circle.
- **Layout (desktop reference):** sidebar ≈ 216 px; main panel inset ≈ 8 px inside the dark frame; control pills height ≈ 40 px; timeline row height ≈ 76 px; label column ≈ 195 px; right insight panel ≈ 280 px; header row ≈ 40 px.
- **Spacing scale:** 4-8-12-16-24-32-48-64. Page gutter 96 px on wide screens.
- **Borders:** 1 px `--border`. **Depth:** one soft shadow style for the frame; cards are flat with a border (no heavy shadows).
- **Hatched pattern (no data):** `repeating-linear-gradient(45deg, var(--hatch-base) 0 6px, <slightly darker/lighter stripe> 6px 7px)`. Keep contrast subtle; it is **never the only indicator** (legend + icon + tooltip text "Device offline since 14:05").

### 2.4 Typography
Reference look: tight, confident grotesque headline; clean UI sans; tiny **uppercase monospace** labels with wide tracking.
- **Headline:** weight 600-700, tracking ≈ −0.03 em, line-height ≈ 1.0-1.05, `clamp()` sizing (≈ 56-72 px desktop hero, 28-34 px page titles).
- **Eyebrow / mono label:** 11-12 px, uppercase, tracking ≈ +0.12 em, on `--accent-peach` chip with dark-brown text.
- **UI text:** 14 px desktop; **16 px minimum on mobile and for farmer screens**.
- **Numerals:** tabular (`font-variant-numeric: tabular-nums`) for all readings.
- **Font choice (self-host only, no CDN; confirm with Arpit, D20):** headline/UI e.g. *Inter Tight* or *Instrument Sans* + *Inter*; mono e.g. *JetBrains Mono* or *Geist Mono*; **Hindi: Noto Sans Devanagari** (400-700). All are open-licence. Devanagari needs ~1.1-1.2× the line-height and slightly larger size than Latin at the same visual weight; test every screen in both scripts.
- Icons: one line-icon set, ~1.5 px stroke, rounded caps (e.g. *Lucide*), never mixed with other sets.

---

## 3. Responsive & app-shell behaviour

| Breakpoint | Shell |
|---|---|
| ≥1280 | Dark sidebar expanded (≈216 px) + inset white main panel (rounded) + optional right insight panel |
| 768-1279 | Sidebar collapses to an **icon rail**; insight panel moves under the main grid |
| <768 | Sidebar → **bottom tab bar** (4-5 key items) + "More" sheet; main panel goes full-bleed (no inset, no big radius); control pills collapse into one **filter sheet**; timeline gets a **sticky label column** and horizontal scroll; insight panel becomes a bottom sheet/card stack |

Farmer screens (Hindi, mobile-first): larger type (≥16 px), larger steppers (≥48 dp), fewer simultaneous elements, status chips with icon + Hindi text. Integrator/admin screens: denser tables allowed.

---

## 4. Component inventory (build in this order; each needs states + a11y)

Each component: default / hover / focus-visible / active / disabled / loading; keyboard operable; ARIA labelled; works in Hindi and English; has `prefers-reduced-motion` behaviour.

1. **Tokens & theme** (Section 2) · 2. **Icon wrapper** · 3. **Button** (primary dark pill with trailing arrow, ghost text, danger) · 4. **EyebrowChip** (peach mono) · 5. **Pill select / date stepper / segmented control** · 6. **Card/Panel** · 7. **Avatar/InitialChip** · 8. **Badge/StatusChip** (icon + text) · 9. **Skeleton** (shimmer) · 10. **Tooltip/Popover** (formula explainer for KPIs) · 11. **Modal / Bottom sheet** (confirm override, etc.) · 12. **Toast** · 13. **Form inputs, Stepper (big +/−), OTP input** · 14. **Table** (sortable, cursor-paginated, virtualized) · 15. **AppShell** (Sidebar, Topbar, FarmSwitcher, UserChip, UpcomingList, BottomTabBar) · 16. **TimelineGrid** (rows × time, event blocks, hatched no-data, highlight band, now-line, aggregate row, legend) · 17. **KPI tile** (value + unit + target range + trend + "how calculated") · 18. **Chart theme** (ECharts/Victory tokens: aubergine line, peach/orange fills, `#EAE6E3` gridlines, profile band as soft peach, gaps = breaks) · 19. **InsightPanel** (chip + content + skeleton) · 20. **State kit** (Empty, Loading, Error, Offline, Stale; illustrative style = line icons only, no stock art).

KPI tiles, charts, alerts, forms, wizard are **not in the reference**: design them in this language, then list them for Arpit's approval.

---

## 5. Motion system (premium, purposeful, fast)

**Principles:** motion explains change and adds polish; it never delays the user; subtle > flashy; one consistent personality (smooth, confident, slightly springy).

### 5.1 Tokens (`packages/ui/motion`, shared by web; mobile mirrors them)
- Durations: `instant 90ms` · `fast 150ms` · `base 240ms` · `slow 420ms` · `hero 700-900ms`.
- Easing: `standard cubic-bezier(0.22, 1, 0.36, 1)` (ease-out, premium feel) · `in-out cubic-bezier(0.65, 0, 0.35, 1)` · spring for layout/drag: stiffness ≈ 260-320, damping ≈ 26-32.
- Stagger: 40-80 ms between siblings, max total stagger ≈ 600 ms.
- Rule: animate **`transform` and `opacity` only** (compositor-friendly). Never animate width/height/top/left or trigger layout in loops.

### 5.2 Signature animations (implement these)
1. **Sliding text reveal (headlines & hero copy):** each **line** sits in an `overflow:hidden` mask and slides up (`translateY(100%)→0`, with a slight opacity ramp), stagger ≈ 80 ms, ≈ 700 ms, `standard` ease. **Split by line/word only, never by character in Hindi/Devanagari** (conjuncts break). Re-run on route change for hero/login/onboarding titles only, not on every page title.
2. **Eyebrow chip + subtitle:** fade + 8 px rise, 120 ms after the headline starts.
3. **App-shell entrance (first load):** sidebar slides in from −24 px + fade (≈ 500 ms), main panel fades + scales 0.985→1 (≈ 600 ms), content blocks stagger in. Plays **once per session**, never again on navigation.
4. **Sidebar selection pill:** one shared highlight that **slides between nav items** (shared-layout animation), 240 ms spring.
5. **Primary button:** hover lifts 1 px with a soft shadow; trailing arrow nudges +4 px; press scales 0.98.
6. **Route/page transitions:** content cross-fade + 8 px upward settle, 180-240 ms; never block interaction; keep scroll position rules sane.
7. **Skeleton shimmer** for loading (as in the reference insight panel): 1.4 s linear gradient sweep; becomes static under reduced motion.
8. **Timeline/charts:** rows stagger in; bars **grow from the baseline** (stagger 20-30 ms); highlight band slides in then settles; now-line dot has a faint pulse; hatched areas fade in. Chart redraws animate ≤ 400 ms.
9. **Live data updates:** do **not** animate every tick (sensors update every 30-60 s). On value change: brief background tint flash (≈ 600 ms) on the tile and a small number tween (≤ 300 ms, tabular numerals). A calm "live" dot may pulse slowly. First-mount **count-up** for KPIs only.
10. **Lists that reorder** (alerts, integrator ranking): layout animation so rows glide to new positions (spring), new items slide down + fade, removed items collapse.
11. **Alerts:** critical banner slides down with a short emphasis; **no shaking, no flashing**; sound/vibration only in native app and only per settings.
12. **Modals/sheets/toasts:** modal fades + scales 0.96→1 with backdrop; bottom sheet slides up with spring + drag-to-dismiss; toast slides in/out 240 ms.
13. **Onboarding wizard:** step content slides horizontally with direction awareness (forward = from right), progress indicator fills smoothly.
14. **Scroll reveals** (reports, long pages): fade-up once via IntersectionObserver; never re-trigger.

### 5.3 Guardrails
- **`prefers-reduced-motion`:** replace movement with ≤120 ms opacity fades; no parallax, no count-up, no shimmer sweep, no pulsing.
- **Low-end mode:** if device is low-end (e.g. `navigator.deviceMemory`/`hardwareConcurrency` low, or `prefers-reduced-data`), disable stagger-heavy and layout animations automatically ("lite motion"). The farmer on a 2 GB Android must still get a smooth app.
- Budgets: ≤ ~20 simultaneously animating elements; 60 fps target; CLS = 0; INP < 200 ms; no animation > 1 s except hero reveal and looping live indicator; animations are **interruptible**.
- Libraries: CSS transitions/keyframes for simple effects; the **Motion** library (React; verify current package/import path) for layout/shared-element/stagger. No GSAP/Lottie/Three unless justified in DECISIONS.md (bundle size, licence). Mobile: Reanimated with the same tokens.
- Animations must never hide or delay safety-critical information (alerts appear immediately; animation is enhancement only).

---

## 6. Step-by-step build guide (follow in order; each step has "done when")

### Step 0 — Prepare reference & tokens
- Put the image at `docs/references/ref-01-ui-style.png`.
- Write a tiny script (`tools/ui-ref/sample.py` or node) that samples pixels and prints hex for the points in Section 2.1; compare to the table; record any difference in DECISIONS.md.
- **Done when:** tokens table confirmed; D20-D23 asked (Section 9).

### Step 1 — Foundation (`packages/ui`)
- CSS variables + TS tokens, theme (light only for now), spacing/radius/shadow, typography scale, self-hosted fonts (Latin + Devanagari + mono), icon set, hatched-pattern utility, focus ring.
- **Done when:** a dev-only `/_design` route (excluded from production) shows swatches, type scale (Latin + Hindi), icons.

### Step 2 — Primitives (Section 4 items 3-14)
- Build with accessibility first (keyboard, ARIA, focus-visible). Unit + browser tests per component, including Hindi text and long strings.
- **Done when:** every primitive shows all states on `/_design`; axe-style a11y checks pass; contrast verified.

### Step 3 — Motion kit
- `packages/ui/motion`: tokens, presets (reveal-lines, fade-rise, stagger, shared-pill, shimmer, list-reorder), `useReducedMotion` + `useLiteMotion` hooks, a single `MotionConfig` gate.
- **Done when:** each preset demoed on `/_design`; reduced-motion and lite-motion verified; a 4× CPU-throttle test stays smooth.

### Step 4 — AppShell
- Sidebar (farm switcher, role-based nav, upcoming list, user chip), Topbar (breadcrumb/title/control pills/language switch), inset white main panel, collapse rules (Section 3), bottom tab bar for mobile widths, route transitions, shell entrance animation.
- **Done when:** shell matches the reference's structure at 1600×1200 (side-by-side screenshot), collapses correctly at 1280/768/360, keyboard navigation works.

### Step 5 — Data components
- TimelineGrid (+ aggregate row, legend, highlight band, now-line, hatched no-data), KPI tile with formula popover, chart theme, InsightPanel with skeleton.
- Feed them with the **real API** (or empty states). **No fake data**; the sensor simulator may supply live dev data via the real pipeline.
- **Done when:** components render real data, empty and stale states correctly; hover/focus/tooltips work; performance verified with realistic row counts (virtualize).

### Step 6 — State kit
- Empty, Loading (skeleton), Error (with retry), Offline banner (queue count), Stale (greyed + last-updated), Permission-denied.
- **Done when:** every screen can reuse them; Hindi + English copy via i18n keys.

### Step 7 — Screens per gate (MASTER Section 11 gates)
| Gate | Build with |
|---|---|
| **UI-A** Login + Onboarding | Hero-style split layout: headline with sliding-line reveal + eyebrow chip on one side, auth card on the other (OTP input, language switch). Wizard: stepper + directional slide + progress fill. Tagline/copy from Arpit (ask; until then neutral functional copy) |
| **UI-C1** Daily log, Weight sample | Big stepper cards (+/−, ≥48 dp), peach selection states, offline-queue badge, optimistic save feedback |
| **UI-B** Farm home, Shed live, Climate charts | Shed rows in TimelineGrid style; "All sheds" aggregate row; highlight band for active events; live tiles with change-flash; insight panel for advisories |
| **UI-C2** Batch overview, Feed & FCR, Weather | KPI tiles with formula popovers, FCR-vs-standard chart with soft peach band, meal schedule as event blocks, heat-risk strip |
| **UI-D** Alerts, Alert detail, Control panel, Settings, Profiles | Alert rows with status chips, lifecycle stepper (triggered → notified → acknowledged → resolved), confirm sheets for overrides (safety timers), threshold forms with guardrail messages |
| **UI-E / UI-F** Reports, Billing, Users, Support, Devices, Installer, Integrator ranking, Comparison, Admin | Tables with layout-animated re-sorting, overlay charts, dense admin patterns |
| **UI-M** Mobile app | Bottom tabs, larger type, Reanimated with the same motion tokens, Hindi-first |

After each gate: run Step 8, then show Arpit and **list invented screens/states for approval**.

### Step 8 — Visual & motion QA (every gate)
1. **Structural comparison:** Playwright screenshot of the shell at **1600×1200** next to the reference; compare layout measurements (sidebar width, panel inset, radii, row height, spacing, type scale, colours). Content differs, so judge structure and tokens, not pixel diff.
2. **Viewports:** 360, 768, 1280, 1600, 1920 (light mode). No overflow, no clipped Devanagari, touch targets ≥48 dp on mobile.
3. **Motion:** record a 10-15 s screen capture of the key animations per gate; verify timing against Section 5; verify `prefers-reduced-motion` and lite mode; profile with 4× CPU throttle (no long tasks during animation, no layout shift).
4. **States:** loading, empty, error, offline, stale on every screen.
5. **a11y/i18n:** keyboard-only pass, focus order, contrast, Hindi/English full pass, Indian number formats.
6. Save screenshots/recordings under `docs/qa/ui/<gate>/` and note deviations in PROGRESS.md.
- **Done when:** Arpit approves the gate.

---

## 7. Don'ts (quick list)
- Don't reuse the reference's name, logo, copy, people or workspace names.
- Don't introduce a second accent colour family, gradients, glass blur, neon, drop-shadow-heavy cards or stock illustrations.
- Don't use colour alone for status. Don't put orange/peach text on white.
- Don't split Hindi text by character for animation.
- Don't animate layout properties or every sensor tick; don't exceed motion budgets.
- Don't hardcode colours, spacing, durations or strings in screens.
- Don't ship `/_design` or any dev route/simulator in production builds.
- Don't design un-referenced screens silently: list them for approval.

## 8. Definition of Done for UI work
- [ ] Uses only tokens and shared components; no hardcoded colours/strings/durations
- [ ] Matches reference structure (Step 8.1) and responsive rules (Section 3)
- [ ] Motion follows Section 5; reduced-motion and lite-motion verified; budgets met
- [ ] All states present; Hindi + English complete; a11y checks pass
- [ ] Real data only (or proper empty states); no dummy content
- [ ] QA artifacts saved; invented screens listed; Arpit approval recorded

## 9. Questions to ask Arpit before UI-A (use MASTER Section 18 format)
- **D20** Font family choices (Latin headline/UI, mono, Devanagari) and licensing comfort.
- **D21** Product brand name + logo + tagline (the reference's "Quorum" must not be used).
- **D22** Light theme only for MVP? (reference is light shell; dark mode later?)
- **D23** Approval of the proposed semantic status colours (Section 2.2).
- Any **MP4** of the intended animations (would override Section 5).
