import { MESSAGES } from "./messages.mjs";
import * as annual from "./release-state.mjs";
import * as historical from "./history-state.mjs";
import * as censusbase2025 from "./censusbase2025-state.mjs";
import * as precensus1872 from "./precensus1872-state.mjs";
import {readExplore, resolveExplore, exploreSearch, yearPosition} from "./explore-state.mjs";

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
const editions = {historical, annual, censusbase2025, precensus1872};
const verified = {historical:null, annual:null, censusbase2025:null, precensus1872:null};
const onPopulation = !!dom.getElementById("chart-data");
let explore = readExplore(onPopulation ? location.search : "");
let selected = explore.edition;
let activeSelection = null;
const entry = () => onPopulation ? selected : Object.keys(editions).find(key=>verified[key]) || "historical";
const regions = [dom.querySelector(".status-brief"), dom.querySelector(".dataset-card.featured"), dom.querySelector(".population")].filter(Boolean);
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

const boundaryLabel = f => f.methodology_boundary==="new_census_base" ? "New final Census-base benchmark" :
  f.methodology_boundary==="census_benchmark" ? "Census benchmark" :
  f.methodology_boundary==="estimate_transition" ? "Estimate transition" : "Estimate";
const editionLabel = name => ({historical:"2000–2024 · April 2025 historical edition", annual:"2021–2024 · selected original annual editions",
  censusbase2025:"2025 · new final Census-base edition", precensus1872:"1872–1919 · pre-census Japanese-national estimates"})[name];
const preKind = f => f.period_id==="1872"?"lunar-date":f.period_id==="1873"?"solar-date":f.period_id==="1899"?"method-change":f.observation_type==="agency_linked_forward_estimate"?"forward-estimate":"backward-estimate";
const preLabels = {"lunar-date":"Lunar January end · forward reconstruction","solar-date":"First solar January 1 · forward reconstruction","method-change":"1899 method transition · backward reconstruction","forward-estimate":"Agency-linked forward reconstruction","backward-estimate":"Agency-linked backward reconstruction"};
const preLabel = f => preLabels[preKind(f)];
const artifactNames=["facts.csv.gz","facts.parquet","facts.json","manifest.json"];

