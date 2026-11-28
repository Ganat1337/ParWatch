// js/history.js
// One snapshot of the monthly USD total per calendar month (max 12).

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
 * Called once on page load. Adds a snapshot only if this month is newer
 * than the last saved one. An empty ledger records nothing, so a first
 * visit doesn't lock the month at $0.
 */
export function recordMonthlySnapshot(totalUsd, count, now = new Date()) {
  const history = loadHistory();
  const month = toMonthKey(now);
  const last = history.at(-1);

  if (count === 0 || (last && last.month >= month)) return history;

  const rounded = Math.round(totalUsd * 100) / 100;
  const next = [...history, { month, totalUsd: rounded }].slice(-MAX_MONTHS);
  localStorage.setItem(HISTORY_KEY, JSON.stringify(next));
  return next;
}
