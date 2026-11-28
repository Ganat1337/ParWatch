# ParWatch — Visual Upgrade, Interactive Ledger & PWA Plan

Transform ParWatch from a standalone subscription widget into a rich, editorial dark-ledger web application featuring a smart onboarding hero, glassmorphic navigation, self-drawing SVG spending history, and offline-ready PWA support—while leaving all core business logic (`subscriptions.js`, `storage.js`, `currency.js`) completely untouched.

## User Review & Critical Decisions

> [!IMPORTANT]
> All Phase 1 user preferences have been confirmed and locked into this plan:

- **Smart Hero Visibility (zero-flash)**: On page load, if `localStorage` has **no saved subscriptions**, the full Hero and 3-step onboarding render expanded at the top. If **saved subscriptions already exist**, the Hero starts visually collapsed so returning users land directly on the dashboard. To avoid a one-frame "flash" of the Hero before it collapses, a tiny synchronous inline `<script>` in `<head>` reads `localStorage.getItem("parwatch-subscriptions")` **before** the browser paints `<body>` and adds a `has-subscriptions` class to `<html>`. CSS hides `#hero` immediately via `html.has-subscriptions #hero:not(.is-expanded)`, so returning users never see the Hero render-then-disappear. Clicking the **ParWatch** brand wordmark in the sticky header (a real `<a href="#hero">`, keyboard-focusable, with `aria-expanded` state — not a clickable `<div>`) expands `#hero` and smoothly scrolls to top; **About** jumps directly to the summary blurb.
- **Footer Credit**: Keep **`Built by Ganat1337`** alongside the GitHub repository link and last-updated note.
- **JSON Backup Import Flow**: Importing a `.json` backup validates every entry first and opens a **ledger-styled confirmation dialog** showing current vs. imported subscription counts before replacing the saved list.
- **PWA icon & social asset generation**: App icons (192×192, 512×512, maskable 512×512 with 22% safe-zone padding, 180×180 for iOS) and the 1200×630 OG share image are rendered at build time from crisp SVG masters using `sharp` as a **build-time dev dependency** (never shipped to the browser, so this does not conflict with the "vanilla JS, no runtime dependencies" rule for the app itself). A matching vector SVG favicon is used for browser tabs, with the generated PNGs as fallbacks.
- **Accessibility — contrast verified**: All palette pairings below meet WCAG AA (checked before implementation, not after):
  - `#F2EAD9` / `#F7F3EA` text on `#0E1512` background: ~15.5:1–16.7:1 (passes AA & AAA).
  - `#0E1512` / `#0B0F0D` button text on `#C9A227` accent background: ~7.65:1–7.86:1 (passes AA & AAA).
  - `#3E5A3F` on `#F7F3EA`: ~6.5:1 (passes AA).
  - Small alert text on `#F7F3EA` uses `#9C4432` (a darker terracotta, ~5.6:1) instead of the lighter `#C1604A`, which is reserved for larger text/accents. `#C9A227` is never used for small text on `#F7F3EA` (insufficient contrast at small sizes).

---

## 1. Overview & Core Concept

- **What It Does**: Converts recurring USD subscriptions into Egyptian Pounds (EGP) using live mid-market exchange rates, highlights upcoming 7-day renewals, projects annual spend, simulates custom exchange rates, categorizes plans with tags, logs monthly USD snapshots into a self-drawing trend chart, and installs as an offline-capable PWA.
- **Target Persona**: Individuals earning in EGP who pay for recurring USD software, streaming, and AI services and want a calm, zero-login, local-first ledger.
- **Key Value**: Instant clarity on real monthly and yearly EGP exposure—without clutter, accounts, or bank connections—paired with responsive micro-interactions and offline resilience.

---

## 2. User Experience & Visual Design

### Key User Flows
1. **First-Time Visitor**: Lands on the dark-ledger Hero with drifting ambient gradients, character-by-character typewriter headline, floating currency SVG circles, and `"Start tracking"` / `"See how it works"` actions → explores the 3 glass step cards (`Add → Convert → Track`) → sees the illustrated empty-state receipt → clicks `"+ Add your first subscription"` → dialog auto-focuses the first field and validates cleanly.
2. **Returning Visitor**: Opens directly onto the live `#dashboard` with zero hero flash (see pre-paint check above) → sees the sticky glass header with live `"Monthly total ≈ X EGP"` pill and exchange rate → filters by category chip or search → edits/deletes rows inline → scrolls down to watch the monthly spending SVG chart trace itself along its path.
3. **Backup & Rate Simulation**: Types a hypothetical USD→EGP rate into the What-if simulator to preview monthly/yearly totals live without touching saved data, or imports a `.json` backup through the confirmation modal.