function renderStatus() {
  const name=entry(), release=verified[name], config=editions[name] || historical, hist=name==="historical", single=name==="censusbase2025", pre=name==="precensus1872";
  const {BASE,PINS,TAG,DATASET}=config;
  const copy=MESSAGES[datasetLanguage()];
  for (const status of dom.querySelectorAll("[data-release-status]")) {
    status.textContent=release ? (datasetLanguage()==="ja" ? "公開済み · v1" : "Published · v1") : copy.releaseUnavailable;
    status.closest(".status-pill").classList.toggle("published",!!release);
  }
  const selector=el("edition-selector");
  if(selector) for(const button of selector.querySelectorAll("button")) button.setAttribute("aria-pressed",String(button.dataset.edition===selected));
  if(availabilityNote) {
    availabilityNote.textContent=release ? "Verified "+editionLabel(name)+" · same immutable version for chart, table and downloads."+ (["zh","ko"].includes(language) ? " English dataset metadata; Chinese/Korean display review pending." : "") : copy.releaseUnavailableNote;
    availabilityNote.lang=release?"en":datasetLanguage();
  }
  const genericSources=dom.querySelector(".source-links");
  if(genericSources)genericSources.hidden=pre;
  if(!release){
    activeSelection=null;
    if(onPopulation){
      clearSelectionDisplay();
      for(const id of ["research-overview","explore-controls","explore-further","filter-empty"])el(id).hidden=true;
      el("selection-error").hidden=selected!==null;
      el("selection-error").textContent="Unknown or ambiguous source edition. Choose one of the verified editions above.";
      el("view-controls").hidden=true;
      syncView("chart");
    }
    for(const id of ["status-title","estimates-title","population-title"]){
      const target=el(id);if(target) target.textContent=copy[target.dataset.i18n];
    }
    for(const key of ["populationDescription","firstReleaseDescription","estimatesDescription","metadataNote","downloadDescription"]){
      const target=dom.querySelector('[data-i18n="'+key+'"]');if(target){target.textContent=copy[key];target.lang=datasetLanguage();}
    }
    if(onPopulation){
      for(const id of ["chart-data","table-data","verified-details","edition-timeline","edition-archive"]){el(id).replaceChildren();el(id).hidden=true;}
      for(const id of ["chart-empty","table-empty","candidate-details","history-unavailable","archive-unavailable"])el(id).hidden=false;
      el("download-formats").replaceChildren(...["CSV.gz","Parquet"].map(label=>{
        const div=node("div",null,{class:"format"});div.append(node("span",label,{class:"format-label"}),node("span",copy.unavailable,{class:"format-state"}));return div;
      }));
    }
    return;
  }
  const {manifest,facts}=release, semantic=manifest.semantic, locale=datasetLanguage();
  const localized=semantic.localized[locale];
  const title=localized.label;
  for (const id of ["status-title","estimates-title","population-title"]) if (el(id)) el(id).textContent=title;
  const description=dom.querySelector('[data-i18n="populationDescription"]');
  if (description) {description.textContent=localized.definition;description.lang=locale;}
  const setCopy=(selector,text)=>{
    const target=dom.querySelector(selector);if(target) {target.textContent=text;target.lang="en";}
  };
  const featured=Object.keys(editions).filter(key=>verified[key]).map(editionLabel).join("; ")+".";
  setCopy('[data-i18n="firstReleaseDescription"]',featured+" Verified public release.");
  setCopy('[data-i18n="estimatesDescription"]',featured+" Modern national totals and a distinct historical Japanese-national scope.");
  setCopy('[data-i18n="stageReview"]',"Source rights, quality and EN/JA display reviewed");
  setCopy('[data-i18n="stageRelease"]',"Immutable release published");
  setCopy('[data-i18n="metadataNote"]',"Version 1 · "+editionLabel(name));
  setCopy('[data-i18n="downloadDescription"]',"Full immutable edition; filters affect the display only. Source-specific data rights apply. Same version as chart and table.");
  for (const marker of dom.querySelectorAll(".stage-marker")) marker.className="stage-marker identified";
  if (!onPopulation) return;
  renderExploration(name,release);
  el("download-formats").replaceChildren(...artifactNames.map(file=>{
    const a=link(file,BASE+file);a.className="format download-link";a.title="SHA-256 "+PINS[file];return a;
  }));
  el("candidate-details").hidden=true;
  const details=el("verified-details");details.hidden=false;details.lang="en";
  const dl=node("dl",null);
  for(const [k,v] of [
    ["Source",pre?"Statistics Bureau of Japan (MIC), Japan Statistical Yearbook 2027 (76th), Table 2-1A":hist?"Statistics Bureau of Japan (MIC), Population Estimates as of October 1, 2024, Summary, Table 2, printed p.2":"Statistics Bureau of Japan (MIC), Population Estimates, Table 1, via e-Stat"],
    ["Original table",semantic.sources[0].table_label_ja],
    ["Coverage",pre?"1872–1919 only; 48 annual estimates. 1920 January 1 and sex columns are diagnostic only and excluded; 1920–1999 held.":single?"2025 only; one annual October 1 observation. No 2026 annual value or cross-base growth.":hist?"2000–2024 only; 25 annual October 1 observations, five census benchmarks and ten methodology boundaries. No other years included.":"2021–2024 only; four annual October 1 observations. No gap in this cohort; other years excluded."],
    ["Grain",pre?"Japanese nationals in historical Japan proper; all ages, both sexes; annual point reference. Territorial equivalence is not established; not modern all-person population.":"National (JP), all ages, both sexes; annual point-in-time"],
    ["Precision / transformation","Factual cells in thousand persons × 1,000; precision 1,000 persons retained. Processed by NihonMetrics."],
    ["Vintage",pre?"Yearbook 76 (2027 edition), published "+semantic.sources[0].released+"; 1872 lunar January end converted to Gregorian March 8; solar January 1 from 1873; forward/backward reconstruction boundary in 1899.":single?"Annual Table 1 published "+semantic.sources[0].released+"; new final 2025 Census-base benchmark, with further apportionment of unknown age and nationality. Not exact census enumeration, old-base monthly or provisional results.":hist?"Single historical table published 2025-04-14; includes census benchmarks and corrected intercensal estimates. Not a splice of annual editions.":"Selected original annual editions on the 2020 Census base; not a later rebase."],
    ["Version / manifest SHA-256",TAG+" · "+PINS["manifest.json"]],
    ["Rights","Source-specific factual-cell reuse and attribution; not Apache-2.0 data."]
  ]){
    const div=node("div",null);div.append(node("dt",k),node("dd",v,k==="Original table"?{lang:"ja"}:{}));dl.append(div);
  }
  const refs=node("div",null,{class:"release-references"});
  refs.append(node("h4",pre?"Exact Yearbook source":hist?"Exact historical source":single?"Exact annual 2025 source":"Exact source editions"));
  if(pre){
    const source=semantic.sources[0],p=node("p",null);
    p.append(link("Official Table 2-1A · published "+source.released,source.source_url),node("span"," · "+source.revision));refs.append(p);
    refs.append(english("p","Selected total cells C13:C37 and C54:C76 only; C77 (January 1, 1920) and sex columns excluded. No automatic comparisons, interpolation, derived change or joining. Historical territory is not equivalent to modern Japan."));
  }else if(hist){
    const source=semantic.sources[0],p=node("p",null);
    p.append(link("Official Table 2 · published 2025-04-14",source.source_url),node("span"," · "+source.revision));refs.append(p);
    refs.append(english("p","No automatic comparisons, interpolation or joins are authorized. See annotated timeline and manifest for the boundaries."));
  }else for(let i=0;i<facts.length;i++){
    const source=semantic.sources[i],f=facts[i],p=node("p",null);
    p.append(link(f.period_id+" · "+source.id,source.source_url),node("span"," ("+source.released+"; "+f.source_locator+")"));refs.append(p);
  }
  if(single){
    refs.append(english("p","Single benchmark only. No comparison, interpolation, joins, change or growth across Census bases."));
    const notice=node("div",null,{class:"revision-notice",lang:"en"});
    notice.append(node("h4","Monthly intercensal correction notice"),
      node("p","The December 2026 bulletin announces correction of monthly first-day population for November 2020–September 2025. No correction release date is specified in the notice. This is not an admitted revised series or a 2026 annual estimate."),
      link("Official December 2026 bulletin, page 2",manifest.revision_notice.source_url));
    refs.append(notice);
  }
  refs.append(link("Immutable release and attribution","https://github.com/nihonmetrics/demographics/releases/tag/"+TAG),node("p",null));
  const terms=refs.lastElementChild;
  if(!hist&&!pre)terms.append(link("e-Stat terms","https://www.e-stat.go.jp/en/terms-of-use"),node("span"," · "));
  terms.append(link("Statistics Bureau policy","https://www.stat.go.jp/info/riyou.html"));
  details.replaceChildren(dl,refs);
  renderHistory(name,manifest,facts);
}

