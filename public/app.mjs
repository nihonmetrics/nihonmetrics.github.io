import { MESSAGES } from "./messages.mjs";
import { readRelease, BASE, PINS, TAG, DATASET } from "./release-state.mjs";

const languages = ["en", "ja", "zh", "ko"];
const normalize = (text) => text.normalize("NFKC").toLocaleLowerCase().trim();
const hasLanguage = (lang) => languages.includes(lang);
const dom = document;
const languageGroup = dom.getElementById("languages");
const query = dom.getElementById("catalog-query");
const cards = [...dom.querySelectorAll("[data-dataset]")];
const result = dom.getElementById("search-status");
const empty = dom.getElementById("no-results");
const availabilityNote = dom.getElementById("availability-note");
let language = "en";
let release = null;
const regions = [dom.querySelector(".status-brief"), dom.querySelector(".dataset-card.featured"), dom.getElementById("population")];
const datasetLanguage = () => language === "ja" ? "ja" : "en";
const node = (tag, value, attrs={}) => {
  const el = dom.createElement(tag);
  if (value !== null) el.textContent=value;
  for (const [key,v] of Object.entries(attrs)) el.setAttribute(key,v);
  return el;
};
const el = id => dom.getElementById(id);
const english = (tag,text) => node(tag,text,{lang:"en"});
const link = (text,href) => node("a",text,{href,class:"text-link"});
const format = n => new Intl.NumberFormat(datasetLanguage()).format(n);