### Visual Identity & Theme
- **Aesthetic Direction**: Refined dark-forest ledger & warm ivory receipt aesthetic—elevating contrast with subtle glassmorphic navigation and onboarding surfaces while preserving flat, shadow-free ledger blocks and dashed row separators.
- **Color Palette Tokens**:
  - Canvas Background (`--color-bg`): `#0E1512` (rich green-black with 2–3% subtle grain texture overlay)
  - Paper Ledger Surface (`--color-surface`): `#F7F3EA` (warm ivory)
  - Primary Gold Accent (`--color-accent`): `#C9A227`
  - Primary Ink (`--color-ink`): `#0B0F0D`
  - Secondary Forest (`--color-forest`): `#3E5A3F`
  - Muted Sage (`--color-sage`): `#9FB89F`
  - Alert Terracotta (`--color-alert`): `#C1604A` (small/low-contrast text uses `#9C4432` instead — see contrast notes above)
- **Typography & Hierarchy**:
  - UI & Headings: `Inter`
  - All Money Figures, Axis Labels & Rates: `IBM Plex Mono` with `font-variant-numeric: tabular-nums`
  - Banking-style totals: currency symbol/unit (`$`, `EGP`) scaled slightly smaller and muted relative to the numeric amount.
- **Component Styling & Spatial Rhythm**:
  - Consistent `4px / 8px` spacing scale across summary, controls, and ledger table.
  - Sticky top header (`backdrop-filter: blur`) with glass pill links (`#how`, `#dashboard`, `#about`) and a live `"Monthly total ≈ X EGP"` glass indicator next to the exchange rate skeleton/value.
  - 3-column glassmorphic `"How it works"` cards (`Add`, `Convert`, `Track`) with step indices and crisp inline SVGs.

### Interactive Feedback & Motion
- **First-Paint & Scroll Reveals**: Gentle whole-page fade-in on initial paint, plus `IntersectionObserver` scroll-reveal fade-up on sections as they enter the viewport.
- **Hero Motion**: Character-by-character typewriter headline with blinking caret, two slow-drifting blurred gradient blobs (gold + forest, 10–20s CSS keyframes), staggered floating coin/currency SVG circles, and subtle pointer-based parallax glow on desktop.
- **Self-Drawing Chart**: Measures real `<polyline>` path length via `element.getTotalLength()`, sets `stroke-dasharray` and `stroke-dashoffset` to that exact length, and transitions `stroke-dashoffset` to `0` over ~1.7s (`cubic-bezier(0.65, 0, 0.35, 1)`) on `requestAnimationFrame` whenever the chart enters the viewport.
- **Table Micro-Interactions**: Brief slide/fade-in when adding a row; smooth opacity fade + height collapse transition before DOM removal on delete; skeleton shimmer while fetching the rate; styled dashed no-data placeholder when rate is unavailable.
- **Reduced Motion (`prefers-reduced-motion: reduce`)**: Disables blob drift, cursor parallax, staggered SVG float, typewriter delay (shows full headline immediately), and chart draw animation (renders line fully drawn immediately).

---

## 3. Key Product Decisions & Trade-Offs

- **Preserving Core Modules Untouched**
  - *Chosen Approach*: Keep `subscriptions.js`, `storage.js`, and `currency.js` immutable; place new domain logic (tags, JSON export/import validation, monthly spending snapshots & SVG renderer, PWA registration) in separate additive ES modules.
  - *Why*: Protects hand-written validation, cycle advancement, and API fallback logic from accidental regression and makes every new capability easy to audit.
- **SVG Path Measurement vs. Hardcoded Dasharray**
  - *Chosen Approach*: Dynamically compute `polyline.getTotalLength()` in JS after each render and animate `stroke-dashoffset` via `requestAnimationFrame` triggered by `IntersectionObserver`.
  - *Why*: Guarantees constant visual tracing speed regardless of whether the user has 2 months or 12 months of history, and keeps the Y-axis scale 100% data-driven (`Math.max * 1.15` headroom).
- **Static Grain Overlay & OG Preview Assets**
  - *Chosen Approach*: Use an inline SVG data-URI noise filter at 2–3% opacity over the `#0E1512` backdrop, plus a `sharp`-generated 1200×630 OG social preview image (`/assets/og-image.png`, wired into `og:image` / `twitter:card` meta tags) and matching PNG/SVG favicon set, all produced at build time from SVG masters.
  - *Why*: Eliminates flat color banding on dark screens with zero extra runtime network requests, ensures shared links render a complete social card, and avoids hand-rolling a PNG encoder — `sharp` is a well-tested, widely-used build-time tool, so the generated assets don't carry the risk of a custom-written image encoder.

---

## 4. Technical Architecture & Data Strategy

