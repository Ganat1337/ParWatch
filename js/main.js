// js/main.js
// Connects everything: loads data, draws the page, handles clicks.

import { loadSubscriptions, saveSubscriptions } from "./storage.js";
import { getUsdToEgpRate, usdToEgp } from "./currency.js";
import {
  validateSubscription,
  createSubscription,
  toMonthlyUsd,
  getMonthlyTotalUsd,
  getNextRenewal,
  getDaysUntil,
} from "./subscriptions.js";
import { ALL_TAGS, getTag, listTags, withTag } from "./tags.js";
import { buildBackup, parseBackup, MAX_BACKUP_BYTES } from "./backup.js";
import { buildForecast, toMonthKey } from "./forecast.js";
import { createPaymentsChart } from "./chart.js";
import {
  prefersReducedMotion,
  createHeroIntro,
  setupScrollReveal,
  setupParallax,
  setupStickyHeader,
} from "./motion.js";
import { registerServiceWorker, setupInstallButton } from "./pwa.js";

const RENEWAL_SOON_DAYS = 7;
const DELETE_TIMEOUT_MS = 500; // safety net if transitionend never fires
const TAG_SUGGESTIONS = ["AI", "Cloud", "Music", "Software", "Streaming"];

// ---------- State (what the page currently knows) ---------

let subscriptions = []; // the list, kept in memory
let rateInfo = null; // { rate, date, isStale } or null
let rateLoaded = false; // false until the API call finishes (success or not)
let searchText = "";
let sortBy = "renewal";
let activeTag = ALL_TAGS;
let editingId = null; // id being edited, or null when adding
let enteringId = null; // id of a just-added row (gets the enter animation)
let pendingImport = null; // validated list waiting for confirmation
let updateChart = null; // set once the payments chart exists
const deletingIds = new Set(); // rows currently fading out

// ---------- Elements ----------

const byId = (id) => document.getElementById(id);

const totalEl = byId("total-egp");
const yearlyEl = byId("yearly-egp");
const liveTotalEl = byId("live-total");
const rateNoticeEl = byId("rate-notice");
const rateNoticeTextEl = byId("rate-notice-text");
const rateRetryBtn = byId("rate-retry");
const exchangeRateEl = byId("exchange-rate");
const bannerEl = byId("renewal-banner");
const tbody = byId("subscriptions-body");
const tableWrap = document.querySelector(".table-scroll");
const emptyStateEl = byId("empty-state");
const emptyTitleEl = byId("empty-title");
const emptyDescriptionEl = byId("empty-description");
const searchInput = byId("search-input");
const sortSelect = byId("sort-select");
const chipsEl = byId("tag-chips");
const addBtn = byId("add-btn");
const emptyAddBtn = byId("empty-add-btn");
const dialog = byId("add-form-dialog");
const form = byId("add-form");
const formTitle = byId("form-title");
const cancelBtn = byId("cancel-btn");

const nameInput = byId("name-input");
const priceInput = byId("price-input");
const cycleInput = byId("cycle-input");
const dateInput = byId("date-input");
const tagInput = byId("tag-input");
const tagOptions = byId("tag-options");

const simInput = byId("sim-input");
const simMonthlyEl = byId("sim-monthly");
const simYearlyEl = byId("sim-yearly");
const simNoteEl = byId("sim-note");

const exportBtn = byId("export-btn");
const importBtn = byId("import-btn");
const importInput = byId("import-input");
const importDialog = byId("import-confirm-dialog");
const importCurrentEl = byId("import-current");
const importIncomingEl = byId("import-incoming");
const importConfirmBtn = byId("import-confirm-btn");
const importCancelBtn = byId("import-cancel-btn");
const backupMessageEl = byId("backup-message");
const paymentsDeltaEl = byId("payments-delta");
const paymentsBreakdownEl = byId("payments-breakdown");

const root = document.documentElement;
const hero = byId("hero");
const brandLink = byId("brand-link");

// form field name -> [input, element that shows its error]
const FIELDS = {
  name: [nameInput, byId("name-error")],
  priceUsd: [priceInput, byId("price-error")],
  cycle: [cycleInput, byId("cycle-error")],
  renewalDate: [dateInput, byId("date-error")],
};

// ---------- Formatting ----------

