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
