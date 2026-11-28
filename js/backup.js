// js/backup.js
// JSON export, and validation of an imported file.
// Nothing here writes to localStorage: main.js saves only after
// the user confirms.

import { validateSubscription } from "./subscriptions.js";
import { withTag } from "./tags.js";

export const MAX_BACKUP_BYTES = 1024 * 1024; // 1 MB is far more than enough

/** The text that goes into the downloaded file. */
export function buildBackup(subscriptions, now = new Date()) {
  return JSON.stringify(
    {
      app: "parwatch",
      version: 1,
      exportedAt: now.toISOString(),
      subscriptions,
    },
    null,
    2,
  );
}

// The core validator accepts anything Date can read, but the date math
// needs exactly "YYYY-MM-DD" and a day that exists (no Feb 31).
function isCalendarDate(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }
  const date = new Date(`${value}T00:00:00Z`);
  return (
    !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value
  );
}

// Returns a list of problems for one entry (empty list = fine).
function findProblems(entry) {
  if (!entry || typeof entry !== "object" || Array.isArray(entry)) {
    return ["Not a subscription object."];
  }

  const problems = Object.values(validateSubscription(entry).errors);

  // A file can hold any type, so check types too (forms always give strings).
  if (typeof entry.name !== "string") problems.push("Name must be text.");
  if (typeof entry.priceUsd !== "number") {
    problems.push("Price must be saved as a number.");
  }
  if (!isCalendarDate(entry.renewalDate)) {
    problems.push("Renewal date must be a real YYYY-MM-DD date.");
  }
  if (entry.tag !== undefined && typeof entry.tag !== "string") {
    problems.push("Tag must be text.");
  }

  return [...new Set(problems)];
}

/**
 * Reads the text of a backup file.
 * Accepts our export format, or a plain array of subscriptions.
 * Returns { ok: true, subscriptions } or { ok: false, error }.
 * One bad entry rejects the whole file, so we never import half a list.
 */
export function parseBackup(text) {
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    return { ok: false, error: "This file isn't valid JSON." };
  }

  const list = Array.isArray(data) ? data : data?.subscriptions;
  if (!Array.isArray(list)) {
    return { ok: false, error: "No subscription list found in this file." };
  }

  const usedIds = new Set();
  const subscriptions = [];

  for (const [index, entry] of list.entries()) {
    const problems = findProblems(entry);
    if (problems.length > 0) {
      return {
        ok: false,
        error: `Entry ${index + 1} is invalid: ${problems.join(" ")} Nothing was imported.`,
      };
    }

    // Delete and Edit find rows by id, so ids must exist and be unique.
    let id = typeof entry.id === "string" ? entry.id : "";
    if (id === "" || usedIds.has(id)) id = crypto.randomUUID();
    usedIds.add(id);

    // Copy only the fields we know about.
    const clean = {
      id,
      name: entry.name.trim(),
      priceUsd: entry.priceUsd,
      cycle: entry.cycle,
      renewalDate: entry.renewalDate,
    };
    subscriptions.push(withTag(clean, entry.tag));
  }

  return { ok: true, subscriptions };
}
