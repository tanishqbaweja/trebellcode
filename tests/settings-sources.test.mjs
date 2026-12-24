// Where the values of Trebell's settings come from (docs/ui-spec/09-settings.md SETTINGS-SOURCE-01, SETTINGS-CHANGED-01, S3-11): what each came
// with, the systems and the projects with values of their own, and a project's value the file cannot take leaving the saved one in place.
import test from "node:test";
import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm } from "node:fs/promises";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createGuiServer, offlineE2eFetch } from "../src/gui-server.mjs";
import { settingsSources } from "../src/settings-sources.mjs";
import { TrebellStateStore } from "../src/trebell-state.mjs";
import { isOwn, SETTINGS } from "../ui-next/src/settings/table.ts";

async function freePort(){const server=createServer();await new Promise((resolve,reject)=>server.listen(0,"127.0.0.1",resolve).once("error",reject));const {port}=server.address();await new Promise(resolve=>server.close(resolve));return port}
async function world(t){
  const home=await mkdtemp(join(tmpdir(),"trebell-settings-sources-")),env={...process.env,TREBELL_HOME:home,TREBELL_HISTORY_DISABLE_CLAUDE:"1"};delete env.CLAUDE_CONFIG_DIR;
  // What uses the folder closes before it goes.
  const open=[];t.after(async()=>{for(const item of open)await item.close();await rm(home,{recursive:true,force:true,maxRetries:20,retryDelay:100})});
  const state=()=>{const state=new TrebellStateStore(env);open.push(state);return state};
  return {file:join(home,"ui-state.json"),state,gui:async()=>{const gui=await createGuiServer({port:await freePort(),appPort:await freePort(),mock:true,env,fetchFn:offlineE2eFetch()});open.push(gui);return gui}};
}

test("SETTINGS-SOURCE-01, SETTINGS-CHANGED-01: only the places with values of their own are named, a project's older fields count as its own, and what nobody sets is no setting",async t=>{
  const state=(await world(t)).state();
  assert.deepEqual([settingsSources(state).systems,settingsSources(state).environments,settingsSources(state).projects],[[],[],[]]);
  state.upsertEnvironment({id:"here",name:"This computer",type:"local"});state.upsertEnvironment({id:"old",name:"Old server",type:"ssh",enabled:false});state.upsertEnvironment({id:"wsl-ubuntu",name:"Ubuntu",type:"wsl",distro:"Ubuntu"});state.updateEnvironmentDefaults("wsl-ubuntu",{autoPull:true});
  for(const path of ["/work/parser","/work/site","/work/old"])state.touchProject(path);
  state.updateProjectSettings("/work/parser",null,{defaultPermissionMode:"full"});state.touchProject("/work/old",{permissionMode:"auto"});
  // A general value the person changed is not how it came, and a value equal to the general one is still the project's own.
  state.updateSettings({defaultPermissionMode:"full",activeProjectId:"p-1"});
  assert.deepEqual(settingsSources(state).systems,[{id:"wsl-ubuntu",name:"Ubuntu"}],"every system in use, whether it has values of its own or not");
  const {defaults,environments,projects}=settingsSources(state),id=path=>state.project(path).id;
  assert.deepEqual(environments,[{id:"wsl-ubuntu",name:"Ubuntu",overrides:{autoPull:true}}]);
  assert.deepEqual(projects.sort((a,b)=>a.name.localeCompare(b.name)),[{id:id("/work/old"),name:"old",environmentId:null,overrides:{defaultPermissionMode:"auto"}},{id:id("/work/parser"),name:"parser",environmentId:null,overrides:{defaultPermissionMode:"full"}}]);
  assert.deepEqual([defaults.defaultPermissionMode,defaults.followUpMode,defaults.nextUi],["supervised","queue",{}]);
  for(const name of ["activeEnvironmentId","activeProjectId","agentRuntime","agentRuntimeInstanceId","environmentDefaults","onboardingComplete","chatAccess"])assert.equal(Object.hasOwn(defaults,name),false,name);
  // Taken away, the value goes from the list, the older field with it.
  state.updateProjectSettings("/work/old",null,{},["defaultPermissionMode"]);state.updateEnvironmentDefaults("wsl-ubuntu",{},["autoPull"]);
  assert.deepEqual([settingsSources(state).environments,settingsSources(state).projects.map(project=>project.name)],[[],["parser"]]);
});

test("SETTINGS-ROW-01: every setting of the new UI's table comes with the value the server gives it",async t=>{
  const {defaults}=settingsSources((await world(t)).state());
  for(const setting of SETTINGS)if(!isOwn(setting))assert.deepEqual(setting.read(defaults),setting.came,setting.id);
});

test("SETTINGS-SAVE-01: a project's or a system's own value that cannot be written is not kept, and the route says so",async t=>{
  const w=await world(t),state=w.state();state.touchProject("/work/parser");state.upsertEnvironment({id:"wsl-ubuntu",name:"Ubuntu",type:"wsl",distro:"Ubuntu"});state.updateProjectSettings("/work/parser",null,{autoPull:true});
  const {id}=state.project("/work/parser"),gui=await w.gui();
  const post=async body=>{const response=await fetch(gui.url+"/api/scoped-settings",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(body)});return [response.status,await response.json()]};
  const sources=async()=>{const {environments,projects}=await (await fetch(gui.url+"/api/settings/sources")).json();return [environments,projects.map(project=>project.overrides)]};
  // The file is written through one beside it, whose name a folder has now.
  await mkdir(w.file+".tmp");
  for(const place of [{projectId:id},{environmentId:"wsl-ubuntu"}]){const [status,answer]=await post({...place,patch:{autoPull:false,defaultPermissionMode:"full"}});assert.deepEqual([status,answer.code],[500,"setting-not-saved"])}
  assert.deepEqual(await sources(),[[],[{autoPull:true}]]);
  await rm(w.file+".tmp",{recursive:true});assert.equal((await post({projectId:id,patch:{defaultPermissionMode:"full"},resetKeys:["autoPull"]}))[0],200);
  assert.deepEqual(await sources(),[[],[{defaultPermissionMode:"full"}]]);
});
