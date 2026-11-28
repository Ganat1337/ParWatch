// js/forecast.js
// Expected payments in USD for each of the next 12 months, based on
// renewal dates. A yearly plan counts in full in the month it renews
// (the monthly total at the top still spreads it over 12 months).

import { getNextRenewal } from "./subscriptions.js";

const MONTHS = 12;

/** "YYYY-MM" in the user's local time. */
export function toMonthKey(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
}

/**
 * Returns [{ month: "YYYY-MM", totalUsd }] starting with the current month.
 * The current month only includes payments due today or later.
 */
export function buildForecast(subscriptions, today = new Date()) {
  const year = today.getFullYear();
  const month = today.getMonth();

  const totals = new Map();
  for (let i = 0; i < MONTHS; i += 1) {
    totals.set(toMonthKey(new Date(year, month + i, 1)), 0);
  }
  const end = new Date(year, month + MONTHS, 1); // first day not included

  for (const sub of subscriptions) {
    // Ask the core for the next renewal, then for the one after it, and so on.
    let from = today;
    for (;;) {
      const due = getNextRenewal(sub, from);
      // A broken saved date gives an invalid Date: stop instead of looping.
      if (Number.isNaN(due.getTime()) || due >= end) break;

      const key = toMonthKey(due);
      totals.set(key, totals.get(key) + sub.priceUsd);
      from = new Date(due.getFullYear(), due.getMonth(), due.getDate() + 1);
    }
  }

  return [...totals].map(([key, total]) => ({
    month: key,
    totalUsd: Math.round(total * 100) / 100,
  }));
}
