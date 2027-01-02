import assert from "node:assert/strict";
import test from "node:test";
import fs from "node:fs";
import { MESSAGES } from "../public/messages.mjs";
import { readRelease, PINS, BASE } from "../public/release-state.mjs";

const root=new URL("../public/",import.meta.url);
const fetcher = async (url,options) => {
  assert.equal(options.credentials,"same-origin");
  assert.equal(options.redirect,"error");
  assert.equal(options.cache,"no-store");
  const path=url.href.slice(root.href.length);
  assert.ok(["release-index.json","releases/population-totals-v1/manifest.json","releases/population-totals-v1/facts.json"].includes(path));
  return {ok:true,arrayBuffer:async()=>fs.readFileSync(url)};
};
test("actual exact release admits four observations from manifest and fact bytes",async()=>{
  const result=await readRelease(fetcher);
  assert.ok(result);
  assert.deepEqual(result.facts.map(f=>f.value),[125502000,124947000,124352000,123802000]);
  assert.equal(result.manifest.artifacts["facts.csv.gz"].sha256,PINS["facts.csv.gz"]);
  assert.equal(result.manifest.artifacts["facts.parquet"].sha256,PINS["facts.parquet"]);
  assert.equal(BASE,"https://github.com/nihonmetrics/demographics/releases/download/population-totals-v1/");
});
for (const file of ["release-index.json","manifest.json","facts.json"]) {
  for (const failure of ["404","malformed","tampered","offline"]) {
    test("reject "+file+" "+failure,async()=>{
      const result=await readRelease(async(url,opt)=>{
        if(!url.pathname.endsWith(file))return fetcher(url,opt);
        if(failure==="404")return {ok:false};
        if(failure==="offline")throw Error("network");
        if(failure==="malformed")return {ok:true,arrayBuffer:async()=>Buffer.from("invalid")};
        const bytes=fs.readFileSync(url);bytes[0]^=1;
        return {ok:true,arrayBuffer:async()=>bytes};
      });
      assert.equal(result,null);
    });
  }
}
test("self-approval or synthetic replacement cannot pass digest pin",async()=>{
  const result=await readRelease(async(url,opt)=>url.pathname.endsWith("release-index.json")
    ? {ok:true,arrayBuffer:async()=>Buffer.from(JSON.stringify({publication_enabled:true,releases:[{classification:"synthetic",value:42}]}))}
    : fetcher(url,opt));
  assert.equal(result,null);
});
test("all four language packs have exactly the same nonempty plain-text keys", () => {
  assert.deepEqual(Object.keys(MESSAGES).sort(),["en","ja","ko","zh"]);
  const en = Object.keys(MESSAGES.en).sort();
  for (const [lang, copy] of Object.entries(MESSAGES)) {
    assert.deepEqual(Object.keys(copy).sort(),en,lang);
    for (const [key, message] of Object.entries(copy)) {
      assert.equal(typeof message,"string",lang+":"+key);
      assert.ok(message.trim().length>0,lang+":"+key);
      assert.doesNotMatch(message,/<[a-z][^>]*>/i,lang+":"+key);
    }
    assert.ok(copy.searchCount.includes("{count}"));
  }
});
test("every localized HTML key resolves in all locales", () => {
  for (const route of ["","datasets/","datasets/population/","reports/","methods/","about/"]) {
    const html = fs.readFileSync(new URL("../public/"+route+"index.html",import.meta.url),"utf8");
    for (const match of html.matchAll(/data-i18n(?:-aria|-placeholder)?="([a-zA-Z]+)"/g)) {
      for (const copy of Object.values(MESSAGES)) assert.ok(Object.hasOwn(copy,match[1]),match[1]);
    }
  }
});
test("release uncertainty and unreviewed translation copy exists in every language", () => {
  for (const copy of Object.values(MESSAGES)) {
    assert.notEqual(copy.releaseUnavailable,copy.pending);
    assert.notEqual(copy.releaseUnavailableNote,copy.releaseNote);
    assert.ok(copy.translationNote.length>12);
  }
});