// The only mutable state is a selection within one already verified release.
function syncView(view){
  for(const button of el("view-controls").querySelectorAll("button"))
    button.setAttribute("aria-pressed",String(button.dataset.view===view));
  el("chart-panel").hidden=view!=="chart";
  el("table-panel").hidden=view!=="table";
  if(view==="chart") revealSelectedPoint();
}
function clearSelectionDisplay(){
  for(const id of ["selected-value","selected-definition","selected-context","selected-source","coverage-bounds","coverage-count","coverage-status","coverage-strip","range-from","range-to","selected-year"])
    el(id).replaceChildren();
  delete el("selected-value").dataset.value;
  delete el("selected-value").dataset.period;
}
function revealSelectedPoint(){
  const scroller=el("chart-data")?.querySelector(".point-scroll");
  const point=scroller?.querySelector('button[aria-pressed="true"]');
  if(!point||!scroller.clientWidth)return;
  const rect=point.getBoundingClientRect(), viewport=scroller.getBoundingClientRect();
  if(rect.left<viewport.left+12||rect.right>viewport.right-12)
    scroller.scrollLeft+=rect.left-viewport.left-(scroller.clientWidth-rect.width)/2;
}
function methodLabel(name,f){
  return name==="precensus1872"?preLabel(f):name==="annual"?"Original annual edition":boundaryLabel(f);
}
function pointKind(name,f){
  return name==="precensus1872"?preKind(f):name==="annual"?"none":f.methodology_boundary;
}
function fillYears(id,years,value){
  const control=el(id);
  control.replaceChildren(...years.map(y=>node("option",y,{value:y})));
  control.value=value;
  control.disabled=years.length===1;
}
function writeExplore(next,selection){
  explore=next;selected=next.edition;
  const query=selection?exploreSearch(selected,selection):new URLSearchParams({edition:selected,view:next.view}).toString();
  const url=new URL(location.href);
  // Canonical selection keys only; never forward untrusted query strings.
  url.search=query;
  if(url.href!==location.href)history.pushState(null,"",url);
}
function chooseEdition(edition){
  if(!Object.hasOwn(editions,edition)||(edition===selected&&activeSelection))return;
  const next={edition,from:null,to:null,year:null,view:activeSelection?.view || "chart",invalid:false};
  writeExplore(next,resolveExplore(next,verified[edition]?.facts));
  renderStatus();
}
function resetExplore(){
  if(!selected||!verified[selected])return;
  const next={edition:selected,from:null,to:null,year:null,view:"chart",invalid:false};
  writeExplore(next,resolveExplore(next,verified[selected].facts));
  renderExploration(selected,verified[selected]);
  el("selected-year").disabled ? el("reset-explore").focus() : el("selected-year").focus();
}
function chooseObservation(year){
  if(!activeSelection)return;
  const next={edition:selected,from:activeSelection.from,to:activeSelection.to,year,view:activeSelection.view,invalid:false};
  const resolved=resolveExplore(next,verified[selected]?.facts);
  if(!resolved)return;
  writeExplore(next,resolved);activeSelection=resolved;
  updateObservation(selected,verified[selected],resolved);
}
function changeRange(){
  if(!activeSelection)return;
  const from=el("range-from").value,to=el("range-to").value;
  // When narrowing the range, select the last admitted reference year if
  // the previous selection is excluded; never map an invalid URL to a row.
  const year=activeSelection.year>=from&&activeSelection.year<=to?activeSelection.year:null;
  const next={edition:selected,from,to,year,view:activeSelection.view,invalid:false};
  const resolved=resolveExplore(next,verified[selected]?.facts);
  if(!resolved)return;
  writeExplore({...next,year:resolved.year},resolved);
  renderExploration(selected,verified[selected]);
}
function updateObservation(name,release,selection){
  const f=selection.observation, source=release.manifest.semantic.sources.find(s=>s.id===f.source_id);
  const pre=name==="precensus1872";
  const definition=release.manifest.semantic.localized[datasetLanguage()];
  el("selected-value").textContent=format(f.value);
  el("selected-value").dataset.value=String(f.value);
  el("selected-value").dataset.period=f.period_id;
  el("selected-definition").textContent=definition.label;
  el("selected-definition").lang=datasetLanguage();
  el("selected-context").textContent=f.reference_date+" · "+format(f.precision_persons)+"-person source precision · "+methodLabel(name,f);
  const sourceLine=el("selected-source");
  sourceLine.replaceChildren(link("Source · "+source.released,source.source_url),node("span"," · "+source.id+" · "+f.source_locator));
  if(pre) sourceLine.append(node("span"," · "),node("span",f.original_year_token,{lang:"ja"}));
  el("selected-year").value=selection.year;
  for(const point of el("chart-data").querySelectorAll("button[data-period]"))
    point.setAttribute("aria-pressed",String(point.dataset.period===selection.year));
  for(const row of el("table-data").querySelectorAll("tr[data-period]")){
    const pressed=row.dataset.period===selection.year;
    row.classList.toggle("selected-row",pressed);
    row.querySelector("button").setAttribute("aria-pressed",String(pressed));
  }
  for(const marker of el("coverage-strip").children){
    const selected=marker.dataset.period===selection.year;
    marker.classList.toggle("selected-period",selected);
    if(selected)marker.setAttribute("aria-current","true");else marker.removeAttribute("aria-current");
  }
  const readout=el("chart-data").querySelector(".point-readout");
  if(readout)readout.textContent=pointLabel(name,f);
  revealSelectedPoint();
}
function renderExploration(name,release){
  const {manifest,facts}=release;
  const locale=datasetLanguage(),semantic=manifest.semantic;
  const title=semantic.localized[locale].label;
  const period=semantic.fields.find(f=>f.id===editions[name].DATASET+".period").localized[locale];
  const pre=name==="precensus1872",hasBoundary=name!=="annual";
  const chart=el("chart-data"),tablePanel=el("table-data");
  chart.replaceChildren();tablePanel.replaceChildren();
  el("chart-empty").hidden=true;el("table-empty").hidden=true;
  activeSelection=resolveExplore(explore,facts);
  const valid=!!activeSelection;
  for(const id of ["research-overview","explore-controls","explore-further","view-controls"])el(id).hidden=!valid;
  el("selection-error").hidden=valid;
  el("selection-error").textContent="Invalid or unavailable reference-year selection. No observation is substituted.";
  el("filter-empty").hidden=valid;
  chart.hidden=!valid;tablePanel.hidden=!valid;
  if(!valid){clearSelectionDisplay();el("chart-panel").hidden=true;el("table-panel").hidden=true;return;}
  const selection=activeSelection, {rows,years,from,to,year,view}=selection;
  fillYears("range-from",years.filter(y=>y<=to),from);
  fillYears("range-to",years.filter(y=>y>=from),to);
  fillYears("selected-year",rows.map(f=>f.period_id),year);
  syncView(view);
  const cov=semantic.coverage;
  el("coverage-bounds").textContent=cov.earliest===cov.latest?cov.earliest:cov.earliest+"–"+cov.latest;
  el("coverage-count").textContent=facts.length+" admitted observation"+(facts.length===1?"":"s")+" · "+rows.length+" shown";
  el("coverage-status").textContent=(cov.gaps.length?cov.gaps.length+" recorded gap entries · ":"No recorded gaps within this edition · ")+cov.breaks.length+" recorded boundary "+(cov.breaks.length===1?"entry":"entries")+". Other years are not implied.";
  const strip=el("coverage-strip");strip.replaceChildren();
  const admittedByYear=new Map(facts.map(f=>[f.period_id,f]));
  // One cell per reference year in declared coverage; absent rows remain
  // empty markers, not observations. Exact release validators currently
  // admit only editions with contiguous reference-year IDs.
  for(let y=Number(cov.earliest);y<=Number(cov.latest);y++){
    const id=String(y), f=admittedByYear.get(id);
    const boundary=cov.breaks.some(b=>b.period===id);
    const kind=f?pointKind(name,f):"not-admitted";
    const within=id>=from&&id<=to;
    const label=id+" · "+(f?methodLabel(name,f):"No admitted observation")+(boundary?" · recorded boundary":"")+" · "+(within?"in selected range":"outside selected range");
    const marker=node("span",null,{class:"coverage-marker "+kind+(boundary?" recorded-boundary":"")+(within?"":" outside-range"),role:"listitem","aria-label":label,title:label,"data-period":id});
    marker.append(node("span",label,{class:"coverage-description"}));strip.append(marker);
  }
  el("coverage-legend").textContent="Each marker is a reference year. Square or outlined: recorded boundary or reconstruction method · muted: outside selected range · dashed: no admitted row. See the full timeline for source definitions.";
  const figure=node("figure",null,{class:"population-chart",role:"group","aria-label":title});
  figure.append(node("figcaption",title,{lang:locale}));
  renderObservationPoints(figure,name,rows,facts,manifest);
  chart.append(figure);
  const table=node("table",null,{class:"population-table"});
  table.append(node("caption",title,{lang:locale}));
  const head=node("thead",null),hrow=node("tr",null);
  hrow.append(node("th",period.label,{scope:"col",lang:locale}),node("th",title,{scope:"col",lang:locale}));
  hrow.append(node("th","Source locator",{scope:"col",lang:"en"}));
  if(hasBoundary)hrow.append(node("th",pre?"Source date / method":"Observation and boundary",{scope:"col",lang:"en"}));
  head.append(hrow);table.append(head);
  const tbody=node("tbody",null);
  for(const f of rows){
    const tr=node("tr",null,{"data-period":f.period_id});
    const th=node("th",null,{scope:"row","data-reference-date":f.reference_date});
    const button=node("button",f.reference_date,{type:"button",class:"row-select","aria-label":"Select observation "+f.reference_date});
    button.addEventListener("click",()=>chooseObservation(f.period_id));
    th.append(button);
    if(pre)th.append(node("small",f.original_year_token,{class:"native-year",lang:"ja","data-native-year":f.original_year_token}));
    tr.append(th,node("td",format(f.value),{"data-value":String(f.value)}),node("td",f.source_locator,{class:"source-cell",lang:"en"}));
    if(hasBoundary)tr.append(english("td",methodLabel(name,f)));
    tbody.append(tr);
  }
  table.append(tbody);
  const tableScroll=node("div",null,{class:"table-scroll",tabindex:"0",role:"region","aria-label":"Scrollable exact observation table"});
  tableScroll.append(table);tablePanel.append(tableScroll,english("p","Persons; source precision 1,000 persons. Only the selected reference-year range is displayed."));
  updateObservation(name,release,selection);
}
function pointLabel(name,f){
  const pre=name==="precensus1872",single=name==="censusbase2025";
  return f.reference_date+" · "+(pre?f.original_year_token+" · ":"")+
    (pre||single?format(f.value/1000)+" thousand persons":format(f.value)+" persons")+" · "+methodLabel(name,f);
}
function renderObservationPoints(figure,name,rows,full,manifest){
  const pre=name==="precensus1872",single=name==="censusbase2025",annualEdition=name==="annual";
  const value=f=>pre||single?f.value/1000:f.value;
  // Axis bounds computed for layout only, fixed to the full admitted edition
  // when changing range. No maximum/peak or comparison is displayed.
  const step=pre||single?10000:5000000;
  const lower=single||annualEdition?0:Math.floor(Math.min(...full.map(value))/step)*step;
  const upper=Math.max(lower+step,Math.ceil(Math.max(...full.map(value))/step)*step);
  if(pre)figure.append(english("p","Japanese nationals in historical Japan proper · territorial equivalence is not established. Not modern total population."));
  figure.append(english("p",pre?"Thousand persons · axis starts at "+format(lower)+", not zero. Individual reference-year points only; no line, inferred growth or comparison.":
    single?"Thousand persons · zero-based axis · one observation; no line, trend or growth rate.":
    annualEdition?"Persons · zero-based axis · individual original annual-edition observations; no line or comparison.":
    "October 1 · persons · axis starts at "+format(lower)+", not zero. Individual observations; no lines across census/estimate boundaries."));
  const legend=node("div",null,{class:"points-legend",lang:"en"});
  const kinds=pre?Object.entries(preLabels):single?[["new_census_base","New final Census-base benchmark"]]:annualEdition?[["none","Original annual edition"]]:[["census_benchmark","Census benchmark"],["estimate_transition","Estimate transition"],["none","Estimate"]];
  for(const [kind,label] of kinds){
    const item=node("span",null);item.append(node("i",null,{class:"point-mark "+kind,"aria-hidden":"true"}),node("span",label));legend.append(item);
  }
  figure.append(legend);
  const start=rows[0].period_id,end=rows.at(-1).period_id;
  const boundaries=manifest.semantic.coverage.breaks.filter(b=>b.period>=start&&b.period<=end);
  if(boundaries.length){
    const annotations=node("details",null,{class:"boundary-notes"});
    // Keep the historical calendar/method markers inspectable without
    // covering the point chart; pre-census explanatory cards stay open.
    if(pre)annotations.open=true;
    annotations.append(node("summary","Recorded boundaries in this range ("+boundaries.length+")"));
    const items=node("ul",null,{class:pre?"precensus-boundaries":"boundary-list",lang:"en"});
    for(const b of boundaries){
      const f=rows.find(f=>f.period_id===b.period);
      const item=node("li",null);item.append(node("strong",b.period+(f?" · "+f.reference_date:"")),node("span",b.reason));items.append(item);
    }
    annotations.append(items);figure.append(annotations);
  }
  const scroller=node("div",null,{class:"point-scroll"+(pre?" precensus-scroll":""),tabindex:"0",role:"region","aria-label":"Scrollable reference-year point chart"});
  const chart=node("div",null,{class:"point-chart"+(single?" singleton-chart":pre?" precensus-chart":""),lang:"en"});
  chart.style.minWidth=Math.max(240,(Number(end)-Number(start)+1)*26+64)+"px";
  const axis=node("div",null,{class:"point-axis","aria-hidden":"true"});
  for(const v of [upper,(upper+lower)/2,lower])axis.append(node("span",pre||single?format(v):String(v/1000000)+"m"));
  const plot=node("div",null,{class:"point-plot"}),list=node("ol",null,{class:"point-list","aria-label":"Individual reference-year observations; focus for exact value, activate to select"});
  const readout=english("p","Focus or select an observation for the exact value and date.");readout.className="point-readout";readout.setAttribute("role","status");
  for(const f of rows){
    const li=node("li",null,{class:"point-item"});
    li.style.left=yearPosition(f.period_id,start,end)+"%";
    li.style.bottom=((value(f)-lower)/(upper-lower)*100)+"%";
    const label=pointLabel(name,f);
    const point=node("button",null,{type:"button",class:"point-mark "+pointKind(name,f),"aria-label":label,title:label,
      "data-period":f.period_id,"data-value":String(f.value),"data-thousand-persons":String(f.value/1000),
      "data-boundary":f.methodology_boundary || "none","data-reference-date":f.reference_date});
    if(pre)point.dataset.nativeYear=f.original_year_token;
    const show=()=>{readout.textContent=label;};
    point.addEventListener("focus",show);point.addEventListener("pointerenter",show);
    point.addEventListener("click",()=>chooseObservation(f.period_id));
    li.append(point);list.append(li);
  }
  plot.append(list);
  const years=node("div",null,{class:"point-years","aria-hidden":"true"});
  const interval=Math.max(1,Math.ceil((Number(end)-Number(start))/7));
  for(const f of rows.filter(f=>f.period_id===start||f.period_id===end||(Number(f.period_id)-Number(start))%interval===0)){
    const tick=node("span",f.period_id);tick.style.left=yearPosition(f.period_id,start,end)+"%";years.append(tick);
  }
  const column=node("div",null,{class:"point-column"});column.append(plot,years);chart.append(axis,column);scroller.append(chart);
  figure.append(scroller,readout,english("p","Source precision: 1,000 persons. Points are positioned by reference year, not elapsed days. Scroll on narrow screens or use Table for exact values. No comparison or interpolation."));
  if(pre)figure.append(english("p","1920 January 1 and sex columns excluded as diagnostics; not missing official records."));
}
function renderHistory(name,manifest,facts){
  const timeline=el("edition-timeline"),archive=el("edition-archive");
  if(!timeline||!archive)return;
  const hist=name==="historical", single=name==="censusbase2025", pre=name==="precensus1872", hasBoundary=hist||single||pre;
  timeline.replaceChildren();
  timeline.classList.toggle("precensus-timeline",pre);
  if(pre){timeline.setAttribute("tabindex","0");timeline.setAttribute("aria-label","48 pre-census reference-year entries");}
  else{timeline.removeAttribute("tabindex");timeline.removeAttribute("aria-label");}
  const entries=hist?facts.filter(f=>f.methodology_boundary!=="none"):facts;
  for(const fact of entries){
    const source=manifest.semantic.sources.find(s=>s.id===fact.source_id);
    const item=node("li",null,pre?{"data-boundary":fact.methodology_boundary,"data-period":fact.period_id,"data-value":String(fact.value),"data-native-year":fact.original_year_token,"data-kind":preKind(fact)}:hasBoundary?{"data-boundary":fact.methodology_boundary}:{});
    const disclosure=node("details",null),heading=node("summary",null);
    heading.append(node("strong",fact.period_id),node("span",pre?preLabel(fact)+" · "+fact.reference_date:hasBoundary?boundaryLabel(fact)+" · "+source.released:"Original annual edition · "+source.released));
    const text=node("p",pre?"Reference date: "+fact.reference_date+" · native year token: "+fact.original_year_token+" · "+format(fact.value/1000)+" thousand persons. Japanese nationals in historical Japan proper; territorial equivalence not established.":"Reference date: "+fact.reference_date+". National total, all ages and both sexes; source precision 1,000 persons.");
    const evidence=node("p",null);evidence.append(link(pre?"Official Table 2-1A":hist?"Official Table 2":"Official source "+source.id,source.source_url),node("span"," · "+fact.source_locator));
    disclosure.append(heading,text);
    const boundary=manifest.boundaries?.find(b=>b.period_id===fact.period_id);
    if(hasBoundary&&boundary)disclosure.append(node("p",boundary.reason));
    if(pre)disclosure.append(node("p","Source edition: "+source.released+" · original precision 1,000 persons. No modern territorial crosswalk or automatic comparison."));
    if(single)disclosure.append(node("p","Notice only: monthly correction November 2020–September 2025; release date not specified."),link("Official December 2026 bulletin",manifest.revision_notice.source_url));
    disclosure.append(evidence);item.append(disclosure);timeline.append(item);
  }
  archive.replaceChildren();
  for(const key of Object.keys(editions)){
    const section=node("div",null,{class:"archive-edition"});
    section.append(node("h4",editionLabel(key)));
    if(key==="precensus1872")section.append(node("p","Historical Japan proper; Japanese nationals only. Not comparable with modern all-person totals."));
    if(verified[key]){
      const cfg=editions[key];
      section.append(node("p",cfg.TAG+(key===name?" · selected":"")),
        link("Immutable release and attribution","https://github.com/nihonmetrics/demographics/releases/tag/"+cfg.TAG));
      section.append(node("div",null,{class:"archive-downloads"}));
      for(const file of artifactNames){const a=link(file,cfg.BASE+file);a.title="SHA-256 "+cfg.PINS[file];section.lastElementChild.append(a);}
    }else section.append(node("p","Release unavailable — integrity not verified."));
    archive.append(section);
  }
  timeline.hidden=false;archive.hidden=false;el("history-unavailable").hidden=true;el("archive-unavailable").hidden=true;
}

