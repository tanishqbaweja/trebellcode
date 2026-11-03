import test from "node:test";
import assert from "node:assert/strict";
import { landingModel, newestModelsFirst } from "../ui/src/model-choice.js";

// Meta's chat models as the Meta Model API lists them for a key (the catalog sorts the ids; the rows keep the provider's order).
const META=["muse-spark-1.1","muse-spark-1.2","muse-spark-1.3","muse-spark-1.3-contributor","muse-wonder-1.0"];

test("Native on a provider that names no default lands on no model, so the composer asks, unless a saved choice is listed",()=>{
  assert.equal(landingModel(META,{ask:true}),"","several models and no default: none is assumed (it was muse-spark-1.1, the first sorted)");
  assert.equal(landingModel(META,{saved:[""],catalogDefault:null,ask:true}),"");
  // A saved choice wins as before: the thread's own model, the project's default, a pick made earlier in the window.
  assert.equal(landingModel(META,{saved:["muse-spark-1.3"],ask:true}),"muse-spark-1.3");
  assert.equal(landingModel(META,{saved:["muse-gone-9",null,"muse-wonder-1.0"],ask:true}),"muse-wonder-1.0","the first saved choice the catalog lists");
  assert.equal(landingModel(META,{saved:["gpt-6-luna"],ask:true}),"","a pick from another provider's list is not this one's");
  // A provider that lists exactly one model uses it (JustWorker, HCNSec, a one-model key).
  assert.equal(landingModel(["glm-5.3"],{ask:true}),"glm-5.3");
  assert.equal(landingModel([],{ask:true}),"");
});

test("a catalog's own default lands as before: OpenAI's measured gpt-6-luna, and a harness's default or first model",()=>{
  const openai=["gpt-5","gpt-6-luna","gpt-6.1-sol"];
  assert.equal(landingModel(openai,{catalogDefault:"gpt-6-luna",ask:false}),"gpt-6-luna");
  assert.equal(landingModel(openai,{saved:["gpt-5"],catalogDefault:"gpt-6-luna"}),"gpt-5","a saved choice still wins over the default");
  // Muse Code names muse-spark-1.2 itself (Meta's choice for its CLI), shown as the harness gives it.
  assert.equal(landingModel(["muse-wonder-1.0","muse-spark-1.3","muse-spark-1.2"],{catalogDefault:"muse-spark-1.2"}),"muse-spark-1.2");
  assert.equal(landingModel(["claude-opus-5","claude-sonnet-5"],{}),"claude-opus-5","a harness catalog without a default lands on its first model, as before");
  assert.equal(landingModel(["a","b"],{catalogDefault:"c"}),"a","a default the catalog does not list is not landed on");
});

test("a provider's models are offered newest first: a model's versions highest first, its families in the provider's order",()=>{
  const rows=META.map(id=>({id,object:"model",created:1777000000,owned_by:"meta"}));
  assert.deepEqual(newestModelsFirst(META,rows),["muse-spark-1.3","muse-spark-1.2","muse-spark-1.1","muse-spark-1.3-contributor","muse-wonder-1.0"]);
  // The provider's own order of families stands when it dates none of them, whatever order the catalog sorted the ids in.
  const listedOrder=["muse-wonder-1.0","muse-spark-1.2","muse-spark-1.3","muse-spark-1.3-contributor"].map(id=>({id}));
  assert.deepEqual(newestModelsFirst([...listedOrder.map(row=>row.id)].sort(),listedOrder),["muse-wonder-1.0","muse-spark-1.3","muse-spark-1.2","muse-spark-1.3-contributor"]);
  // Numbers compare as numbers (1.10 is after 1.9, and 2 after both), and only ids that differ in nothing but their version are one
  // family, however many numbers the version has.
  assert.deepEqual(newestModelsFirst(["muse-spark-1.9","muse-spark-1.10","muse-spark-2"]),["muse-spark-2","muse-spark-1.10","muse-spark-1.9"]);
  assert.deepEqual(newestModelsFirst(["model-a","model-b"]),["model-a","model-b"],"names without numbers keep the provider's order");
});

test("families the provider dates go newest first, and every model listed is offered once",()=>{
  const ids=["grok-4.5","grok-4.7","latest","zeta-1"];
  const rows=[{id:"grok-4.7",created:1776556800},{id:"grok-4.5",created:1770000000},{id:"latest",created:1776556800},{id:"zeta-1",created:1779000000}];
  assert.deepEqual(newestModelsFirst(ids,rows),["zeta-1","grok-4.7","grok-4.5","latest"],"zeta is the newest family; grok and latest tie and keep the provider's order");
  // A model the rows do not list (a custom model added in Settings) keeps its place after them.
  assert.deepEqual(newestModelsFirst(["b-2","a-1","custom-x"],[{id:"a-1"},{id:"b-2"}]),["a-1","b-2","custom-x"]);
  assert.deepEqual(newestModelsFirst([],[]),[]);
  assert.deepEqual(newestModelsFirst(undefined),[]);
  const many=["m-1","m-3","m-2","n","o-1.0","o-1.1"];
  assert.deepEqual([...newestModelsFirst(many)].sort(),[...many].sort());
});

