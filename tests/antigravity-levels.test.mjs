// The Thinking levels of Google's own Antigravity program, which it offers beside the model for the model a session is on (WIRE-ACP-02), and
// the access levels of Trebell's in the names that program has for them.
import test from "node:test";
import assert from "node:assert/strict";
import { antigravityModelCatalog, antigravityModelLevels, antigravitySeedCatalog } from "../src/acp-model-catalog.mjs";
import { AGY_PROGRAM } from "./fixtures/harness-world.mjs";
import { acpSession, scriptedAcp, select } from "./fixtures/scripted-acp.mjs";

const LEVELS={"gemini-4-carbon":[["low","medium","high"],"medium"],"claude-opus-5-6":[["none","low","medium","high","extra","max"],"high"],"gemini-3.8-flash-lite":null};
const optionsFor=model=>[select("mode","mode","default",["default","accept-edits","auto","plan"]),select("model","model",model,Object.keys(LEVELS)),...(LEVELS[model]?[select("thought_level","thought_level",LEVELS[model][1],LEVELS[model][0])]:[])];

test("WIRE-ACP-02, LEDGER-HARN-68: each Antigravity model lists its own Thinking levels and the one it starts with, read by putting a session on each, and a model without any lists none",async()=>{
  const asked=[],setup={sessionId:"probe",configOptions:optionsFor("gemini-4-carbon")};
  const known=await antigravityModelLevels({async setConfigOption(id,option,value){asked.push([id,option,value]);return {configOptions:optionsFor(value)}}},"probe",setup);
  assert.deepEqual(asked,[["probe","model","claude-opus-5-6"],["probe","model","gemini-3.8-flash-lite"]]);
  const rows=catalog=>catalog.metadata.map(({id,reasoningEfforts=null,defaultReasoningEffort=null})=>[id,reasoningEfforts,defaultReasoningEffort]);
  const all=[["gemini-4-carbon",["low","medium","high"],"medium"],["claude-opus-5-6",["none","low","medium","high","xhigh","max"],"high"],["gemini-3.8-flash-lite",null,null]];
  const catalog=antigravityModelCatalog(setup,known);assert.deepEqual(rows(catalog),all);
  // A session on a level the person picked says that one is current: it stays the pick, not the model's own.
  const picked={configOptions:optionsFor("claude-opus-5-6").map(option=>option.id==="thought_level"?{...option,currentValue:"max"}:option)};assert.deepEqual(rows(antigravityModelCatalog(picked,catalog.levels)),all);
  assert.deepEqual(rows(antigravityModelCatalog(setup)),[all[0],["claude-opus-5-6",null,null],all[2]],"before the others were read only the session's own model has its levels");
  assert.equal(antigravitySeedCatalog().metadata.some(row=>row.reasoningEfforts),false);
});

const sets=async fx=>(await fx.log()).filter(entry=>entry.method==="session/set_config_option").map(entry=>[entry.params.configId,entry.params.value]);
test("WIRE-ACP-02: a turn runs at the level picked for its model where the model has it, and goes back to the model's own when none is picked",{timeout:60_000},async t=>{
  const fx=await scriptedAcp(t,{initialize:AGY_PROGRAM,sessionNew:{configOptions:optionsFor("claude-opus-5-6")},prompts:[{},{},{},{}]}),{session}=acpSession(t,fx,{runtime:"antigravity"});
  await session.start({reasoningEffort:"xhigh"});const ask=async effort=>{session.setReasoningEffort(effort);await session.prompt([{type:"text",text:"Go"}]);return (await sets(fx)).splice(0)};
  assert.deepEqual(await ask("xhigh"),[["thought_level","extra"]]);assert.deepEqual((await ask("minimal")).slice(1),[["thought_level","high"]],"a level it does not have is no level");
  assert.deepEqual((await ask("low")).slice(2),[["thought_level","low"]]);assert.deepEqual((await ask(null)).slice(3),[["thought_level","high"]]);
});

const allow=[{optionId:"yes",name:"Allow",kind:"allow_once"},{optionId:"no",name:"Deny",kind:"reject_once"}];
test("WIRE-ACP-02, COMPOSER-ACCESS-01: Google's program runs each access level in its own mode for it, and what it still asks in its Auto mode goes to the person",{timeout:60_000},async t=>{
  for(const [level,mode,asks] of [["supervised",null,true],["edits","accept-edits",true],["auto","auto",true],["full","accept-edits",false],["read-only",null,false]]){
    const fx=await scriptedAcp(t,{initialize:AGY_PROGRAM,sessionNew:{configOptions:optionsFor("gemini-4-carbon")},prompts:[{steps:[{request:{method:"session/request_permission",params:{sessionId:"$sessionId",toolCall:{toolCallId:"run",title:"npm test",kind:"execute"},options:allow}}}]}]});
    let asked=0;const {session}=acpSession(t,fx,{runtime:"antigravity",permissionMode:level,onPermission:()=>{asked++;return "accept"}});await session.start();await session.prompt([{type:"text",text:"Test"}]);
    assert.deepEqual([(await sets(fx)).find(([id])=>id==="mode")?.[1]??null,asked>0],[mode,asks],level);
  }
});