function filterCards() {
  if (!query) return;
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
    element.lang=regions.some(region=>region.contains(element)) ? datasetLanguage() : language;
    const texts=regions.some(region=>region.contains(element)) ? MESSAGES[datasetLanguage()] : copy;
    element.textContent=texts[element.dataset.i18n];
  }
  for (const el of dom.querySelectorAll("[data-i18n-aria]")) el.setAttribute("aria-label", (regions.some(r=>r.contains(el)) ? MESSAGES[datasetLanguage()] : copy)[el.dataset.i18nAria]);
  for (const el of dom.querySelectorAll("[data-i18n-placeholder]")) el.placeholder = copy[el.dataset.i18nPlaceholder];
  for (const button of languageGroup.querySelectorAll("[data-language]")) button.setAttribute("aria-pressed", String(button.dataset.language === language));
  dom.getElementById("translation-note").hidden = language === "en";
  el("editorial-note").hidden = language === "en";
  try { sessionStorage.setItem("nihonmetrics-language",language); } catch {}
  renderStatus();
  filterCards();
}

languageGroup.addEventListener("click", event => {
  const button = event.target.closest("button[data-language]");
  if (button) renderLanguage(button.dataset.language);
});
query?.addEventListener("input", filterCards);
const viewControls = dom.getElementById("view-controls");
viewControls?.addEventListener("click", event => {
  const button=event.target.closest("button[data-view]");
  if(!button||!activeSelection||!["chart","table"].includes(button.dataset.view))return;
  const next={edition:selected,from:activeSelection.from,to:activeSelection.to,year:activeSelection.year,view:button.dataset.view,invalid:false};
  const resolved=resolveExplore(next,verified[selected]?.facts);
  if(!resolved)return;
  writeExplore(next,resolved);activeSelection=resolved;syncView(next.view);
});
if(onPopulation){
  el("range-from").addEventListener("change",changeRange);
  el("range-to").addEventListener("change",changeRange);
  el("selected-year").addEventListener("change",event=>chooseObservation(event.target.value));
  el("reset-explore").addEventListener("click",resetExplore);
  el("recover-explore").addEventListener("click",resetExplore);
  window.addEventListener("popstate",()=>{
    explore=readExplore(location.search);selected=explore.edition;renderStatus();
  });
}

