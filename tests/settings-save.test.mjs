// How a setting is saved (docs/ui-spec/09-settings.md SETTINGS-SAVE-01, S3-10): the new UI's own values one by one, a value a setting
// cannot take refused with nothing of its request kept, a file that cannot be written leaving every value as saved, and a project whose
// settings change not counting as opened.
import test from "node:test";
import assert from "node:assert/strict";
import { mkdir, mkdtemp, readFile, rm } from "node:fs/promises";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createGuiServer, offlineE2eFetch } from "../src/gui-server.mjs";
import { TrebellStateStore } from "../src/trebell-state.mjs";

async function freePort(){const server=createServer();await new Promise((resolve,reject)=>server.listen(0,"127.0.0.1",resolve).once("error",reject));const {port}=server.address();await new Promise(resolve=>server.close(resolve));return port}
async function world(t){
  const home=await mkdtemp(join(tmpdir(),"trebell-settings-save-")),env={...process.env,TREBELL_HOME:home,TREBELL_HISTORY_DISABLE_CLAUDE:"1"};delete env.CLAUDE_CONFIG_DIR;
  // What uses the folder closes before it goes.
  const open=[];t.after(async()=>{for(const item of open)await item.close();await rm(home,{recursive:true,force:true,maxRetries:20,retryDelay:100})});
  return {env,file:join(home,"ui-state.json"),state:()=>{const state=new TrebellStateStore(env);open.push(state);return state},gui:async()=>{const gui=await createGuiServer({port:await freePort(),appPort:await freePort(),mock:true,env,fetchFn:offlineE2eFetch()});open.push(gui);return gui}};
}
const stored=async file=>JSON.parse(await readFile(file,"utf8")).settings;

test("SETTINGS-SAVE-01 a: the new UI's own values are saved one key at a time, and null takes one away",async t=>{
  const w=await world(t),{file}=w,state=w.state();
  assert.deepEqual(state.updateSettings({nextUi:{clock:"24h",density:"compact"}}).nextUi,{clock:"24h",density:"compact"});
  assert.deepEqual(state.updateSettings({nextUi:{clock:null}}).nextUi,{density:"compact"});
  // A key that holds several values goes whole.
  state.updateSettings({nextUi:{askFirst:{archive:true,unpin:true}}});
  assert.deepEqual(state.updateSettings({nextUi:{askFirst:{archive:true}}}).nextUi,{density:"compact",askFirst:{archive:true}});
  assert.deepEqual((await stored(file)).nextUi,{density:"compact",askFirst:{archive:true}});
});

test("SETTINGS-SAVE-01: a value a setting cannot take is refused with what it takes, and nothing of that request is kept",async t=>{
  const state=(await world(t)).state();
  const before=state.settings();
  for(const nextUi of [3,"dark",[],null,{"":1},{"a b":1},JSON.parse('{"__proto__":{"x":1}}'),{Clock:"24h"}]){
    assert.throws(()=>state.updateSettings({followUpMode:"steer",nextUi}),error=>error.code==="setting-refused"&&error.setting==="nextUi"&&error.message==="nextUi takes an object of settings by their names.");
  }
  assert.deepEqual(state.settings(),before);assert.equal({}.x,undefined);
});

test("SETTINGS-SAVE-01: a settings file that cannot be written leaves every value as it was saved, and the route says so",async t=>{
  const w=await world(t),{file}=w,gui=await w.gui();
  const post=async patch=>{const response=await fetch(gui.url+"/api/settings",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(patch)});return [response.status,await response.json()]};
  assert.equal((await post({followUpMode:"steer",nextUi:{clock:"12h"}}))[0],200);
  // The file is written through one beside it, whose name a folder has now.
  await mkdir(file+".tmp");const [status,answer]=await post({followUpMode:"queue",nextUi:{clock:null}});
  assert.deepEqual([status,answer.code,typeof answer.error],[500,"setting-not-saved","string"]);
  const read=await (await fetch(gui.url+"/api/settings")).json();assert.deepEqual([read.followUpMode,read.nextUi],["steer",{clock:"12h"}]);
  await rm(file+".tmp",{recursive:true});assert.equal((await post({followUpMode:"queue"}))[1].followUpMode,"queue");
  assert.deepEqual(await post({nextUi:7}),[400,{error:"nextUi takes an object of settings by their names.",code:"setting-refused",setting:"nextUi"}]);
  assert.equal((await stored(file)).followUpMode,"queue");
});

test("SETTINGS-SAVE-01 f: a project whose own access level changes has not been opened by that",async t=>{
  const state=(await world(t)).state();
  state.touchProject("/work/parser");await new Promise(resolve=>setTimeout(resolve,5));state.touchProject("/work/site");
  const {lastOpenedAt}=state.project("/work/parser");await new Promise(resolve=>setTimeout(resolve,5));
  const {project,effective}=state.updateProjectSettings("/work/parser",null,{defaultPermissionMode:"full"});
  assert.deepEqual([project.lastOpenedAt,effective.defaultPermissionMode],[lastOpenedAt,"full"]);
  assert.deepEqual(state.projects().map(item=>item.path),["/work/site","/work/parser"]);
  state.touchProject("/work/parser");assert.equal(state.projects()[0].path,"/work/parser","opening it still counts");
});
