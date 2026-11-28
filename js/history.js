// js/history.js
// One monthly USD total per calendar month (max 12).

const HISTORY_KEY = "parwatch-spending-history";
const MAX_MONTHS = 12;

function isSnapshot(item) {
  return (
    typeof item?.month === "string" &&
    /^\d{4}-(0[1-9]|1[0-2])$/.test(item.month) &&
    Number.isFinite(item.totalUsd) &&
    item.totalUsd >= 0
  );
}

export function loadHistory() {
  try {
    const parsed = JSON.parse(localStorage.getItem(HISTORY_KEY));
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(isSnapshot)
      .sort((a, b) => a.month.localeCompare(b.month))
      .slice(-MAX_MONTHS);
  } catch (error) {
    console.error("ParWatch: could not read spending history.", error);
    return [];
  }
}

/** "YYYY-MM" in the user's local time. */
export function toMonthKey(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
}

/**
 * Keeps this month's snapshot equal to the current total. Called on page
 * load and after every change. Past months are never touched.
 * An empty ledger doesn't start a new month.
 */
export function recordMonthlySnapshot(totalUsd, count, now = new Date()) {
  const history = loadHistory();
  const month = toMonthKey(now);
  const last = history.at(-1);

  // The device clock went backwards: leave the history alone.
  if (last && last.month > month) return history;

  const isCurrent = last?.month === month;
  if (count === 0 && !isCurrent) return history;

  const rounded = Math.round(totalUsd * 100) / 100;
  if (isCurrent && last.totalUsd === rounded) return history;

  const past = isCurrent ? history.slice(0, -1) : history;
  const next = [...past, { month, totalUsd: rounded }].slice(-MAX_MONTHS);
  localStorage.setItem(HISTORY_KEY, JSON.stringify(next));
  return next;
}