function renderStatus() {
  const copy = MESSAGES[datasetLanguage()];
  for (const status of dom.querySelectorAll("[data-release-status]")) {
    status.textContent = release ? (datasetLanguage()==="ja" ? "公開済み · v1" : "Published · v1") : copy.releaseUnavailable;
    status.closest(".status-pill").classList.toggle("published",!!release);
  }
  availabilityNote.textContent = release
    ? "Verified immutable version 1 · same observations for chart, table and downloads." + (["zh","ko"].includes(language) ? " English dataset metadata; Chinese/Korean display review pending." : "")
    : copy.releaseUnavailableNote;
  availabilityNote.lang = release ? "en" : datasetLanguage();
  if (!release) return;
  const {manifest,facts}=release, semantic=manifest.semantic, locale=datasetLanguage();
  const localized=semantic.localized[locale];
  const period=semantic.fields.find(f=>f.id===DATASET+".period").localized[locale];
  const title=localized.label;
  // Only labels/definitions covered by the separate exact EN/JA display review.
  for (const id of ["status-title","estimates-title","population-title"]) el(id).textContent=title;
  el("population").querySelector('[data-i18n="populationDescription"]').textContent=localized.definition;
  const setCopy=(selector,text)=>{
    const target=dom.querySelector(selector);target.textContent=text;target.lang="en";
  };
  setCopy('[data-i18n="firstReleaseDescription"]',"Four selected annual editions, 2021–2024 only. Verified public release.");
  setCopy('[data-i18n="estimatesDescription"]',"Four selected annual editions, 2021–2024 only. National, all ages and both sexes.");
  setCopy('[data-i18n="stageReview"]',"Source rights, quality and EN/JA display reviewed");
  setCopy('[data-i18n="stageRelease"]',"Immutable release published");
  setCopy('[data-i18n="metadataNote"]',"Version 1 · exact source editions and attribution");
  setCopy('[data-i18n="downloadDescription"]',"Same immutable release as chart and table; source-specific data rights apply.");
  for (const marker of dom.querySelectorAll(".stage-marker")) marker.className="stage-marker identified";
  el("chart-empty").hidden=true;
  el("table-empty").hidden=true;
  const chart=el("chart-data"),tablePanel=el("table-data");
  chart.hidden=false; tablePanel.hidden=false;
  chart.replaceChildren();tablePanel.replaceChildren();
  const figure=node("figure",null,{class:"population-chart",role:"group","aria-label":title});
  figure.append(node("figcaption",title));
  const scale=Math.ceil(Math.max(...facts.map(f=>f.value))/10000000)*10000000;
  figure.append(english("p","Persons · bars start at zero; scale ends at "+format(scale)+"."));
  const bars=node("ol",null,{class:"population-bars"});
  for (const f of facts) {
    const item=node("li",null);
    const row=node("div",null,{class:"bar-label"});
    row.append(node("span",f.period_id),node("strong",format(f.value)));
    const track=node("div",null,{class:"bar-track","aria-hidden":"true"});
    const bar=node("span",null,{class:"bar-fill"});
    bar.style.width=(100*f.value/scale)+"%";track.append(bar);
    item.append(row,track); bars.append(item);
  }
  figure.append(bars,english("p","October 1 each year · source precision 1,000 persons; no other years included."));
  chart.append(figure);
  const table=node("table",null,{class:"population-table"});
  table.append(node("caption",title));
  const head=node("thead",null),hrow=node("tr",null);
  hrow.append(node("th",period.label,{scope:"col"}),node("th",title,{scope:"col"}));
  head.append(hrow);table.append(head);
  const tbody=node("tbody",null);
  for (const f of facts) {
    const tr=node("tr",null);
    tr.append(node("th",f.reference_date,{scope:"row"}),node("td",format(f.value)));
    tbody.append(tr);
  }
  table.append(tbody);tablePanel.append(table,english("p","Persons; source precision 1,000 persons."));
  const downloads=el("download-formats");
  downloads.replaceChildren(...["facts.csv.gz","facts.parquet","facts.json","manifest.json"].map(name=>{
    const a=link(name,BASE+name);a.className="format download-link";
    a.title="SHA-256 "+PINS[name];return a;
  }));
  el("candidate-details").hidden=true;
  const details=el("verified-details");details.hidden=false;details.lang="en";
  const dl=node("dl",null);
  for (const [k,v] of [
    ["Source","Statistics Bureau of Japan (MIC), Population Estimates, Table 1, via e-Stat"],
    ["Original table",semantic.sources[0].table_label_ja],
    ["Coverage","2021–2024 only; four annual October 1 observations. No gap in this cohort; other years excluded."],
    ["Grain","National (JP), all ages, both sexes; annual point-in-time"],
    ["Precision / transformation","Factual cells in thousand persons × 1,000; precision 1,000 persons retained. Processed by NihonMetrics."],
    ["Vintage","Selected original annual editions on the 2020 Census base; not a later rebase."],
    ["Version / manifest SHA-256",TAG+" · "+PINS["manifest.json"]],
    ["Rights","Source-specific factual-cell reuse and attribution; not Apache-2.0 data."]
  ]) {
    const div=node("div",null);div.append(node("dt",k),node("dd",v,k==="Original table"?{lang:"ja"}:{}));dl.append(div);
  }
  const references=node("div",null,{class:"release-references"});
  references.append(node("h4","Exact source editions"));
  for (let i=0;i<facts.length;i++) {
    const source=semantic.sources[i], f=facts[i];
    const p=node("p",null);
    p.append(link(f.period_id+" · "+source.id,source.source_url),node("span"," ("+source.released+"; "+f.source_locator+")"));
    references.append(p);
  }
  references.append(link("Immutable release and attribution","https://github.com/nihonmetrics/demographics/releases/tag/"+TAG),
    node("p",null));
  const terms=references.lastElementChild;
  terms.append(link("e-Stat terms","https://www.e-stat.go.jp/en/terms-of-use"),node("span"," · "),
    link("Statistics Bureau policy","https://www.stat.go.jp/info/riyou.html"));
  details.replaceChildren(dl,references);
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
  for (const region of regions) region.lang=datasetLanguage();
  for (const element of dom.querySelectorAll("[data-i18n]")) {
    if (regions.some(region=>region.contains(element))) element.lang=datasetLanguage();
    const texts=regions.some(region=>region.contains(element)) ? MESSAGES[datasetLanguage()] : copy;
    element.textContent=texts[element.dataset.i18n];
  }
  for (const el of dom.querySelectorAll("[data-i18n-aria]")) el.setAttribute("aria-label", (regions.some(r=>r.contains(el)) ? MESSAGES[datasetLanguage()] : copy)[el.dataset.i18nAria]);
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
readRelease(fetch).then(validated => {
  release = validated;
  renderStatus();
  filterCards();
});
