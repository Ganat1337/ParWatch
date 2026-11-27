// js/storage.js
// Saves and loads the subscriptions array from localStorage.
// localStorage only stores strings, so we convert with JSON.

const STORAGE_KEY = "parwatch-subscriptions";
const BACKUP_KEY = "parwatch-subscriptions-backup";

/**
 * Returns the saved subscriptions array.
 * Always returns an array, so the rest of the code can loop over it
 * without checking for null.
 */
export function loadSubscriptions() {
  const raw = localStorage.getItem(STORAGE_KEY);

  // First visit: nothing saved yet
  if (raw === null) {
    return [];
  }

  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      throw new Error("Saved data is not an array");
    }
    return parsed;
  } catch (error) {
    // Data is corrupted. Keep a copy of it before the next save
    // overwrites it, then start from an empty list.
    console.error("ParWatch: could not read saved data.", error);
    localStorage.setItem(BACKUP_KEY, raw);
    return [];
  }
}

/**
 * Saves the whole subscriptions array (replaces what was there).
 */
export function saveSubscriptions(subscriptions) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(subscriptions));
}