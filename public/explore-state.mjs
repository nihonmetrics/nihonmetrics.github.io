// Presentation-only selection of literal rows already admitted by release-state.
// No metric engine, inferred observations, or permissive cross-edition fallback.
export const EDITIONS = Object.freeze(["historical", "annual", "censusbase2025", "precensus1872"]);
const keys = ["edition", "from", "to", "year", "view"];
const yearId = value => typeof value === "string" && /^[0-9]{4}$/.test(value);
export function readExplore(search) {
  const params = new URLSearchParams(search);
  const edition = params.get("edition") ?? "historical";
  const matched = EDITIONS.includes(edition) && params.getAll("edition").length <= 1;
  return {
    edition: matched ? edition : null,
    from: params.get("from"), to: params.get("to"), year: params.get("year"),
    view: params.get("view") ?? "chart",
    invalid: !matched || keys.some(k => params.getAll(k).length > 1)
  };
}

export function resolveExplore(state, facts) {
  // The caller must supply only one verified release. Validate the presentation
  // boundary too: reject malformed, duplicate, suppressed, missing or padded rows.
  if (!state || state.invalid || !EDITIONS.includes(state.edition) ||
      !["chart", "table"].includes(state.view) || !Array.isArray(facts) || !facts.length)
    return null;
  const years = facts.map(f => f?.period_id);
  if (facts.some((f,i) => !yearId(years[i]) || (i && years[i] <= years[i-1]) ||
      f.state !== "observed" || f.unit !== "person" ||
      !Number.isSafeInteger(f.value) || f.value <= 0 ||
      !Number.isSafeInteger(f.precision_persons) || f.precision_persons <= 0 ||
      f.value % f.precision_persons !== 0 ||
      typeof f.reference_date !== "string" || !f.reference_date.startsWith(years[i]+"-") ||
      f.dataset_id !== facts[0].dataset_id || f.data_version !== facts[0].data_version ||
      typeof f.dataset_id !== "string" || typeof f.data_version !== "string"))
    return null;
  const from = state.from ?? years[0], to = state.to ?? years.at(-1);
  if (!years.includes(from) || !years.includes(to) || from > to) return null;
  const rows = facts.filter(f => f.period_id >= from && f.period_id <= to);
  const year = state.year ?? rows.at(-1).period_id;
  const observation = rows.find(f => f.period_id === year);
  if (!observation) return null;
  return {from,to,year,view:state.view,years,rows,observation};
}

export function exploreSearch(edition, selection) {
  if (!EDITIONS.includes(edition) || !selection) throw new Error("Cannot share unverified selection");
  return new URLSearchParams({edition,from:selection.from,to:selection.to,year:selection.year,view:selection.view}).toString();
}

// Calendar-year position only. The horizontal axis isn't an elapsed-day or
// growth series; a missing year retains its blank position. Singleton centered.
export function yearPosition(year, from, to) {
  if (![year,from,to].every(yearId) || year < from || year > to) throw new Error("Invalid plot period");
  return from === to ? 50 : (Number(year)-Number(from))/(Number(to)-Number(from))*100;
}
