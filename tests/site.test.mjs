import assert from "node:assert/strict";
import test from "node:test";
import fs from "node:fs";
import { MESSAGES } from "../public/messages.mjs";
import { PENDING_SCHEMA, classifyReleaseIndex, readReleaseStatus } from "../public/release-state.mjs";

const empty = {schema:PENDING_SCHEMA,releases:[]};
test("the production sentinel is pending, never published", () => {
  assert.equal(classifyReleaseIndex(JSON.parse(fs.readFileSync(new URL("../public/release-index.json", import.meta.url),"utf8"))), "pending");
});
for (const [name, value] of [
  ["null",null],
  ["undefined",undefined],
  ["array",[]],
  ["missing schema",{releases:[]}],
  ["missing releases",{schema:PENDING_SCHEMA}],
  ["wrong schema",{schema:"release.v99",releases:[]}],
  ["wrong type",{schema:PENDING_SCHEMA,releases:{}}],
  ["self-approval",{...empty,publication_enabled:true}],
  ["synthetic fixture",{schema:PENDING_SCHEMA,releases:[{classification:"synthetic",value:42}]}],
  ["unapproved official entry",{schema:PENDING_SCHEMA,releases:[{classification:"official",rights:"pending"}]}],
  ["plausible apparently approved entry",{schema:PENDING_SCHEMA,releases:[{classification:"official",publication_enabled:true,version:"1",manifest_sha256:"a".repeat(64),download_url:"https://example.invalid/artifact.csv.gz"}]}],
]) {
  test("reject "+name, () => assert.equal(classifyReleaseIndex(value),"unavailable"));
}
test("status loads same-origin sentinel only", async () => {
  assert.equal(await readReleaseStatus(async (url, options) => {
    assert.equal(url.pathname.endsWith("/release-index.json"),true);
    assert.equal(options.credentials,"same-origin");
    assert.equal(options.redirect,"error");
    return {ok:true,json:async()=>empty};
  }),"pending");
});
test("status rejects HTTP failure", async () => assert.equal(await readReleaseStatus(async()=>({ok:false})),"unavailable"));
test("status rejects invalid JSON", async () => assert.equal(await readReleaseStatus(async()=>({ok:true,json:async()=>{throw new SyntaxError("invalid");}})),"unavailable"));
test("status rejects network failure", async () => assert.equal(await readReleaseStatus(async()=>{throw new Error("offline");}),"unavailable"));
test("status rejects nonempty registry over HTTP", async () => {
  const fetcher = async () => ({ok:true, json:async () => ({...empty,releases:[{official:true}]})});
  assert.equal(await readReleaseStatus(fetcher),"unavailable");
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
  const html = fs.readFileSync(new URL("../public/index.html",import.meta.url),"utf8");
  for (const match of html.matchAll(/data-i18n(?:-aria|-placeholder)?="([a-zA-Z]+)"/g)) {
    for (const copy of Object.values(MESSAGES)) assert.ok(Object.hasOwn(copy,match[1]),match[1]);
  }
});
test("release uncertainty and unreviewed translation copy exists in every language", () => {
  for (const copy of Object.values(MESSAGES)) {
    assert.notEqual(copy.releaseUnavailable,copy.pending);
    assert.notEqual(copy.releaseUnavailableNote,copy.releaseNote);
    assert.ok(copy.translationNote.length>12);
  }
});