import { readRelease as readHistorical, PINS as historicalPins } from "../public/history-state.mjs";
const historicalFetcher=async (url,options)=>{
  assert.equal(options.credentials,"same-origin");assert.equal(options.redirect,"error");assert.equal(options.cache,"no-store");
  const path=url.href.slice(root.href.length);
  assert.ok(["history-index.json","releases/population-history-ja-corrected-v1/manifest.json","releases/population-history-ja-corrected-v1/facts.json"].includes(path));
  return {ok:true,arrayBuffer:async()=>fs.readFileSync(url)};
};
test("historical exact 25 observations, five benchmarks and ten boundaries; distinct editions",async()=>{
  const r=await readHistorical(historicalFetcher);
  assert.ok(r);assert.equal(r.facts.length,25);
  assert.deepEqual(r.facts.map(f=>f.period_id),Array.from({length:25},(_,i)=>String(2000+i)));
  assert.equal(r.facts.filter(f=>f.observation_type==="census_benchmark").length,5);
  assert.equal(r.facts.filter(f=>f.methodology_boundary!=="none").length,10);
  assert.equal(r.manifest.artifacts["facts.csv.gz"].sha256,historicalPins["facts.csv.gz"]);
  assert.equal(r.manifest.artifacts["facts.parquet"].sha256,historicalPins["facts.parquet"]);
  assert.equal(r.manifest.comparison_policy.automatic_comparisons,false);
  assert.deepEqual(r.manifest.comparison_policy.joins,[]);
  const original=await readRelease(fetcher);assert.equal(original.facts.length,4);
  assert.notEqual(original.manifest.dataset_id,r.manifest.dataset_id);
});
for(const file of ["history-index.json","manifest.json","facts.json"]){
  for(const failure of ["404","malformed","tampered","offline","wrong edition"]){
    test("historical denies "+file+" "+failure,async()=>{
      const result=await readHistorical(async(url,opt)=>{
        if(!url.pathname.endsWith(file))return historicalFetcher(url,opt);
        if(failure==="404")return {ok:false};
        if(failure==="offline")throw Error("network");
        if(failure==="malformed")return {ok:true,arrayBuffer:async()=>Buffer.from("invalid")};
        if(failure==="wrong edition"){
          const old=file==="history-index.json"?"release-index.json":"releases/population-totals-v1/"+file;
          return {ok:true,arrayBuffer:async()=>fs.readFileSync(new URL(old,root))};
        }
        const bytes=fs.readFileSync(url);bytes[0]^=1;return {ok:true,arrayBuffer:async()=>bytes};
      });
      assert.equal(result,null);
    });
  }
}

import { readRelease as readCensusbase2025, PINS as censusPins, BASE as censusBase } from "../public/censusbase2025-state.mjs";
const censusFetcher=async (url,options)=>{
  assert.equal(options.credentials,"same-origin");assert.equal(options.redirect,"error");assert.equal(options.cache,"no-store");
  const path=url.href.slice(root.href.length);
  assert.ok(["censusbase2025-index.json","releases/population-censusbase-2025-v1/manifest.json","releases/population-censusbase-2025-v1/facts.json"].includes(path));
  return {ok:true,arrayBuffer:async()=>fs.readFileSync(url)};
};
test("2025 exact singleton, new Census base, no comparisons, notice only and EN/JA targets",async()=>{
  const r=await readCensusbase2025(censusFetcher);
  assert.ok(r);assert.equal(r.facts.length,1);
  const f=r.facts[0];
  assert.deepEqual([f.period_id,f.reference_date,f.value,f.precision_persons,f.source_locator,f.methodology_boundary],
    ["2025","2025-10-01",122973000,1000,"第１表!J19","new_census_base"]);
  assert.equal(f.value/1000,122973);
  assert.equal(r.manifest.boundaries.length,1);
  assert.equal(r.manifest.artifacts["facts.csv.gz"].sha256,censusPins["facts.csv.gz"]);
  assert.equal(r.manifest.artifacts["facts.parquet"].sha256,censusPins["facts.parquet"]);
  assert.deepEqual(r.manifest.comparison_policy,{automatic_comparisons:false,cross_boundary_comparisons:false,cross_edition_comparisons:false,cross_series_comparisons:false,display_points_only:true,joins:[]});
  assert.deepEqual(r.manifest.language_policy.review_required_languages,["en","ja"]);
  assert.deepEqual(r.manifest.language_policy.unreviewed_languages,["zh","ko"]);
  assert.equal(r.manifest.revision_notice.status,"announced_in_bulletin_not_admitted");
  assert.equal(r.manifest.revision_notice.correction_release_date,null);
  assert.equal(censusBase,"https://github.com/nihonmetrics/demographics/releases/download/population-censusbase-2025-v1/");
  const old=await readRelease(fetcher),history=await readHistorical(historicalFetcher);
  assert.equal(old.facts.length,4);assert.equal(history.facts.length,25);
  assert.equal(new Set([r.manifest.dataset_id,old.manifest.dataset_id,history.manifest.dataset_id]).size,3);
});
for(const file of ["censusbase2025-index.json","manifest.json","facts.json"]){
  for(const failure of ["404","malformed","tampered","offline","wrong edition"]){
    test("2025 denies "+file+" "+failure,async()=>{
      const result=await readCensusbase2025(async(url,opt)=>{
        if(!url.pathname.endsWith(file))return censusFetcher(url,opt);
        if(failure==="404")return {ok:false};
        if(failure==="offline")throw Error("network");
        if(failure==="malformed")return {ok:true,arrayBuffer:async()=>Buffer.from("invalid")};
        if(failure==="wrong edition"){
          const old=file==="censusbase2025-index.json"?"history-index.json":"releases/population-history-ja-corrected-v1/"+file;
          return {ok:true,arrayBuffer:async()=>fs.readFileSync(new URL(old,root))};
        }
        const bytes=fs.readFileSync(url);bytes[0]^=1;return {ok:true,arrayBuffer:async()=>bytes};
      });
      assert.equal(result,null);
    });
  }
}

