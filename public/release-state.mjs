// Exact independently admitted and published v1 only. No mutable "latest",
// self-approval, missing-data fallback, or cross-origin browser fetch.
export const DATASET = "demographics.estimates.total";
export const TAG = "population-totals-v1";
export const BASE = "https://github.com/nihonmetrics/demographics/releases/download/" + TAG + "/";
export const CONTRACT = "public-aggregate-1.0.0";
export const PINS = Object.freeze({
  "release-index.json": "4c49c8855c4f35fdde122e7fdcc76360a5e5362d9aa47e0ba7a40881dba2ed3f",
  "manifest.json": "89a4ba80bd3db5cbb3780109971a1a16b2de1e7f3fcd5317390d5b62b79646a4",
  "facts.json": "c2b40a310e87d369a4d91706753c8c15d0ece7eae637a13cf87807ad365aad05",
  "facts.csv.gz": "48ab2ea6afa533b8f326f640531f54d9934353fc2325179c91c0add90b7e772d",
  "facts.parquet": "b37f82ecdf5b810b49229fc3cd010d64944c0d7872085fb71134b24f124ae175"
});
const SIZES = {"release-index.json":279,"manifest.json":41468,"facts.json":3194,"facts.csv.gz":1141,"facts.parquet":7038};
const YEARS = ["2021","2022","2023","2024"];
const SOURCES = ["000032191042","000040045487","000040166025","000040268910"];
const RELEASE_DIR = "./releases/" + TAG + "/";
const must = (condition) => { if (!condition) throw new Error("Release pin or scope mismatch"); };

async function pinned(fetcher, path, name) {
  const response = await fetcher(new URL(path, import.meta.url), {
    cache: "no-store", credentials: "same-origin", redirect: "error"
  });
  must(response.ok);
  const bytes = await response.arrayBuffer();
  must(bytes.byteLength === SIZES[name]);
  const hash = Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", bytes)),
    n => n.toString(16).padStart(2,"0")).join("");
  must(hash === PINS[name]);
  return JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(bytes));
}

export async function readRelease(fetcher) {
  try {
    const index = await pinned(fetcher, "./release-index.json", "release-index.json");
    must(index.contract === CONTRACT && index.dataset_id === DATASET && index.version === "1" &&
         index.base_uri === BASE && index.manifest_sha256 === PINS["manifest.json"]);
    const manifest = await pinned(fetcher, RELEASE_DIR+"manifest.json","manifest.json");
    must(manifest.contract === CONTRACT && manifest.dataset_id === DATASET && manifest.version === "1");
    must(Object.keys(manifest.artifacts).length === 3);
    for (const name of ["facts.json","facts.csv.gz","facts.parquet"]) {
      const a = manifest.artifacts[name];
      must(a.path === name && a.sha256 === PINS[name] && a.bytes === SIZES[name] &&
           a.rows === 4 && a.schema === CONTRACT);
    }
    const s = manifest.semantic;
    must(s.dataset_id === DATASET && s.classification === "official_candidate" &&
      s.coverage.earliest === "2021" && s.coverage.latest === "2024" && s.coverage.gaps.length === 0 &&
      s.geography.level === "national" && s.geography.codes.join() === "JP" &&
      s.time.frequency === "annual" && s.time.grain === "annual" && s.time.period_basis === "point" &&
      s.sources.map(v => v.id).join() === SOURCES.join());
    const targets = manifest.display_targets;
    must(targets.length === 12 && targets.every(v => ["en","ja"].includes(v.language)));
    // The pinned manifest retains candidate translations; the separate exact
    // human attestation covers only the 12 EN/JA display targets in this version.
    for (const id of [DATASET, DATASET+".period", DATASET+".value"]) {
      must(["en","ja"].every(lang => targets.some(t => t.object_id === id && t.language === lang)));
    }
    const facts = await pinned(fetcher, RELEASE_DIR+"facts.json","facts.json");
    must(Array.isArray(facts) && facts.length === 4);
    for (let i=0;i<4;i++) {
      const f=facts[i], source=s.sources[i];
      must(f.dataset_id === DATASET && f.data_version === "1" && f.indicator_id === DATASET+".count" &&
        f.period_id === YEARS[i] && f.reference_date === YEARS[i]+"-10-01" &&
        f.geography_code === "JP" && f.source_id === SOURCES[i] &&
        f.source_revision === source.revision && f.snapshot_sha256 === source.snapshot_sha256 &&
        f.rights_scope_sha256 === source.rights_scope_sha256 && f.source_locator === "第１表!K10" &&
        f.state === "observed" && f.unit === "person" && f.precision_persons === 1000 &&
        Number.isSafeInteger(f.value) && f.value > 0 && f.value % 1000 === 0);
    }
    must(new Set(facts.map(f=>f.observation_id)).size === 4);
    return {manifest, facts};
  } catch {
    return null; // No chart, table, or download controls on any error.
  }
}
