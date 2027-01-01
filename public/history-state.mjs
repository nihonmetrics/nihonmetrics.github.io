// Exact separately admitted historical edition; no splicing, fallback or mutable latest.
export const DATASET = "demographics.estimates.historical.jacorrected";
export const TAG = "population-history-ja-corrected-v1";
export const BASE = "https://github.com/nihonmetrics/demographics/releases/download/" + TAG + "/";
export const CONTRACT = "public-historical-aggregate-1.0.0";
export const PINS = Object.freeze({
  "history-index.json": "603c392d35fd9800e4df6d12821cc4bd6f355de31b1cff1280d656fef6b4fbd4",
  "manifest.json": "e4574a805903e5a25989a135787528cf68d3a0c5abd1b3ff7cf246cd02d888fc",
  "facts.json": "681e2e1702f200517c6d30b13984a8ef1574fa6566ad6dbb4c20166046aba393",
  "facts.csv.gz": "ebcca3e922fa7a62fcb762ccd7327af8f748cca6a562c5609364285264bf57d4",
  "facts.parquet": "82357dce5533d7f7e2c8a8a282893ccd3e9e5b770b59aad735c469fe71025be4"
});
const SIZES = {"history-index.json":321,"manifest.json":42375,"facts.json":24492,"facts.csv.gz":2948,"facts.parquet":9895};
const must = condition => { if (!condition) throw Error("Historical release pin or scope mismatch"); };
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
    const index=await pinned(fetcher,"./history-index.json","history-index.json");
    must(index.contract===CONTRACT && index.dataset_id===DATASET && index.version==="1" && index.base_uri===BASE && index.manifest_sha256===PINS["manifest.json"]);
    const dir="./releases/"+TAG+"/";
    const manifest=await pinned(fetcher,dir+"manifest.json","manifest.json");
    must(manifest.contract===CONTRACT && manifest.dataset_id===DATASET && manifest.version==="1");
    must(manifest.semantic_sha256==="9843a15aaf7a81d12e3a74cbf82f50812692566125239a0a3c2b00d9ce788456");
    must(manifest.staging_manifest_sha256==="1b040844be73ae1b1262bda86bb5bc3726d7d3c8afad1d50ab4eb02c06b0428a");
    must(Object.keys(manifest.artifacts).length===3);
    for (const name of ["facts.json","facts.csv.gz","facts.parquet"]) {
      const a=manifest.artifacts[name];must(a.path===name && a.sha256===PINS[name] && a.bytes===SIZES[name] && a.rows===25 && a.schema===CONTRACT);
    }
    const s=manifest.semantic, source=s.sources[0];
    must(s.dataset_id===DATASET && s.classification==="official_candidate" && s.coverage.earliest==="2000" && s.coverage.latest==="2024" && s.coverage.gaps.length===0 &&
      s.geography.level==="national" && s.geography.codes.join()==="JP" && s.time.frequency==="annual" && s.time.grain==="annual" && s.time.period_basis==="point" &&
      s.sources.length===1 && source.id==="bureau-2024np-table2" && source.released==="2025-04-14");
    const policy=manifest.comparison_policy;
    must(policy.automatic_comparisons===false && policy.cross_boundary_comparisons===false && policy.cross_series_comparisons===false && Array.isArray(policy.joins) && policy.joins.length===0);
    const targets=manifest.display_targets;
    const ids=[DATASET,...s.fields.map(f=>f.id),...s.indicators.map(f=>f.id)];
    must(ids.length===6 && targets.length===12 && ids.every(id=>["en","ja"].every(lang=>targets.filter(t=>t.object_id===id && t.language===lang).length===1)));
    const facts=await pinned(fetcher,dir+"facts.json","facts.json");
    must(Array.isArray(facts) && facts.length===25 && manifest.boundaries.length===10);
    for(let i=0;i<25;i++){
      const f=facts[i], year=2000+i, census=i%5===0, transition=i%5===1;
      const type=census?"census_benchmark":"estimate", boundary=census?"census_benchmark":transition?"estimate_transition":"none";
      must(f.dataset_id===DATASET && f.data_version==="1" && f.indicator_id===DATASET+".count" && f.period_id===String(year) && f.reference_date===year+"-10-01" &&
        f.geography_code==="JP" && f.source_id===source.id && f.source_revision===source.revision && f.snapshot_sha256===source.snapshot_sha256 &&
        f.rights_scope_sha256===source.rights_scope_sha256 && f.observation_type===type && f.methodology_boundary===boundary &&
        f.segment_id===(census?"census-"+year:"estimate-"+(year-i%5+1)+"-"+(year-i%5+4)) &&
        f.state==="observed" && f.unit==="person" && f.precision_persons===1000 && Number.isSafeInteger(f.value) && f.value>0 && f.value%1000===0);
      if(boundary!=="none") must(manifest.boundaries.some(b=>b.period_id===f.period_id && b.reference_date===f.reference_date && b.methodology_boundary===boundary && b.segment_id===f.segment_id && b.observation_type===type));
    }
    must(new Set(facts.map(f=>f.observation_id)).size===25);
    return {manifest,facts};
  } catch { return null; }
}
