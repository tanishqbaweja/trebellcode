// What a look for a new version answers (docs/ui-spec/09-settings.md SETTINGS-ABOUT-01, S3-18), from releases as GitHub lists them.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createReleaseCheck, whatIsNew } from "../src/release-notes.mjs";

const DAY=24*60*60_000,NOW=Date.parse("2026-12-25T12:00:00Z");
const release=(version,body,{days=1,...more}={})=>({tag_name:"v"+version,html_url:"https://example.com/v"+version,name:"Trebell Code "+version,published_at:new Date(NOW-days*DAY).toISOString(),body,...more});
const answer=(body,status=200)=>new Response(JSON.stringify(body),{status});

test("SETTINGS-ABOUT-01: what is new is the first sentence of each entry of a release's own text, without its marks and without how to install it",()=>{
  assert.deepEqual(whatIsNew(readFileSync(new URL("../docs/releases/v2.1.6.md",import.meta.url),"utf8")),[
    "Speed, Standard or Fast, on Anthropic and OpenAI.",
    "When Anthropic's fast mode is busy, Native waits for the time Anthropic gives and tries again at fast speed, instead of switching to standard speed without telling you.",
    "Each turn records which speed Anthropic actually used.",
    "Some of this is in the code that Trebell's benchmark runs share with the app, so the Native you download is still the Native the benchmarks run.",
  ]);
  assert.deepEqual(whatIsNew("Intro.\r\n\r\n* Runs `npm test` in [the panel](https://x.y), *at once*. More.\r\n  goes on\r\n+ No full stop\n\n## Install and update\n- Download it.\n## Fixes\n- Version 2.1.6 starts. Really."),["Runs npm test in the panel, at once.","No full stop","Version 2.1.6 starts."]);
  assert.equal(whatIsNew(Array.from({length:20},(_,at)=>`- Entry ${at}.`).join("\n")).length,8);for(const nothing of [null,"","No list here."])assert.deepEqual(whatIsNew(nothing),[]);
});

test("SETTINGS-ABOUT-01 b: versions above the person's come newest first with what is new in each, and drafts, trials and what is older than a year are left out",async()=>{
  const check=createReleaseCheck({current:"2.1.6",now:()=>NOW,fetchImpl:async()=>answer([release("2.2.0","- Settings."),release("2.10.0","- Usage."),release("2.1.6","- Speed.\n- More."),release("2.1.5","- Old."),release("3.0.0","- Draft.",{draft:true}),release("2.11.0","- Trial.",{prerelease:true}),release("2.2.1","- Long ago.",{days:400}),{tag_name:"nightly"}])});
  const {current,latest,url,name,checkedAtMs,yours,newer}=await check();
  assert.deepEqual({current,latest,url,name,checkedAtMs,yours},{current:"2.1.6",latest:"v2.10.0",url:"https://example.com/v2.10.0",name:"Trebell Code 2.10.0",checkedAtMs:NOW,yours:["Speed.","More."]});
  assert.deepEqual(newer,[{version:"2.10.0",url:"https://example.com/v2.10.0",items:["Usage."]},{version:"2.2.0",url:"https://example.com/v2.2.0",items:["Settings."]}]);
});

test("SETTINGS-ABOUT-01 c and f: an answer is kept for an hour, a person's own look asks again after a minute, looks at once share one, and a refusal says why and is not kept",async()=>{
  let now=NOW,asked=0,fails=null;const check=createReleaseCheck({current:"2.1.6",now:()=>now,fetchImpl:async()=>{asked++;if(fails)return fails;return answer([release("2.2.0","- Settings.")])}});
  await Promise.all([check(),check({fresh:true})]);assert.equal(asked,1);now+=30_000;await check({fresh:true});now+=29*60_000;await check();assert.equal(asked,1);await check({fresh:true});assert.equal(asked,2);now+=61*60_000;await check();assert.equal(asked,3);
  now+=61*60_000;fails=answer({message:"API rate limit exceeded"},403);await assert.rejects(check(),{message:"GitHub release check failed (403): API rate limit exceeded",answered:true});fails=null;assert.equal((await check()).latest,"v2.2.0");assert.equal(asked,5);
});
