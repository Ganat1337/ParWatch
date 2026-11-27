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

const RENEWAL_SOON_DAYS = 7;

// ---------- State (what the page currently knows) ----------

let subscriptions = []; // the list, kept in memory
let rateInfo = null; // { rate, date, isStale } or null
let rateLoaded = false; // false until the API call finishes (success or not)
let searchText = "";
let sortBy = "renewal";

// ---------- Elements ----------

const totalEl = document.getElementById("total-egp");
const rateNoticeEl = document.getElementById("rate-notice");
const exchangeRateEl = document.getElementById("exchange-rate");
const bannerEl = document.getElementById("renewal-banner");
const tbody = document.getElementById("subscriptions-body");
const searchInput = document.getElementById("search-input");
const sortSelect = document.getElementById("sort-select");
const addBtn = document.getElementById("add-btn");
const dialog = document.getElementById("add-form-dialog");
const form = document.getElementById("add-form");
const cancelBtn = document.getElementById("cancel-btn");

const nameInput = document.getElementById("name-input");
const priceInput = document.getElementById("price-input");
const cycleInput = document.getElementById("cycle-input");
const dateInput = document.getElementById("date-input");

// form field name -> id of the element that shows its error
const ERROR_IDS = {
  name: "name-error",
  priceUsd: "price-error",
  cycle: "cycle-error",
  renewalDate: "date-error",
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

// ---------- Building the rows we show ----------

function buildRows() {
  return subscriptions.map((sub) => {
    const next = getNextRenewal(sub);
    return {
      sub,
      days: getDaysUntil(next),
      egp: rateInfo ? usdToEgp(sub.priceUsd, rateInfo.rate) : null,
    };
  });
}

function getVisibleRows() {
  const query = searchText.trim().toLowerCase();

  const rows = buildRows().filter((row) =>
    row.sub.name.toLowerCase().includes(query),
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

// ---------- Drawing ----------
// We use textContent (not innerHTML) so a name like "<img onerror=...>"
// is shown as plain text and never runs as code.

function makeCell(text, className) {
  const td = document.createElement("td");
  td.textContent = text;
  if (className) td.className = className;
  return td;
}

function renderTable() {
  tbody.replaceChildren();
  const rows = getVisibleRows();

  if (rows.length === 0) {
    const tr = document.createElement("tr");
    const td = makeCell(
      subscriptions.length === 0
        ? "No subscriptions yet."
        : "No subscriptions match your search.",
    );
    td.colSpan = 5;
    tr.append(td);
    tbody.append(tr);
    return;
  }

  for (const row of rows) {
    const tr = document.createElement("tr");

    const renewsClass = row.days <= RENEWAL_SOON_DAYS ? "renewal-soon" : "";

    const actions = document.createElement("td");
    const deleteBtn = document.createElement("button");
    deleteBtn.type = "button";
    deleteBtn.className = "delete-btn";
    deleteBtn.textContent = "Delete";
    deleteBtn.dataset.id = row.sub.id;
    actions.append(deleteBtn);

    tr.append(
      makeCell(row.sub.name),
      makeCell(formatUsd(row.sub.priceUsd, row.sub.cycle)),
      makeCell(row.egp === null ? "—" : formatEgp(row.egp)),
      makeCell(formatDays(row.days), renewsClass),
      actions,
    );
    tbody.append(tr);
  }
}

function renderTotal() {
  if (!rateInfo) {
    totalEl.textContent = "—";
    return;
  }
  const totalEgp = usdToEgp(getMonthlyTotalUsd(subscriptions), rateInfo.rate);
  totalEl.textContent = formatEgp(totalEgp);
}

function renderRate() {
  if (!rateLoaded) {
    exchangeRateEl.textContent = "Loading rate…";
    rateNoticeEl.hidden = true;
    return;
  }

  if (!rateInfo) {
    exchangeRateEl.textContent = "Rate unavailable";
    rateNoticeEl.textContent =
      "Couldn't get the exchange rate right now. Prices are shown in USD only.";
    rateNoticeEl.hidden = false;
    return;
  }

  exchangeRateEl.textContent = `1 USD = ${rateInfo.rate.toFixed(2)} EGP`;

  if (rateInfo.isStale) {
    rateNoticeEl.textContent = `Couldn't refresh the rate. Showing the last saved rate from ${rateInfo.date}.`;
    rateNoticeEl.hidden = false;
  } else {
    rateNoticeEl.hidden = true;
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

  const parts = soon.map((row) => `${row.sub.name} (${formatDays(row.days)})`);
  bannerEl.textContent = `Renewing soon: ${parts.join(", ")}`;
  bannerEl.hidden = false;
}

function render() {
  renderTable();
  renderTotal();
  renderRate();
  renderBanner();
}

// ---------- Form ----------

function showErrors(errors) {
  for (const [field, elementId] of Object.entries(ERROR_IDS)) {
    document.getElementById(elementId).textContent = errors[field] ?? "";
  }
}

function closeDialog() {
  form.reset();
  showErrors({});
  dialog.close();
}

function handleSubmit(event) {
  event.preventDefault();

  const data = {
    name: nameInput.value,
    priceUsd: priceInput.value,
    cycle: cycleInput.value,
    renewalDate: dateInput.value,
  };

  // 1. validate  2. stop if invalid  3. create  4. save  5. redraw
  const { valid, errors } = validateSubscription(data);
  showErrors(errors);
  if (!valid) return;

  subscriptions = [...subscriptions, createSubscription(data)];
  saveSubscriptions(subscriptions);
  closeDialog();
  render();
}

function handleDelete(event) {
  const button = event.target.closest(".delete-btn");
  if (!button) return;

  subscriptions = subscriptions.filter((sub) => sub.id !== button.dataset.id);
  saveSubscriptions(subscriptions);
  render();
}

// ---------- Events ----------

addBtn.addEventListener("click", () => dialog.showModal());
cancelBtn.addEventListener("click", closeDialog);
form.addEventListener("submit", handleSubmit);
tbody.addEventListener("click", handleDelete);

searchInput.addEventListener("input", () => {
  searchText = searchInput.value;
  renderTable();
});

sortSelect.addEventListener("change", () => {
  sortBy = sortSelect.value;
  renderTable();
});

// ---------- Start ----------

async function init() {
  subscriptions = loadSubscriptions(); // instant, local
  render(); // show the table right away (EGP column shows "—")

  rateInfo = await getUsdToEgpRate(); // network, can take a while
  rateLoaded = true;
  render(); // now fill in EGP values and the total
}

init();