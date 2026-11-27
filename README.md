# ParWatch

A minimalist USD-to-EGP subscription tracker that converts recurring bills at live mid-market exchange rates and highlights upcoming renewals.

**[Live Demo →](https://ganat1337.github.io/ParWatch/)**

![ParWatch Preview](assets/preview.png)

## Features

- **Live USD → EGP Conversion:** Fetches current mid-market rates via `fawazahmed0/exchange-api` with fallback mirrors and offline `localStorage` caching.
- **True Monthly Total:** Normalizes yearly plans (`/ 12`) into a single monthly EGP figure.
- **Renewal Alerts:** Highlights subscriptions renewing soon and automatically advances past renewal dates to the next billing cycle.
- **Search & Sort:** Filter subscriptions by name and sort by renewal date or price.
- **Local-First Storage:** Persists data in `localStorage` with automatic backup recovery if stored JSON is corrupted.

## Structure

```text
ParWatch/
├── index.html
├── css/
│   └── style.css
├── js/
│   ├── main.js
│   ├── subscriptions.js
│   ├── currency.js
│   └── storage.js
├── assets/
│   └── preview.png
└── docs/
    └── idea.md
```