// Anthropic's /v1/models as Trebell Native lists it for a key (the tour's list): its rows date each model with created_at, an ISO
// date, not a created number, and a model's versions are written with one number (claude-opus-5), two (claude-opus-5-5) or a date
// after them (claude-opus-4-5-20251101). Each model is one family, its newest version first, and the families go newest first.
test("Anthropic's models are offered one family per model, each family's newest version first, the newest family first",()=>{
  const dated=[["claude-haiku-5-5","2026-10-01T00:00:00Z"],["claude-sonnet-5-5","2026-09-20T00:00:00Z"],["claude-opus-5-5","2026-09-10T00:00:00Z"],["claude-fable-5-1","2026-08-01T00:00:00Z"],["claude-opus-5","2026-06-01T00:00:00Z"],["claude-sonnet-5","2026-06-01T00:00:00Z"],["claude-fable-5","2026-05-01T00:00:00Z"],["claude-opus-4-8","2026-03-01T00:00:00Z"],["claude-opus-4-7","2026-01-01T00:00:00Z"],["claude-sonnet-4-6","2025-12-01T00:00:00Z"],["claude-opus-4-6","2025-12-01T00:00:00Z"],["claude-opus-4-5-20251101","2025-11-01T00:00:00Z"],["claude-haiku-4-5-20251001","2025-10-01T00:00:00Z"]];
  const rows=dated.map(([id,created_at])=>({type:"model",id,display_name:id,created_at})),ids=rows.map(row=>row.id).sort();
  assert.deepEqual(newestModelsFirst(ids,rows),[
    "claude-haiku-5-5","claude-haiku-4-5-20251001",
    "claude-sonnet-5-5","claude-sonnet-5","claude-sonnet-4-6",
    "claude-opus-5-5","claude-opus-5","claude-opus-4-8","claude-opus-4-7","claude-opus-4-6","claude-opus-4-5-20251101",
    "claude-fable-5-1","claude-fable-5",
  ]);
  // Undated, the families keep Anthropic's own order (newest first as it lists them) and each family's versions still go highest first.
  assert.deepEqual(newestModelsFirst(ids,rows.map(({id})=>({id}))).slice(0,3),["claude-haiku-5-5","claude-haiku-4-5-20251001","claude-sonnet-5-5"]);
  // A date that does not parse dates nothing: that row keeps the provider's place.
  assert.deepEqual(newestModelsFirst(["b-1","a-1"],[{id:"a-1",created_at:"not a date"},{id:"b-1",created_at:"2026-01-01T00:00:00Z"}]),["b-1","a-1"]);
});

// Anthropic's first versions of a model carry only a date after the model's number (claude-opus-4-20250514 is Opus 4, May 2025), so
// the date is no version number: Opus 4 comes after 4.1 and 4.5, Sonnet 4 after 4.5 and 4.6. Two ids of one version (claude-3-5-sonnet
// of June and of October) go by their dates, the newest first, also where the provider dates neither.
test("a date that ends a model's id is not read as a version: Sonnet 4 and Opus 4 come after their later versions",()=>{
  const dated=[["claude-sonnet-5","2026-06-01T00:00:00Z"],["claude-sonnet-4-6","2026-02-17T00:00:00Z"],["claude-opus-4-5-20251101","2025-11-01T00:00:00Z"],["claude-sonnet-4-5-20250929","2025-09-29T00:00:00Z"],["claude-opus-4-1-20250805","2025-08-05T00:00:00Z"],["claude-opus-4-20250514","2025-05-14T00:00:00Z"],["claude-sonnet-4-20250514","2025-05-14T00:00:00Z"]];
  const rows=dated.map(([id,created_at])=>({type:"model",id,display_name:id,created_at})),ids=rows.map(row=>row.id).sort();
  assert.deepEqual(newestModelsFirst(ids,rows),[
    "claude-sonnet-5","claude-sonnet-4-6","claude-sonnet-4-5-20250929","claude-sonnet-4-20250514",
    "claude-opus-4-5-20251101","claude-opus-4-1-20250805","claude-opus-4-20250514",
  ]);
  assert.deepEqual(newestModelsFirst(ids,rows.map(({id})=>({id}))),[
    "claude-sonnet-5","claude-sonnet-4-6","claude-sonnet-4-5-20250929","claude-sonnet-4-20250514",
    "claude-opus-4-5-20251101","claude-opus-4-1-20250805","claude-opus-4-20250514",
  ],"undated rows give the same order within each family");
  assert.deepEqual(newestModelsFirst(["claude-3-5-sonnet-20240620","claude-3-5-sonnet-20241022","claude-3-7-sonnet-20250219"]),["claude-3-7-sonnet-20250219","claude-3-5-sonnet-20241022","claude-3-5-sonnet-20240620"]);
});
