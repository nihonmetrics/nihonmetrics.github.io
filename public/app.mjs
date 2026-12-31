import { MESSAGES } from "./messages.mjs";
import { readReleaseStatus } from "./release-state.mjs";

const languages = ["en", "ja", "zh", "ko"];
const normalize = (text) => text.normalize("NFKC").toLocaleLowerCase().trim();
const hasLanguage = (lang) => languages.includes(lang);
const dom = document;
const languageGroup = dom.getElementById("languages");
const query = dom.getElementById("catalog-query");
const cards = [...dom.querySelectorAll("[data-dataset]")];
const result = dom.getElementById("search-status");
const empty = dom.getElementById("no-results");
const releaseStatus = dom.getElementById("release-status");
const availabilityNote = dom.getElementById("availability-note");
let language = "en";
let release = "pending";

function renderStatus() {
  const copy = MESSAGES[language];
  releaseStatus.textContent = copy[release === "pending" ? "pending" : "releaseUnavailable"];
  availabilityNote.textContent = copy[release === "pending" ? "releaseNote" : "releaseUnavailableNote"];
}

function filterCards() {
  const term = normalize(query.value);
  let count = 0;
  for (const card of cards) {
    // Search visible localized copy, original labels and all draft locale
    // equivalents. Dataset identity never depends on the translated title.
    const keys = [...card.querySelectorAll("[data-i18n]")].map(el => el.dataset.i18n);
    const localized = languages.flatMap(lang => keys.map(key => MESSAGES[lang][key]));
    // Search topic, title, agency, descriptions and source labels, not raw data.
    const haystack = normalize([card.textContent, card.dataset.dataset, ...localized].join(" "));
    card.hidden = term.length > 0 && !haystack.includes(term);
    if (!card.hidden) count++;
  }
  empty.hidden = count !== 0;
  result.textContent = count === 1 ? MESSAGES[language].searchOne : MESSAGES[language].searchCount.replace("{count}", String(count));
}

function renderLanguage(next) {
  if (!hasLanguage(next)) return;
  language = next;
  dom.documentElement.lang = language;
  const copy = MESSAGES[language];
  for (const el of dom.querySelectorAll("[data-i18n]")) el.textContent = copy[el.dataset.i18n];
  for (const el of dom.querySelectorAll("[data-i18n-aria]")) el.setAttribute("aria-label", copy[el.dataset.i18nAria]);
  for (const el of dom.querySelectorAll("[data-i18n-placeholder]")) el.placeholder = copy[el.dataset.i18nPlaceholder];
  for (const button of languageGroup.querySelectorAll("[data-language]")) button.setAttribute("aria-pressed", String(button.dataset.language === language));
  dom.getElementById("translation-note").hidden = language === "en";
  renderStatus();
  filterCards();
}

languageGroup.addEventListener("click", event => {
  const button = event.target.closest("button[data-language]");
  if (button) renderLanguage(button.dataset.language);
});
query.addEventListener("input", filterCards);
const viewControls = dom.getElementById("view-controls");
viewControls.addEventListener("click", event => {
  const button = event.target.closest("button[data-view]");
  if (!button || !["chart","table"].includes(button.dataset.view)) return;
  for (const other of viewControls.querySelectorAll("button")) other.setAttribute("aria-pressed", String(other === button));
  dom.getElementById("chart-panel").hidden = button.dataset.view !== "chart";
  dom.getElementById("table-panel").hidden = button.dataset.view !== "table";
});

languageGroup.hidden = false;
dom.getElementById("search-controls").hidden = false;
viewControls.hidden = false;
renderLanguage("en");
readReleaseStatus(fetch).then(status => {
  release = status;
  renderStatus();
});
