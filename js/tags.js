// js/tags.js
// Category tags. A tag is optional: old subscriptions don't have one,
// so we add the default when we READ it and never rewrite saved data.

export const DEFAULT_TAG = "Uncategorized";
export const ALL_TAGS = null; // "no filter" (null can't clash with a user's tag)
export const MAX_TAG_LENGTH = 24;

/** Turns what the user typed into a clean tag, or "" if empty. */
export function cleanTag(value) {
  if (typeof value !== "string") return "";
  return value.trim().slice(0, MAX_TAG_LENGTH).trim();
}

/** The tag to show and filter by. */
export function getTag(subscription) {
  return cleanTag(subscription.tag) || DEFAULT_TAG;
}

/** Unique tags in the list, A→Z, with "Uncategorized" last. */
export function listTags(subscriptions) {
  const tags = [...new Set(subscriptions.map(getTag))];
  return tags.sort((a, b) => {
    if (a === DEFAULT_TAG) return 1;
    if (b === DEFAULT_TAG) return -1;
    return a.localeCompare(b);
  });
}

/** Returns a copy of the subscription with the tag set (or removed). */
export function withTag(subscription, value) {
  const { tag: _old, ...rest } = subscription;
  const tag = cleanTag(value);
  return tag && tag !== DEFAULT_TAG ? { ...rest, tag } : rest;
}
