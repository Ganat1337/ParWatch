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