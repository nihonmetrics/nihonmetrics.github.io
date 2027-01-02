// A distinct admitted single-point 2025 Census-base edition. Never splice.
export const DATASET = "demographics.estimates.censusbase2025";
export const TAG = "population-censusbase-2025-v1";
export const BASE = "https://github.com/nihonmetrics/demographics/releases/download/" + TAG + "/";
export const CONTRACT = "public-censusbase2025-aggregate-1.0.0";
export const PINS = Object.freeze({
  "censusbase2025-index.json": "f12d1e912d5574bb55fe157089e0209ee636f2045747f0921df761285ab6c46b",
  "manifest.json": "09fbcc2b910d956f4b6a86561017453dbdb510aad2ab9f401a8308181e1ac055",
  "facts.json": "aa9f1b11c7fc165f258b4fc7b0c7baf483ae55516d1c0d31aa9470bcb4a3ae13",
  "facts.csv.gz": "4899739ca01700587a03419d743b6310e45ca0eb666ee3470b4b78a95252b2c0",
  "facts.parquet": "4cbdcd1dbc376eb993690ae835cd71653b3575f9d1ab239a015ed73fdc4c90d8"
});
const SIZES = {"censusbase2025-index.json":312,"manifest.json":37429,"facts.json":1060,"facts.csv.gz":639,"facts.parquet":7957};
const must = condition => { if (!condition) throw Error("2025 Census-base release pin or scope mismatch"); };
async function pinned(fetcher,path,name) {
  const response=await fetcher(new URL(path,import.meta.url),{cache:"no-store",credentials:"same-origin",redirect:"error"});
  must(response.ok);
  const bytes=await response.arrayBuffer();
  must(bytes.byteLength===SIZES[name]);
  const hash=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",bytes)),n=>n.toString(16).padStart(2,"0")).join("");
  must(hash===PINS[name]);
  return JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(bytes));
}

export async function readRelease(fetcher) {
  try {
    const index=await pinned(fetcher,"./censusbase2025-index.json","censusbase2025-index.json");
    must(index.contract===CONTRACT && index.dataset_id===DATASET && index.version==="1" && index.base_uri===BASE && index.manifest_sha256===PINS["manifest.json"]);
    const dir="./releases/"+TAG+"/";
    const manifest=await pinned(fetcher,dir+"manifest.json","manifest.json");
    must(manifest.contract===CONTRACT && manifest.dataset_id===DATASET && manifest.version==="1");
    must(manifest.semantic_sha256==="23ac96e5919429fb5daaa3f750b996c8c0bcc0df8263383b03df7fb57839eb14");
    must(manifest.staging_manifest_sha256==="652e62535bc6c0a0d1f9deaa2070d68d78d410e671e663ee2218410e4ffc8d94");
    must(Object.keys(manifest.artifacts).length===3);
    for(const name of ["facts.json","facts.csv.gz","facts.parquet"]){
      const a=manifest.artifacts[name];
      must(a.path===name && a.sha256===PINS[name] && a.bytes===SIZES[name] && a.rows===1 && a.schema===CONTRACT);
    }
    const s=manifest.semantic, source=s.sources[0];
    must(s.dataset_id===DATASET && s.classification==="official_candidate" && s.coverage.earliest==="2025" && s.coverage.latest==="2025" &&
      s.coverage.gaps.length===0 && s.coverage.breaks.length===1 && s.coverage.breaks[0].period==="2025" &&
      s.geography.level==="national" && s.geography.codes.join()==="JP" && s.time.frequency==="annual" && s.time.grain==="annual" &&
      s.time.period_basis==="point" && s.sources.length===1 && source.id==="000040526742" && source.released==="2026-11-20" &&
      source.source_url==="https://www.e-stat.go.jp/en/stat-search/files?stat_infid=000040526742");
    const policy=manifest.comparison_policy;
    must(policy.automatic_comparisons===false && policy.cross_boundary_comparisons===false && policy.cross_edition_comparisons===false &&
      policy.cross_series_comparisons===false && policy.display_points_only===true && Array.isArray(policy.joins) && policy.joins.length===0);
    const lang=manifest.language_policy;
    must(lang.review_required_languages.join()==="en,ja" && lang.unreviewed_languages.join()==="zh,ko" && lang.fallback_language==="en" && lang.require_fallback_notice===true);
    const targets=manifest.display_targets,ids=[DATASET,...s.fields.map(f=>f.id),...s.indicators.map(f=>f.id)];
    must(ids.length===6 && targets.length===12 && ids.every(id=>["en","ja"].every(l=>targets.filter(t=>t.object_id===id && t.language===l).length===1)));
    const notice=manifest.revision_notice;
    must(notice.product==="monthly_first_day_population" && notice.first_period==="2020-11" && notice.last_period==="2025-09" &&
      notice.publication_period==="2026-12" && notice.status==="announced_in_bulletin_not_admitted" && notice.correction_release_date===null &&
      notice.source_url==="https://www.stat.go.jp/data/jinsui/pdf/202612.pdf#page=2");
    const facts=await pinned(fetcher,dir+"facts.json","facts.json");
    must(Array.isArray(facts) && facts.length===1 && manifest.boundaries.length===1);
    const f=facts[0], b=manifest.boundaries[0];
    must(f.dataset_id===DATASET && f.data_version==="1" && f.indicator_id===DATASET+".count" && f.period_id==="2025" && f.reference_date==="2025-10-01" &&
      f.geography_code==="JP" && f.source_id===source.id && f.source_revision===source.revision && f.snapshot_sha256===source.snapshot_sha256 &&
      f.rights_scope_sha256===source.rights_scope_sha256 && f.source_locator==="第１表!J19" &&
      f.observation_type==="rounded_final_census_base_benchmark" && f.methodology_boundary==="new_census_base" && f.segment_id==="censusbase-2025-only" &&
      f.state==="observed" && f.unit==="person" && f.precision_persons===1000 && Number.isSafeInteger(f.value) && f.value>0 && f.value%1000===0);
    must(["period_id","reference_date","geography_code","methodology_boundary","observation_type","segment_id","original_reference_label"].every(k=>b[k]===f[k]));
    return {manifest,facts};
  } catch { return null; }
}
