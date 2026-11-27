ParWatch

A lightweight, framework-free USD subscription tracker that converts recurring costs into Egyptian Pounds (EGP) using live exchange rates, giving you a clear monthly total and upcoming renewal alerts.

Built as part of a "build without a framework" series using vanilla HTML, CSS, and ES Modules.

The Problem

Paying for USD-denominated subscriptions (Netflix, ChatGPT, Spotify, Claude, etc.) while earning in EGP creates two daily friction points:

The actual monthly cost fluctuates with the exchange rate.

Renewal dates are scattered across different services, leading to unexpected charges.

ParWatch consolidates all subscriptions into a single ledger-style view with live EGP conversions and automatic next-renewal calculations.

Features (v1)

Subscription Management: Add and delete subscriptions with name, USD price, billing cycle (monthly or yearly), and renewal date.

Live USD → EGP Conversion: Fetches mid-market exchange rates on load via fawazahmed0/exchange-api (no API key required) with automatic fallback across two CDNs (jsDelivr → Cloudflare Pages) and localStorage caching.

True Monthly Total: Aggregates all active subscriptions into a single monthly EGP figure (yearly plans are normalized by dividing by 12).

Search & Sort: Filter subscriptions by name and sort by renewal date or price.

Smart Renewal Tracking: Automatically rolls past renewal dates forward by their billing cycle to display the next upcoming renewal date and highlights renewals due soon in an alert banner.

Resilient Local Persistence: Saves data in localStorage with automatic backup recovery if stored JSON ever becomes corrupted.

Architecture & Key Decisions

No Stored EGP Values: Only the base priceUsd is persisted. EGP equivalents are calculated dynamically at render time so figures always reflect the latest exchange rate.

Offline-First Graceful Degradation:

Tries primary CDN (cdn.jsdelivr.net).

Falls back to mirror CDN (latest.currency-api.pages.dev).

Falls back to the last cached rate in localStorage and displays a stale-rate notice with the cached date.

If no rate has ever been cached, USD prices remain visible while EGP fields safely render —.

Ledger Aesthetic: Designed to feel like a physical bank statement or receipt rather than a generic SaaS dashboard—using a warm parchment surface (#F2EAD9) over a deep forest background (#1F2A1F), hairline dashed dividers, and IBM Plex Mono with tabular-nums for aligned financial figures.

Project Structure

ParWatch/
├── index.html              # Semantic markup & native <dialog> modal
├── css/
│   └── style.css           # Design tokens, ledger layout, responsive rules
├── js/
│   ├── main.js             # DOM rendering, event handling, UI state
│   ├── subscriptions.js    # Data model, validation, date roll-forward, totals
│   ├── currency.js         # Dual-CDN exchange rate fetcher & stale cache
│   └── storage.js          # localStorage wrapper with corruption backup
└── docs/
    └── idea.md             # Product specs, design tokens, and v1 scope


Running Locally

Because ParWatch uses native ES Modules (type="module"), serve it over a local HTTP server rather than opening index.html directly via file://:

# Using Python
python3 -m http.server 8000

# Or using Node (serve)
npx serve .


Then open http://localhost:8000 in your browser.

Roadmap (v2)

Bilingual toggle (English / Arabic) with full RTL layout support

Multi-currency support beyond USD

Editing existing subscriptions in-place

Historical exchange rate snapshots

Disclaimer

Exchange rates displayed are approximate mid-market rates and may differ from your bank's card transaction rate or foreign exchange fees.