import {readRelease as readPrecensus,PINS as prePins,BASE as preBase} from "../public/precensus1872-state.mjs";
const preFetcher=async (url,options)=>{
  assert.equal(options.credentials,"same-origin");assert.equal(options.redirect,"error");assert.equal(options.cache,"no-store");
  const path=url.href.slice(root.href.length);
  assert.ok(["precensus1872-index.json","releases/population-precensus-1872-v1/manifest.json","releases/population-precensus-1872-v1/facts.json"].includes(path));
  return {ok:true,arrayBuffer:async()=>fs.readFileSync(url)};
};
test("pre-census exact 48 literal points, historical-national scope, dates, boundaries and edition isolation",async()=>{
  const r=await readPrecensus(preFetcher);
  assert.ok(r);assert.equal(r.facts.length,48);
  assert.deepEqual(r.facts.map(f=>f.period_id),Array.from({length:48},(_,i)=>String(1872+i)));
  assert.deepEqual(r.facts.map(f=>f.reference_date),["1872-03-08",...Array.from({length:47},(_,i)=>(1873+i)+"-01-01")]);
  assert.deepEqual(r.facts.filter(f=>f.methodology_boundary==="boundary").map(f=>f.period_id),["1872","1873","1899"]);
  assert.ok(r.facts.every(f=>f.precision_persons===1000&&f.value%1000===0&&f.geography_code==="JP-PROPER-PRECENSUS"));
  assert.equal(r.manifest.selection_policy.diagnostic_reference_date,"1920-01-01");
  assert.equal(r.manifest.selection_policy.sex_fields,"qa_only_not_contributed");
  assert.equal(r.manifest.selection_policy.geography_equivalence,"not_established");
  assert.deepEqual(r.manifest.comparison_policy,{automatic_comparisons:false,cross_boundary_comparisons:false,cross_edition_comparisons:false,cross_series_comparisons:false,display_points_only:true,joins:[]});
  assert.deepEqual(r.manifest.language_policy.review_required_languages,["en","ja"]);
  assert.deepEqual(r.manifest.language_policy.unreviewed_languages,["zh","ko"]);
  assert.equal(r.manifest.artifacts["facts.csv.gz"].sha256,prePins["facts.csv.gz"]);
  assert.equal(r.manifest.artifacts["facts.parquet"].sha256,prePins["facts.parquet"]);
  assert.equal(preBase,"https://github.com/nihonmetrics/demographics/releases/download/population-precensus-1872-v1/");
  const editions=await Promise.all([readRelease(fetcher),readHistorical(historicalFetcher),readCensusbase2025(censusFetcher)]);
  assert.deepEqual(editions.map(x=>x.facts.length),[4,25,1]);
  assert.equal(new Set([r,...editions].map(x=>x.manifest.dataset_id)).size,4);
});
for(const file of ["precensus1872-index.json","manifest.json","facts.json"]){
  for(const failure of ["404","malformed","tampered","offline","wrong edition"]){
    test("pre-census denies "+file+" "+failure,async()=>{
      const result=await readPrecensus(async(url,opt)=>{
        if(!url.pathname.endsWith(file))return preFetcher(url,opt);
        if(failure==="404")return {ok:false};
        if(failure==="offline")throw Error("network");
        if(failure==="malformed")return {ok:true,arrayBuffer:async()=>Buffer.from("invalid")};
        if(failure==="wrong edition"){
          const old=file==="precensus1872-index.json"?"history-index.json":"releases/population-history-ja-corrected-v1/"+file;
          return {ok:true,arrayBuffer:async()=>fs.readFileSync(new URL(old,root))};
        }
        const bytes=fs.readFileSync(url);bytes[0]^=1;return {ok:true,arrayBuffer:async()=>bytes};
      });
      assert.equal(result,null);
    });
  }
}