const egpFormat = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });

function formatEgp(amount) {
  return `${egpFormat.format(amount)} EGP`;
}

function formatUsd(amount, cycle) {
  const text = `$${amount.toFixed(2)}`;
  return cycle === "yearly" ? `${text} / year` : text;
}

function formatDays(days) {
  if (days === 0) return "Today";
  if (days === 1) return "Tomorrow";
  return `in ${days} days`;
}

function formatCount(count) {
  return `${count} ${count === 1 ? "subscription" : "subscriptions"}`;
}

// ---------- Small DOM helpers ----------
// We use textContent (not innerHTML) so a name like "<img onerror=...>"
// is shown as plain text and never runs as code.

function make(tagName, className, text) {
  const element = document.createElement(tagName);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
}

// Banking style: big number, smaller muted unit. "—" when there's no value.
function setMoney(element, amount) {
  if (amount === null) {
    element.textContent = "—";
    return;
  }
  element.replaceChildren(
    make("span", "amount", egpFormat.format(amount)),
    " ",
    make("span", "unit", "EGP"),
  );
}

// ---------- Building the rows we show ----------

function buildRows() {
  return subscriptions.map((sub) => {
    const next = getNextRenewal(sub);
    return {
      sub,
      tag: getTag(sub),
      days: getDaysUntil(next),
      egp: rateInfo ? usdToEgp(sub.priceUsd, rateInfo.rate) : null,
    };
  });
}

function getVisibleRows() {
  const query = searchText.trim().toLowerCase();

  const rows = buildRows().filter(
    (row) =>
      row.sub.name.toLowerCase().includes(query) &&
      (activeTag === ALL_TAGS || row.tag === activeTag),
  );

  rows.sort((a, b) => {
    if (sortBy === "name") return a.sub.name.localeCompare(b.sub.name);
    if (sortBy === "price") {
      return (
        toMonthlyUsd(b.sub.priceUsd, b.sub.cycle) -
        toMonthlyUsd(a.sub.priceUsd, a.sub.cycle)
      );
    }
    return a.days - b.days; // "renewal": soonest first
  });

  return rows;
}

// ---------- Drawing the table ----------

const ICONS = {
  edit: "M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4",
  trash: "M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3",
};