languageGroup.hidden = false;
if (el("search-controls")) el("search-controls").hidden=false;
let initialLanguage="en";
try { const saved=sessionStorage.getItem("nihonmetrics-language"); if(hasLanguage(saved)) initialLanguage=saved; } catch {}
renderLanguage(initialLanguage);
const menu=el("dataset-menu"), toggle=el("menu-toggle"), nav=el("site-navigation");
const summary=menu.querySelector("summary");
toggle.hidden=false;
nav.classList.add("nav-enhanced");
const closeNav=()=>{toggle.setAttribute("aria-expanded","false");nav.classList.remove("mobile-open");menu.open=false;};
toggle.addEventListener("click",()=>{
  if(toggle.getAttribute("aria-expanded")==="true") closeNav();
  else {toggle.setAttribute("aria-expanded","true");nav.classList.add("mobile-open");}
});
dom.addEventListener("keydown",event=>{
  if(event.key !== "Escape") return;
  if(menu.open) {menu.open=false;summary.focus();}
  else if(toggle.getAttribute("aria-expanded")==="true" && toggle.getBoundingClientRect().width) {closeNav();toggle.focus();}
});
dom.addEventListener("click",event=>{if(!menu.contains(event.target)) menu.open=false;});
nav.addEventListener("click",event=>{if(event.target.closest("a")) closeNav();});
const legacy = {"#population":"/datasets/population/","#metadata":"/datasets/population/#metadata","#catalog":"/datasets/#catalog","#methodology":"/methods/#methodology"};
const redirectLegacy=()=>{
  if(location.pathname==="/" && Object.hasOwn(legacy,location.hash)) {
    location.replace(legacy[location.hash]);return true;
  }
  return false;
};
window.addEventListener("hashchange",redirectLegacy);
const editionSelector=el("edition-selector");
if(editionSelector){
  editionSelector.hidden=false;
  editionSelector.addEventListener("click",event=>{
    const button=event.target.closest("button[data-edition]");
    if(!button||!Object.hasOwn(editions,button.dataset.edition))return;
    chooseEdition(button.dataset.edition);
  });
}
if (!redirectLegacy() && dom.querySelector("[data-release-status]")) Promise.all(
  Object.entries(editions).map(async ([key,config])=>{verified[key]=await config.readRelease(fetch);})
).then(()=>{renderStatus();filterCards();});
