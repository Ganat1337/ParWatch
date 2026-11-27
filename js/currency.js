// js/currency.js
// Gets the USD -> EGP exchange rate and converts prices.
//
// Normal path: fetch a fresh rate every time, save it.
// If every URL fails: use the last saved rate (marked as stale).
// If there is no saved rate either: return null.

const PRIMARY_URL =
  "https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/usd.json";
const FALLBACK_URL =
  "https://latest.currency-api.pages.dev/v1/currencies/usd.json";

const RATE_KEY = "parwatch-usd-egp-rate";

/**
 * Fetches the rate from one URL. Throws if anything is wrong.
 * Response shape: { date: "2026-11-26", usd: { egp: 54.68, ... } }
 */
async function fetchRateFrom(url) {
  const response = await fetch(url);

  // fetch() does NOT throw on 404 / 500, so we check it ourselves
  if (!response.ok) {
    throw new Error(`Request failed with status ${response.status}`);
  }

  const data = await response.json();
  const rate = data?.usd?.egp;

  if (typeof rate !== "number" || !(rate > 0)) {
    throw new Error("Unexpected response shape");
  }

  return { rate, date: data.date };
}

function saveRate(result) {
  localStorage.setItem(RATE_KEY, JSON.stringify(result));
}

function loadSavedRate() {
  try {
    const saved = JSON.parse(localStorage.getItem(RATE_KEY));
    if (saved && typeof saved.rate === "number" && saved.rate > 0) {
      return saved;
    }
  } catch (error) {
    console.error("ParWatch: could not read saved rate.", error);
  }
  return null;
}

/**
 * Returns { rate, date, isStale } or null.
 *  - isStale false: fresh rate from the API
 *  - isStale true:  API failed, this is the last saved rate
 *  - null:          API failed and nothing was saved
 */
export async function getUsdToEgpRate() {
  for (const url of [PRIMARY_URL, FALLBACK_URL]) {
    try {
      const result = await fetchRateFrom(url);
      saveRate(result);
      return { ...result, isStale: false };
    } catch (error) {
      console.error(`ParWatch: could not get rate from ${url}`, error);
    }
  }

  const saved = loadSavedRate();
  return saved ? { ...saved, isStale: true } : null;
}

/**
 * Converts a USD amount to EGP.
 */
export function usdToEgp(amountUsd, rate) {
  return amountUsd * rate;
}