### Architecture & Component Diagram
```text
┌─────────────────────────────────────────────────────────────────────────┐
│ Sticky Glass Header (Logo <a href="#hero"> -> Expand/Scroll | Nav Pills │
│ | Live Pill)                                                            │
└────────────────────────────────────┬────────────────────────────────────┘
                                     ▼
┌─────────────────────────────────────────────────────────────────────────┐
│ Smart Hero (#hero) — Pre-paint localStorage check decides expanded/     │
│ collapsed BEFORE first paint (no flash)                                 │
│  [Typewriter Headline + CTAs]          [Floating SVG + Cursor Parallax] │
└────────────────────────────────────┬────────────────────────────────────┘
                                     ▼
┌─────────────────────────────────────────────────────────────────────────┐
│ How It Works (#how) — 3 Glass Step Cards (01 Add · 02 Convert · 03 Track)│
└────────────────────────────────────┬────────────────────────────────────┘
                                     ▼
┌─────────────────────────────────────────────────────────────────────────┐
│ Dashboard (#dashboard)                                                  │
│  ┌──────────────────────────────┐  ┌─────────────────────────────────┐  │
│  │ Summary + Yearly Projection  │  │ Controls + Backup IO + Tag Chips│  │
│  │ + What-If Rate Simulator     │  │ -> Import Confirmation Dialog   │  │
│  └──────────────┬───────────────┘  └────────────────┬────────────────┘  │
│                 ▼                                   ▼                   │
│  ┌──────────────────────────────┐  ┌─────────────────────────────────┐  │
│  │ Ledger Table / Empty State   │  │ Self-Drawing SVG History Chart  │  │
│  │ (Add/Edit Dialog, Row Anim)  │  │ (getTotalLength + Observer)     │  │
│  └──────────────────────────────┘  └─────────────────────────────────┘  │
└────────────────────────────────────┬────────────────────────────────────┘
                                     ▼
┌─────────────────────────────────────────────────────────────────────────┐
│ Untouched Core Modules          │ Additive Modules & PWA Shell          │
│ • subscriptions / storage       │ • Tags · Export/Import · History SVG  │
│ • currency (live + stale cache) │ • Motion/Observers · sw.js · manifest │
│                                  │ • build/generate-icons.js (sharp,    │
│                                  │   dev-only — icons, favicon, OG)     │
└─────────────────────────────────────────────────────────────────────────┘
```

### Data Model & State
- **Primary Ledger (`parwatch-subscriptions` in `localStorage`)**: Managed via existing `loadSubscriptions()` / `saveSubscriptions()`. Items optionally carry `tag?: string`; missing tags default to `"Uncategorized"` at render/filter time for full backward compatibility.
- **Exchange Rate (`parwatch-usd-egp-rate` in `localStorage`)**: Managed exclusively by `currency.js`. UI overlays an ephemeral `simulatedRate` in memory when the What-if input is populated.
- **Spending Snapshots (`parwatch-spending-history` in `localStorage`)**: Separate array of `{ month: "YYYY-MM", totalUsd: number }` capped at the latest 12 months, recording a new entry on page load whenever the current calendar month differs from the last stored snapshot.

### Interactive Component & State Mapping
- **Smart Hero & Brand Link**: The **ParWatch** wordmark in the header is a real `<a href="#hero">` (keyboard-focusable, `aria-expanded` reflects Hero state) — not a `<div onclick>`. Activating it (click, Enter, or Space) expands `#hero` and smoothly scrolls to top; clicking `"Start tracking"` scrolls to `#dashboard`. The expanded/collapsed decision itself is made pre-paint (see zero-flash note above), so this link only handles the *manual* re-expand case for returning users.
- **Add / Edit Dialog**: Single `<dialog>` tracks `editingId`; opens with first field focused, validates via core `validateSubscription()`, saves back via `saveSubscriptions()`, and triggers row enter animation on new additions.
- **Row Delete Transition**: Clicking the trash icon adds `.is-deleting`, awaits the CSS fade + height collapse transition (`transitionend` with safety timeout), removes the record, saves, and refreshes totals, filter chips, and header live pill.
- **Import Confirmation Modal**: Selecting a valid `.json` file parses and validates every entry first, then opens `#import-confirm-dialog` summarizing the replacement before committing to `localStorage`.
- **PWA Offline Shell**: Service worker precaches HTML/CSS/JS/icons for instant offline loading while bypassing external exchange-rate API requests so `currency.js` resolves offline states via its built-in stale-rate fallback.
- **Build-time asset generation**: `build/generate-icons.js` (uses `sharp`, a dev-only dependency never shipped to the browser) renders all PWA icon sizes, the maskable icon, the favicon PNG fallbacks, and the 1200×630 OG image from the project's SVG masters.

---

## 5. Verification Checklist (run manually after implementation)

- [ ] Clear `localStorage` entirely and load the page as a first-time visitor — the Hero should render expanded with no flash.
- [ ] Add a subscription, reload — the Hero should start collapsed immediately (no flicker), landing on `#dashboard`.
- [ ] Manually add an old-format subscription object with no `tag` field to `localStorage` — it should display and filter as `"Uncategorized"` without errors.
- [ ] Enable `prefers-reduced-motion` in OS settings — confirm the blob drift, cursor parallax, typewriter delay, and chart draw-in animation are all disabled/skipped.
- [ ] Export a backup, change some data, then import that backup — confirm the confirmation dialog shows correct current-vs-imported counts before replacing.
- [ ] Tab through the header with the keyboard only — confirm the ParWatch wordmark link and nav pills are all reachable and show visible focus states.
- [ ] Check generated icons/OG image render correctly at their target sizes and match the palette.
