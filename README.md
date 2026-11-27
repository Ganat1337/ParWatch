ParWatch

A lightweight, framework-free USD subscription tracker that converts recurring costs into Egyptian Pounds (EGP) using live mid-market exchange rates. Built with vanilla HTML, CSS, and ES Modules.

Live Demo →

Why ParWatch?

Paying for USD subscriptions (Netflix, ChatGPT, Spotify, Claude) while earning in EGP means your real monthly total fluctuates with the exchange rate, and scattered renewal dates lead to surprise charges. ParWatch puts everything in a single ledger-style view with live EGP totals and upcoming renewal alerts.

Features (v1)

Subscription Management: Add and delete subscriptions with USD price, billing cycle (monthly / yearly), and renewal date.

Live USD → EGP Conversion: Fetches rates via fawazahmed0/exchange-api (no API key) with dual-CDN fallback (jsDelivr → Cloudflare Pages) and localStorage caching.

True Monthly Total: Normalizes yearly plans (/ 12) into one monthly EGP figure.

Search & Sort: Filter by name and sort by renewal date or price.

Smart Renewal Alerts: Rolls past renewal dates forward automatically and flags upcoming renewals in an alert banner.

Local Persistence: Stores data in localStorage with automatic backup recovery if stored JSON is corrupted.

Design & Technical Choices

Dynamic EGP Calculation: Only priceUsd is saved in localStorage; EGP values are calculated at render time so totals always reflect the latest rate.

Ledger Aesthetic: Designed like a physical receipt rather than a SaaS dashboard—warm parchment (#F2EAD9) on deep forest (#1F2A1F), dashed row dividers, and IBM Plex Mono (tabular-nums) for aligned figures.

Project Structure

ParWatch/
├── index.html          # Semantic markup & native <dialog> modal
├── css/style.css       # Design tokens, ledger layout, responsive rules
├── js/
│   ├── main.js         # DOM rendering & UI events
│   ├── subscriptions.js# Validation, date roll-forward, totals
│   ├── currency.js     # Dual-CDN exchange rate fetcher & offline cache
│   └── storage.js      # localStorage wrapper with backup recovery
└── docs/idea.md        # Product specs & v2 roadmap


Disclaimer: Displayed rates are approximate mid-market rates and may differ from your bank's card exchange rate.