// Presentation state uses synthetic fixtures, never creates or admits data.
import {readExplore, resolveExplore, exploreSearch, yearPosition} from "../public/explore-state.mjs";
const mockRow=(period,value)=>Object.freeze({period_id:period,reference_date:period+"-10-01",
  value,state:"observed",unit:"person",precision_persons:1000,dataset_id:"synthetic.test",data_version:"1"});
const mockRows=Object.freeze([mockRow("1900",1000),mockRow("1902",2000),mockRow("1903",1000)]);
test("synthetic selection uses exact admitted rows, latest period not largest value",()=>{
  const r=resolveExplore(readExplore(""),mockRows);
  assert.equal(r.year,"1903");assert.equal(r.observation,mockRows[2]);assert.equal(r.rows.length,3);
  assert.deepEqual(r.years,["1900","1902","1903"]);
  assert.equal(yearPosition("1902","1900","1903"),2/3*100);
  assert.equal(yearPosition("1903","1903","1903"),50);
});
test("synthetic ranged selection preserves literal row identity and canonical sharing",()=>{
  const r=resolveExplore(readExplore("?edition=annual&from=1902&to=1903&year=1902&view=table"),mockRows);
  assert.equal(r.observation,mockRows[1]);assert.deepEqual(r.rows,mockRows.slice(1));
  assert.deepEqual(resolveExplore(readExplore(exploreSearch("annual",r)),mockRows),r);
});
for(const query of ["?edition=other","?edition=historical&edition=annual","?from=1901",
  "?to=1901","?year=1901","?from=1903&to=1900","?from=1902&year=1900",
  "?year=1900&year=1902","?view=unknown","?view=chart&view=table","?year=01900",
  "?year=","?from=1904","?from=%3Cscript%3E"]){
  test("synthetic invalid link denied: "+query,()=>assert.equal(resolveExplore(readExplore(query),mockRows),null));
}
for(const [name,rows] of [
  ["empty",[]],["missing",null],["duplicate",[mockRows[0],mockRows[0]]],["unsorted",[mockRows[1],mockRows[0]]],
  ["suppressed",[{...mockRows[0],state:"suppressed",value:null}]],
  ["unknown",[{...mockRows[0],state:"unknown"}]],
  ["missing value",[{...mockRows[0],state:"missing",value:null}]],
  ["zero",[{...mockRows[0],value:0}]],["precision drift",[{...mockRows[0],value:1001}]],
  ["noninteger",[{...mockRows[0],value:1000.1}]],["wrong unit",[{...mockRows[0],unit:"households"}]],
  ["mixed dataset",[mockRows[0],{...mockRows[1],dataset_id:"synthetic.other"}]],
  ["mixed version",[mockRows[0],{...mockRows[1],data_version:"2"}]],
  ["wrong reference year",[{...mockRows[0],reference_date:"1901-01-01"}]]
]){
  test("synthetic invalid rows denied: "+name,()=>assert.equal(resolveExplore(readExplore(""),rows),null));
}
test("synthetic singleton and gap keep only observed point positions",()=>{
  const r=resolveExplore(readExplore("?edition=censusbase2025"),[mockRows[0]]);
  assert.equal(r.from,"1900");assert.equal(r.to,"1900");assert.equal(r.observation,mockRows[0]);
  assert.throws(()=>yearPosition("1900","1902","1903"));
  assert.throws(()=>exploreSearch("other",r));
});