function makeIconButton(action, icon, label, id) {
  const button = make("button", `icon-btn ${action}-btn`);
  button.type = "button";
  button.dataset.id = id;
  button.setAttribute("aria-label", label);
  button.title = label;

  const ns = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(ns, "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("aria-hidden", "true");
  const path = document.createElementNS(ns, "path");
  path.setAttribute("d", ICONS[icon]);
  svg.append(path);
  button.append(svg);
  return button;
}

// Every cell has an inner <div>, because a <td> can't shrink its own
// height, but a div inside it can (used by the delete animation).
function makeCell(content, className) {
  const td = make("td", className);
  const inner = make("div", "cell");
  inner.append(...[content].flat());
  td.append(inner);
  return td;
}

function makeEgpCell(egp) {
  if (egp !== null) return makeCell(formatEgp(egp), "num");

  const placeholder = make(
    "span",
    rateLoaded ? "no-rate" : "skeleton",
    rateLoaded ? "no rate" : "",
  );
  if (!rateLoaded) placeholder.setAttribute("aria-label", "Loading");
  return makeCell(placeholder, "num");
}

function makeRow(row) {
  const { sub } = row;
  const tr = make("tr");
  tr.dataset.id = sub.id;
  if (sub.id === enteringId) tr.classList.add("is-entering");
  if (deletingIds.has(sub.id)) tr.classList.add("is-deleting");

  const name = make("span", "sub-name", sub.name);
  name.dir = "auto"; // Arabic names read correctly
  const tag = make("span", "sub-tag", row.tag);
  tag.dir = "auto";

  const soon = row.days <= RENEWAL_SOON_DAYS;

  tr.append(
    makeCell([name, tag], "name-cell"),
    makeCell(formatUsd(sub.priceUsd, sub.cycle), "num"),
    makeEgpCell(row.egp),
    makeCell(formatDays(row.days), soon ? "renewal-soon" : ""),
    makeCell(
      [
        makeIconButton("edit", "edit", `Edit ${sub.name}`, sub.id),
        makeIconButton("delete", "trash", `Delete ${sub.name}`, sub.id),
      ],
      "actions-cell",
    ),
  );
  return tr;
}

function renderTable() {
  const isEmpty = subscriptions.length === 0;
  const rows = isEmpty ? [] : getVisibleRows();
  const hasNoMatches = !isEmpty && rows.length === 0;
  const shouldShowEmpty = isEmpty || hasNoMatches;

  emptyStateEl.hidden = !shouldShowEmpty;
  tableWrap.hidden = shouldShowEmpty;
  emptyStateEl.classList.toggle("is-filtered", hasNoMatches);
  emptyStateEl.querySelector("svg").hidden = hasNoMatches;
  emptyAddBtn.hidden = hasNoMatches;
  tbody.replaceChildren();
  if (isEmpty) {
    emptyTitleEl.textContent = "No subscriptions yet";
    emptyDescriptionEl.textContent =
      "Add your first subscription to see your monthly total and upcoming renewals.";
    return;
  }

  if (hasNoMatches) {
    const query = searchText.trim();
    if (query) {
      emptyTitleEl.textContent = `No matches for "${query}".`;
      emptyDescriptionEl.textContent =
        "Try a different name or category.";
    } else {
      emptyTitleEl.textContent = "No subscriptions match this category.";
      emptyDescriptionEl.textContent =
        "Try another category or choose All.";
    }
    return;
  }

  emptyTitleEl.textContent = "No subscriptions yet";
  emptyDescriptionEl.textContent =
    "Add your first subscription to see your monthly total and upcoming renewals.";
  tbody.append(...rows.map(makeRow));
  enteringId = null; // animate only once
}

function renderChips() {
  const tags = listTags(subscriptions);

  // If the last item of the selected category is gone, show everything.
  if (activeTag !== ALL_TAGS && !tags.includes(activeTag)) {
    activeTag = ALL_TAGS;
  }

  const choices = subscriptions.length === 0 ? [] : [ALL_TAGS, ...tags];
  chipsEl.replaceChildren(
    ...choices.map((tag) => {
      const chip = make("button", "chip", tag === ALL_TAGS ? "All" : tag);
      chip.type = "button";
      chip.setAttribute("aria-pressed", String(tag === activeTag));
      chip.addEventListener("click", () => {
        activeTag = tag;
        // Update in place so keyboard focus stays on the chip.
        for (const other of chipsEl.children) {
          other.setAttribute("aria-pressed", String(other === chip));
        }
        renderTable();
      });
      return chip;
    }),
  );
}

// ---------- Totals, rate, banner, simulator ----------

function renderTotals() {
  if (!rateLoaded) {
    totalEl.replaceChildren(
      make("span", "skeleton skeleton-money"),
      make("span", "visually-hidden", "Loading monthly total"),
    );
    yearlyEl.replaceChildren(make("span", "skeleton skeleton-yearly"));
    liveTotalEl.replaceChildren(
      "Monthly ",
      make("span", "skeleton skeleton-live-total"),
      make("span", "visually-hidden", "Loading monthly total"),
    );
    return;
  }

  const monthly = rateInfo
    ? usdToEgp(getMonthlyTotalUsd(subscriptions), rateInfo.rate)
    : null;

  setMoney(totalEl, monthly);
  setMoney(yearlyEl, monthly === null ? null : monthly * 12);
  liveTotalEl.textContent = `Monthly ≈ ${monthly === null ? "—" : formatEgp(monthly)}`;
}

function renderRate() {
  exchangeRateEl.classList.remove("is-loading", "is-unavailable");

  if (!rateLoaded) {
    exchangeRateEl.replaceChildren(make("span", "visually-hidden", "Loading rate…"));
    exchangeRateEl.classList.add("is-loading");
    rateNoticeEl.hidden = true;
    return;
  }

  if (!rateInfo) {
    exchangeRateEl.textContent = "Rate unavailable";
    exchangeRateEl.classList.add("is-unavailable");
    rateNoticeTextEl.textContent =
      "Couldn't refresh the rate — no last known rate is available.";
    rateRetryBtn.hidden = false;
    rateNoticeEl.hidden = false;
    return;
  }

  exchangeRateEl.textContent = `1 USD = ${rateInfo.rate.toFixed(2)} EGP`;

  if (rateInfo.isStale) {
    rateNoticeTextEl.textContent =
      `Couldn't refresh the rate — showing the last known rate: ${rateInfo.rate.toFixed(2)} EGP.`;
    rateRetryBtn.hidden = false;
    rateNoticeEl.hidden = false;
  } else {
    rateNoticeTextEl.textContent = "";
    rateRetryBtn.hidden = true;
    rateNoticeEl.hidden = true;
  }
}

// The simulated rate lives only in the input. It is never saved and never
// changes the real totals.
function renderSimulator() {
  const rate = Number(simInput.value);
  const valid = Number.isFinite(rate) && rate > 0;
  const monthly = valid
    ? usdToEgp(getMonthlyTotalUsd(subscriptions), rate)
    : null;

  setMoney(simMonthlyEl, monthly);
  setMoney(simYearlyEl, monthly === null ? null : monthly * 12);

  const typedSomething = simInput.value !== "" || simInput.validity.badInput;

  if (!valid) {
    simNoteEl.textContent = typedSomething
      ? "Enter a rate greater than 0."
      : "A preview only. Nothing is saved.";
  } else if (rateInfo) {
    const diff =
      monthly - usdToEgp(getMonthlyTotalUsd(subscriptions), rateInfo.rate);
    const rounded = Math.round(diff);
    const sign = rounded > 0 ? "+" : rounded < 0 ? "−" : "±";
    simNoteEl.textContent = `${sign}${formatEgp(Math.abs(rounded))} per month compared with the current rate.`;
  } else {
    simNoteEl.textContent = "A preview only. Nothing is saved.";
  }
}

function renderBanner() {
  const soon = buildRows()
    .filter((row) => row.days <= RENEWAL_SOON_DAYS)
    .sort((a, b) => a.days - b.days);

  if (soon.length === 0) {
    bannerEl.hidden = true;
    return;
  }

  const icon = make("span", "renewal-icon");
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("aria-hidden", "true");
  const clock = document.createElementNS("http://www.w3.org/2000/svg", "circle");
  clock.setAttribute("cx", "12");
  clock.setAttribute("cy", "12");
  clock.setAttribute("r", "8");
  const hands = document.createElementNS("http://www.w3.org/2000/svg", "path");
  hands.setAttribute("d", "M12 7v5l3 2");
  svg.append(clock, hands);
  icon.append(svg);

  const first = soon[0];
  const message = make("span", "renewal-message");
  const name = make("strong", "", first.sub.name);
  const egp = rateInfo
    ? ` (≈${formatEgp(usdToEgp(first.sub.priceUsd, rateInfo.rate))})`
    : "";
  message.append(
    name,
    ` renews ${formatDays(first.days)} — $${first.sub.priceUsd.toFixed(2)}${egp}`,
  );
  if (soon.length > 1) {
    message.append(make("span", "renewal-more", `+${soon.length - 1} more`));
  }

  bannerEl.replaceChildren(icon, message);
  bannerEl.hidden = false;
}

function getLastMonthTotalUsd(today = new Date()) {
  const currentMonth = new Date(today.getFullYear(), today.getMonth(), 1);
  const previousMonth = new Date(today.getFullYear(), today.getMonth() - 1, 1);
  let total = 0;

  for (const sub of subscriptions) {
    const upcoming = getNextRenewal(sub, today);
    const monthsPerCycle = sub.cycle === "yearly" ? 12 : 1;
    const previousYearMonth =
      upcoming.getFullYear() * 12 + upcoming.getMonth() - monthsPerCycle;
    const previousYear = Math.floor(previousYearMonth / 12);
    const previousMonthIndex = previousYearMonth % 12;
    const lastDay = new Date(previousYear, previousMonthIndex + 1, 0).getDate();
    const previousRenewal = new Date(
      previousYear,
      previousMonthIndex,
      Math.min(upcoming.getDate(), lastDay),
    );

    if (previousRenewal >= previousMonth && previousRenewal < currentMonth) {
      total += sub.priceUsd;
    }
  }

  return total;
}

function renderChartContext(forecast) {
  const currentTotal = forecast[0]?.totalUsd ?? 0;
  const lastMonthTotal = getLastMonthTotalUsd();
  paymentsDeltaEl.classList.remove("is-up", "is-down");

  if (lastMonthTotal === 0 && currentTotal > 0) {
    paymentsDeltaEl.textContent = "New vs last mo";
    paymentsDeltaEl.classList.add("is-up");
  } else {
    const change =
      lastMonthTotal === 0
        ? 0
        : Math.round(((currentTotal - lastMonthTotal) / lastMonthTotal) * 100);
    const sign = change > 0 ? "+" : "";
    paymentsDeltaEl.textContent = `${sign}${change}% vs last mo`;
    paymentsDeltaEl.classList.add(change > 0 ? "is-up" : "is-down");
  }

  const totalsByTag = new Map();
  for (const sub of subscriptions) {
    const tag = getTag(sub);
    totalsByTag.set(
      tag,
      (totalsByTag.get(tag) ?? 0) + toMonthlyUsd(sub.priceUsd, sub.cycle),
    );
  }

  const monthlyTotal = getMonthlyTotalUsd(subscriptions);
  const categories = [...totalsByTag].sort((a, b) => b[1] - a[1]);
  const heading = make("h3", "breakdown-title", "Monthly by category");

  if (categories.length === 0) {
    paymentsBreakdownEl.replaceChildren(
      heading,
      make("p", "breakdown-empty", "Add subscriptions to see category totals."),
    );
    return;
  }

  const list = make("ul", "category-breakdown");
  for (const [tag, amount] of categories) {
    const percentage = monthlyTotal > 0 ? (amount / monthlyTotal) * 100 : 0;
    const item = make("li", "category-row");
    const details = make("div", "category-details");
    details.append(
      make("span", "category-name", tag),
      make("span", "category-percentage", `${percentage.toFixed(0)}%`),
    );
    const meter = make("div", "category-meter");
    meter.setAttribute("role", "progressbar");
    meter.setAttribute("aria-label", `${tag}: ${percentage.toFixed(0)}% of monthly total`);
    meter.setAttribute("aria-valuemin", "0");
    meter.setAttribute("aria-valuemax", "100");
    meter.setAttribute("aria-valuenow", percentage.toFixed(0));
    const fill = make("span", "category-meter-fill");
    fill.style.width = `${percentage}%`;
    meter.append(fill);
    item.append(details, meter);
    list.append(item);
  }

  paymentsBreakdownEl.replaceChildren(heading, list);
}

function renderForecast() {
  const forecast = buildForecast(subscriptions);

  if (updateChart) updateChart(forecast);
  else updateChart = createPaymentsChart(byId("payments-chart"), forecast);
  renderChartContext(forecast);
}

function render() {
  renderForecast();
  renderChips();
  renderTable();
  renderTotals();
  renderRate();
  renderBanner();
  renderSimulator();
}

// ---------- Add / Edit form ----------

function showErrors(errors) {
  for (const [field, [input, errorEl]] of Object.entries(FIELDS)) {
    errorEl.textContent = errors[field] ?? "";
    input.setAttribute("aria-invalid", String(Boolean(errors[field])));
  }
}

function openDialog(sub = null) {
  editingId = sub?.id ?? null;
  form.reset();
  showErrors({});
  formTitle.textContent = sub ? "Edit subscription" : "Add subscription";

  const suggestions = new Set([...TAG_SUGGESTIONS, ...listTags(subscriptions)]);
  suggestions.delete("Uncategorized");
  tagOptions.replaceChildren(
    ...[...suggestions].map((tag) => {
      const option = make("option");
      option.value = tag;
      return option;
    }),
  );

  if (sub) {
    nameInput.value = sub.name;
    priceInput.value = sub.priceUsd;
    cycleInput.value = sub.cycle;
    dateInput.value = sub.renewalDate;
    tagInput.value = sub.tag ?? "";
  }

  dialog.showModal();
  nameInput.focus();
}

function handleSubmit(event) {
  event.preventDefault();

  const data = {
    name: nameInput.value,
    priceUsd: priceInput.value,
    cycle: cycleInput.value,
    renewalDate: dateInput.value,
  };

  // 1. validate  2. stop if invalid  3. create/update  4. save  5. redraw
  const { valid, errors } = validateSubscription(data);
  showErrors(errors);
  if (!valid) {
    Object.keys(FIELDS)
      .filter((field) => errors[field])
      .slice(0, 1)
      .forEach((field) => FIELDS[field][0].focus());
    return;
  }

  const savedId = editingId;
  const clean = createSubscription(data);

  if (savedId) {
    // Keep the same id; replace the other fields.
    subscriptions = subscriptions.map((sub) =>
      sub.id === savedId
        ? withTag({ ...sub, ...clean, id: sub.id }, tagInput.value)
        : sub,
    );
  } else {
    enteringId = clean.id;
    subscriptions = [...subscriptions, withTag(clean, tagInput.value)];
  }

  saveSubscriptions(subscriptions);
  dialog.close();
  render();

  // The table was rebuilt, so put focus back on the edited row.
  if (savedId) focusRowButton(savedId, ".edit-btn");
}

function focusRowButton(id, selector) {
  const row = [...tbody.rows].find((tr) => tr.dataset.id === id);
  (row?.querySelector(selector) ?? addBtn).focus();
}

// ---------- Delete ----------

// Fades the row and collapses its height, then resolves.
function waitForCollapse(tr) {
  return new Promise((resolve) => {
    const cells = [...tr.querySelectorAll(".cell")];
    // The tallest cell decides the row height, so watch that one.
    const tallest = cells.reduce((a, b) =>
      b.offsetHeight > a.offsetHeight ? b : a,
    );
    const height = tallest.offsetHeight;
    for (const cell of cells) cell.style.maxHeight = `${height}px`;
    void tr.offsetHeight; // apply the start height before transitioning
    tr.classList.add("is-deleting");

    if (prefersReducedMotion()) return resolve();

    const done = () => {
      clearTimeout(timer);
      resolve();
    };
    const timer = setTimeout(done, DELETE_TIMEOUT_MS);
    tallest.addEventListener("transitionend", (event) => {
      if (event.propertyName === "max-height") done();
    });
  });
}

async function deleteSubscription(id, tr) {
  if (deletingIds.has(id)) return; // ignore double clicks

  const index = [...tbody.rows].indexOf(tr);
  deletingIds.add(id);
  await waitForCollapse(tr);
  deletingIds.delete(id);

  subscriptions = subscriptions.filter((sub) => sub.id !== id);
  saveSubscriptions(subscriptions);
  render();

  // Keep keyboard users where they were.
  const nextRow = tbody.rows[Math.min(index, tbody.rows.length - 1)];
  const target =
    nextRow?.querySelector(".delete-btn") ??
    (subscriptions.length === 0 ? emptyAddBtn : addBtn);
  target.focus({ preventScroll: true });
}

function handleTableClick(event) {
  const button = event.target.closest(".icon-btn");
  if (!button || deletingIds.has(button.dataset.id)) return;

  if (button.classList.contains("delete-btn")) {
    deleteSubscription(button.dataset.id, button.closest("tr"));
    return;
  }

  const sub = subscriptions.find((item) => item.id === button.dataset.id);
  if (sub) openDialog(sub);
}

// ---------- Backup: export / import ----------

function showBackupMessage(text, isError = false) {
  backupMessageEl.textContent = text;
  backupMessageEl.classList.toggle("is-error", isError);
  backupMessageEl.hidden = false;
}

function handleExport() {
  const blob = new Blob([buildBackup(subscriptions)], {
    type: "application/json",
  });
  const url = URL.createObjectURL(blob);
  const link = make("a");
  link.href = url;
  link.download = `parwatch-backup-${toMonthKey(new Date())}-${String(new Date().getDate()).padStart(2, "0")}.json`;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  showBackupMessage(`Exported ${formatCount(subscriptions.length)}.`);
}

async function handleImportFile() {
  const file = importInput.files[0];
  importInput.value = ""; // so choosing the same file again still works
  if (!file) return;

  if (file.size > MAX_BACKUP_BYTES) {
    showBackupMessage("This file is too large to be a ParWatch backup.", true);
    return;
  }

  let result;
  try {
    result = parseBackup(await file.text());
  } catch (error) {
    console.error("ParWatch: could not read the backup file.", error);
    result = { ok: false, error: "Couldn't read this file." };
  }

  if (!result.ok) {
    showBackupMessage(result.error, true);
    return;
  }

  backupMessageEl.hidden = true;
  pendingImport = result.subscriptions;
  importCurrentEl.textContent = formatCount(subscriptions.length);
  importIncomingEl.textContent = formatCount(pendingImport.length);
  importDialog.showModal();
}

function confirmImport() {
  if (!pendingImport) return;
  subscriptions = pendingImport;
  saveSubscriptions(subscriptions);
  activeTag = ALL_TAGS;
  searchText = "";
  searchInput.value = "";
  importDialog.close();
  render();
  showBackupMessage(`Imported ${formatCount(subscriptions.length)}.`);
}

// ---------- Hero + header navigation ----------

const startHeroIntro = createHeroIntro(byId("hero-title"));

function isHeroVisible() {
  return (
    !root.classList.contains("has-subscriptions") ||
    hero.classList.contains("is-expanded")
  );
}

function expandHero() {
  hero.classList.add("is-expanded");
  brandLink.setAttribute("aria-expanded", "true");
  startHeroIntro();
}

function scrollToElement(element) {
  element.scrollIntoView({
    behavior: prefersReducedMotion() ? "auto" : "smooth",
    block: "start",
  });
}

function handleAnchorClick(event) {
  const link = event.target.closest('a[href^="#"]');
  // Let Ctrl/⌘-click open a new tab as usual.
  if (!link || event.ctrlKey || event.metaKey || event.shiftKey) return;

  const hash = link.getAttribute("href");
  const target = byId(hash.slice(1));
  if (!target) return;

  event.preventDefault();
  // #hero and #how live inside the hero, so open it first.
  if (hero.contains(target)) expandHero();
  scrollToElement(target);
  history.replaceState(null, "", hash);
  if (hash === "#dashboard") target.focus({ preventScroll: true });
}

function setupNavigation() {
  document.addEventListener("click", handleAnchorClick);

  // Links react to Enter by default; the brand link also takes Space.
  brandLink.addEventListener("keydown", (event) => {
    if (event.key !== " ") return;
    event.preventDefault();
    brandLink.click();
  });

  const target = byId(location.hash.slice(1));
  if (target && hero.contains(target)) {
    expandHero();
    target.scrollIntoView();
  }

  brandLink.setAttribute("aria-expanded", String(isHeroVisible()));
  if (isHeroVisible()) startHeroIntro();
}

// ---------- Events ----------

addBtn.addEventListener("click", () => openDialog());
emptyAddBtn.addEventListener("click", () => openDialog());
cancelBtn.addEventListener("click", () => dialog.close());
form.addEventListener("submit", handleSubmit);
tbody.addEventListener("click", handleTableClick);

searchInput.addEventListener("input", () => {
  searchText = searchInput.value;
  renderTable();
});

sortSelect.addEventListener("change", () => {
  sortBy = sortSelect.value;
  renderTable();
});

simInput.addEventListener("input", renderSimulator);

exportBtn.addEventListener("click", handleExport);
importBtn.addEventListener("click", () => importInput.click());
importInput.addEventListener("change", handleImportFile);
importConfirmBtn.addEventListener("click", confirmImport);
importCancelBtn.addEventListener("click", () => importDialog.close());
importDialog.addEventListener("close", () => {
  pendingImport = null; // also covers the Escape key
});

// ---------- Start ----------

async function init() {
  subscriptions = loadSubscriptions(); // instant, local
  render(); // show the table right away (EGP column shows a skeleton)
  setupNavigation();

  setupScrollReveal(
    document.querySelectorAll("#how, #summary, #subscriptions, #payments, #about"),
  );
  setupParallax(document.querySelector(".hero-top"));
  setupStickyHeader(byId("site-header"));
  registerServiceWorker();
  setupInstallButton(byId("install-btn"), byId("install-dialog"));

  await refreshRate(); // network, can take a while
}

async function refreshRate() {
  rateInfo = null;
  rateLoaded = false;
  rateRetryBtn.disabled = true;
  render();

  try {
    rateInfo = await getUsdToEgpRate();
  } catch (error) {
    console.error("ParWatch: could not refresh the exchange rate.", error);
    rateInfo = null;
  } finally {
    rateLoaded = true;
    rateRetryBtn.disabled = false;
    render();
  }
}

rateRetryBtn.addEventListener("click", refreshRate);

init();
