// Exact admitted pre-census edition: historical Japanese nationals, never splice.
export const DATASET = "demographics.estimates.precensus1872";
export const TAG = "population-precensus-1872-v1";
export const BASE = "https://github.com/nihonmetrics/demographics/releases/download/" + TAG + "/";
export const CONTRACT = "public-precensus1872-aggregate-1.0.0";
export const PINS = Object.freeze({
  "precensus1872-index.json": "8085dec9c895d4a8e101cc07fb8090ca5723a56ee19ddcfa44a2a401a4d128cb",
  "manifest.json": "4e3eedbe572e79a36562380f56df69922ef11034a5e09a2a2f75fe0ae5fe6d30",
  "facts.json": "6b6daa6ed282e7278aad215f45ebd96195befa89ec6a64aa807980b16c16b528",
  "facts.csv.gz": "860fd742b32b871bf1f8371eb6ef7f45b84dacb7c73dfb8b8b6ba11ab52d536b",
  "facts.parquet": "96ad3faf62d5e8f94dbbed238096aa583b349591401128fbba33749c941583d9"
});
const SIZES = {"precensus1872-index.json":309,"manifest.json":48191,"facts.json":54986,"facts.csv.gz":5490,"facts.parquet":13065};
const must = condition => { if (!condition) throw Error("Pre-census release pin or scope mismatch"); };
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
    const index=await pinned(fetcher,"./precensus1872-index.json","precensus1872-index.json");
    must(index.contract===CONTRACT && index.dataset_id===DATASET && index.version==="1" && index.base_uri===BASE && index.manifest_sha256===PINS["manifest.json"]);
    const dir="./releases/"+TAG+"/";
    const manifest=await pinned(fetcher,dir+"manifest.json","manifest.json");
    must(manifest.contract===CONTRACT && manifest.dataset_id===DATASET && manifest.version==="1");
    must(manifest.semantic_sha256==="86dd6bbef53397ca040ec2d77a16c3c79a25c6abc9241a4ac1ae6671a949720a" &&
      manifest.staging_manifest_sha256==="71833e392392b3021d2129c091b74b74166342854e2c40fd9b37b4e56daf8d55");
    must(Object.keys(manifest.artifacts).length===3);
    for(const name of ["facts.json","facts.csv.gz","facts.parquet"]){
      const a=manifest.artifacts[name];
      must(a.path===name && a.sha256===PINS[name] && a.bytes===SIZES[name] && a.rows===48 && a.schema===CONTRACT);
    }
    const s=manifest.semantic,source=s.sources[0],geo="JP-PROPER-PRECENSUS";
    must(s.dataset_id===DATASET && s.classification==="official_candidate" && s.coverage.earliest==="1872" && s.coverage.latest==="1919" &&
      s.coverage.gaps.length===0 && s.coverage.breaks.map(b=>b.period).join()==="1872,1873,1899" && s.geography.level==="other" &&
      s.geography.codes.join()===geo && s.geography.system==="nihonmetrics.jp.archive" && s.time.frequency==="annual" &&
      s.time.grain==="annual" && s.time.period_basis==="point" && s.sources.length===1 && source.id==="bureau-yearbook76-table2-1a" &&
      source.released==="2026-11-20" && source.source_url==="https://www.stat.go.jp/data/nenkan/76nenkan/zuhyou/y760201a00.xlsx");
    must(manifest.scope_partitions.length===1 && manifest.scope_partitions[0].code===geo &&
      manifest.scope_partitions[0].first===1872 && manifest.scope_partitions[0].last===1919 && manifest.scope_partitions[0].territorial_crosswalk==="not_established");
    const policy=manifest.comparison_policy,select=manifest.selection_policy,lang=manifest.language_policy;
    must(policy.automatic_comparisons===false && policy.cross_boundary_comparisons===false && policy.cross_edition_comparisons===false &&
      policy.cross_series_comparisons===false && policy.display_points_only===true && Array.isArray(policy.joins) && policy.joins.length===0);
    must(select.selected_cells.join()==="C13:C37,C54:C76" && select.excluded_diagnostic_cell==="C77" &&
      select.diagnostic_reference_date==="1920-01-01" && select.sex_fields==="qa_only_not_contributed" &&
      select.geography_equivalence==="not_established" && select.source_calendar==="1872_lunar_then_solar" &&
      select.reconstruction==="agency_linked_forward_and_backward" && select.extrapolation===false);
    must(lang.review_required_languages.join()==="en,ja" && lang.unreviewed_languages.join()==="zh,ko" && lang.fallback_language==="en" && lang.require_fallback_notice===true);
    const targets=manifest.display_targets,ids=[DATASET,...s.fields.map(f=>f.id),...s.indicators.map(f=>f.id)];
    must(ids.length===6 && targets.length===12 && ids.every(id=>["en","ja"].every(l=>targets.filter(t=>t.object_id===id && t.language===l).length===1)));
    const facts=await pinned(fetcher,dir+"facts.json","facts.json");
    must(Array.isArray(facts) && facts.length===48 && manifest.boundaries.map(b=>b.period_id).join()==="1872,1873,1899");
    for(let i=0;i<48;i++){
      const f=facts[i],year=1872+i,anchor=year===1872?1872:year<1899?1873:1899;
      const boundary=[1872,1873,1899].includes(year)?"boundary":"none";
      const cell=year<=1896?13+i:54+year-1897;
      const token=JSON.parse(f.original_year_token);
      must(f.dataset_id===DATASET && f.data_version==="1" && f.indicator_id===DATASET+".count" && f.period_id===String(year) &&
        f.reference_date===(year===1872?"1872-03-08":year+"-01-01") && f.geography_code===geo && f.source_id===source.id &&
        f.source_revision===source.revision && f.snapshot_sha256===source.snapshot_sha256 && f.rights_scope_sha256===source.rights_scope_sha256 &&
        f.source_locator==="y0201a00!C"+cell && f.observation_type===(year<1899?"agency_linked_forward_estimate":"agency_linked_backward_estimate") &&
        f.methodology_boundary===boundary && f.segment_id===geo+"-"+anchor && f.reference_convention===(year===1872?"lunar_january_end_converted":"solar_january_1") &&
        Array.isArray(token) && token.length===2 && token[1]===year && (typeof token[0]==="string"||Number.isSafeInteger(token[0])) &&
        f.sex_detail_status==="qa_only_not_contributed" && f.state==="observed" && f.unit==="person" &&
        f.precision_persons===1000 && Number.isSafeInteger(f.value) && f.value>0 && f.value%1000===0);
      if(boundary==="boundary"){
        const b=manifest.boundaries.find(x=>x.period_id===f.period_id);
        must(b && ["reference_date","geography_code","methodology_boundary","observation_type","segment_id","original_year_token","reference_convention"].every(k=>b[k]===f[k]));
      }
    }
    must(new Set(facts.map(f=>f.observation_id)).size===48);
    return {manifest,facts};
  } catch { return null; }
}
