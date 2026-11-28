# ParWatch

A minimalist USD-to-EGP subscription tracker that converts recurring bills at live mid-market exchange rates and highlights upcoming renewals.

**[Live Demo →](https://ganat1337.github.io/ParWatch/)**

![ParWatch Preview](assets/preview.png)

## Features

- **Live USD → EGP Conversion:** Fetches current mid-market rates via `fawazahmed0/exchange-api` with fallback mirrors and offline `localStorage` caching.
- **Monthly Total & Yearly Projection:** Normalizes yearly plans (`/ 12`) into a single monthly EGP figure.
- **What-If Rate:** Preview totals at a hypothetical exchange rate. Nothing is saved.
- **Add, Edit, Delete & Categories:** Optional tags with filter chips. Untagged items show as `Uncategorized`.
- **Renewal Alerts:** Highlights renewals within 7 days and advances past dates to the next billing cycle.
- **Spending History:** One USD total per month (last 12). The current month follows your edits; past months stay fixed.
- **JSON Backup:** Export, and import with validation and a confirmation step.
- **Installable PWA:** Works offline after the first visit, using the last saved rate.
- **Local-First Storage:** Persists data in `localStorage` with automatic backup recovery if stored JSON is corrupted.
- **Accessible Motion:** Respects `prefers-reduced-motion`.

## Run Locally

ES modules and the service worker need a server (not `file://`):

```bash
python -m http.server 8000
```

The app has no runtime dependencies and no build step.

## Icons & Social Image

PNGs are generated from the SVG files in `build/svg/` and committed to the repo. Rebuild them only after editing an SVG (`sharp` is a dev-only dependency):

```bash
npm install
npm run icons
```

## Service Worker

When you add, remove or rename an app file, update `SHELL` in `sw.js` and bump `CACHE_NAME`. After a deploy, returning visitors see edits on their second load.

## Structure

```text
ParWatch/
├── index.html
├── manifest.webmanifest
├── sw.js
├── package.json
├── css/style.css
├── js/
│   ├── main.js
│   ├── subscriptions.js   (core)
│   ├── currency.js        (core)
│   ├── storage.js         (core)
│   ├── tags.js
│   ├── backup.js
│   ├── history.js
│   ├── chart.js
│   ├── motion.js
│   └── pwa.js
├── build/
│   ├── generate-icons.js
│   └── svg/
├── assets/
│   ├── icons/
│   ├── favicon.svg
│   ├── favicon-32.png
│   ├── og-image.png
│   └── preview.png
└── docs/idea.md
```
