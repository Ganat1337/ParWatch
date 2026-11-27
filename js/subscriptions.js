// js/subscriptions.js
// Data model + validation for a single subscription.
//
// Subscription shape:
// {
//   id:          string  (unique, generated once when created)
//   name:        string  (not empty)
//   priceUsd:    number  (> 0)
//   cycle:       "monthly" | "yearly"
//   renewalDate: string  ("YYYY-MM-DD", from <input type="date">)
// }
//
// NOTE: price in EGP is NOT stored. It changes with the exchange rate,
// so currency.js calculates it every time we display.

const VALID_CYCLES = ["monthly", "yearly"];

/**
 * Checks raw form data. Returns { valid, errors }.
 * errors is an object keyed by field name, so the form can show
 * each message next to the right input.
 */
export function validateSubscription(data) {
  const errors = {};

  // name: required, and spaces-only doesn't count
  const name = String(data.name ?? "").trim();
  if (name === "") {
    errors.name = "Name is required.";
  }

  // price: form inputs give us strings, so convert first
  const price = Number(data.priceUsd);
  if (data.priceUsd === "" || data.priceUsd == null || !Number.isFinite(price)) {
    errors.priceUsd = "Price must be a number.";
  } else if (price <= 0) {
    errors.priceUsd = "Price must be greater than 0.";
  }

  // cycle: must be one of the allowed values
  if (!VALID_CYCLES.includes(data.cycle)) {
    errors.cycle = "Choose monthly or yearly.";
  }

  // renewal date: must exist and be a real date
  if (!data.renewalDate || Number.isNaN(new Date(data.renewalDate).getTime())) {
    errors.renewalDate = "Pick a valid renewal date.";
  }

  return { valid: Object.keys(errors).length === 0, errors };
}

/**
 * Builds a clean subscription object from form data.
 * Call validateSubscription() first; this assumes the data is valid.
 */
export function createSubscription(data) {
  return {
    id: crypto.randomUUID(),
    name: String(data.name).trim(),
    priceUsd: Number(data.priceUsd),
    cycle: data.cycle,
    renewalDate: data.renewalDate,
  };
}

// ---------- Calculations ----------

/**
 * Price per month in USD. Yearly subscriptions are divided by 12.
 */
export function toMonthlyUsd(priceUsd, cycle) {
  return cycle === "yearly" ? priceUsd / 12 : priceUsd;
}

/**
 * Total per month in USD for the whole list.
 * (currency.js converts this one number to EGP.)
 */
export function getMonthlyTotalUsd(subscriptions) {
  return subscriptions.reduce(
    (total, sub) => total + toMonthlyUsd(sub.priceUsd, sub.cycle),
    0,
  );
}

// "2026-10-15" -> local Date. (new Date("2026-10-15") would be read as UTC.)
function parseDate(dateString) {
  const [year, month, day] = dateString.split("-").map(Number);
  return new Date(year, month - 1, day);
}

// Adds months but keeps the day inside the month (Jan 31 + 1 month = Feb 28).
function addMonths(date, months) {
  const result = new Date(date.getFullYear(), date.getMonth() + months, 1);
  const lastDay = new Date(
    result.getFullYear(),
    result.getMonth() + 1,
    0,
  ).getDate();
  result.setDate(Math.min(date.getDate(), lastDay));
  return result;
}

function startOfDay(date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

/**
 * The next renewal date that is today or later.
 * If the saved date already passed, move it forward one cycle at a time.
 */
export function getNextRenewal(subscription, today = new Date()) {
  const start = parseDate(subscription.renewalDate);
  const step = subscription.cycle === "yearly" ? 12 : 1;
  const todayStart = startOfDay(today);

  let months = 0;
  let next = start;
  while (next < todayStart) {
    months += step;
    next = addMonths(start, months);
  }
  return next;
}

/**
 * Whole days from today until a date (0 = today).
 */
export function getDaysUntil(date, today = new Date()) {
  const msPerDay = 24 * 60 * 60 * 1000;
  return Math.round((startOfDay(date) - startOfDay(today)) / msPerDay);
}