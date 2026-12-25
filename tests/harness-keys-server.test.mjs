// What a harness runs on, on the whole server (docs/ui-spec/17-harnesses.md HARNESS-KEY-01, HARNESS-KEPT-01): its own sign-in, or the one key of its maker
// that Trebell Native uses too. The harnesses and the providers are stood in for, and every key is made up.
import test from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import { codexWorld, until } from "./fixtures/codex-world.mjs";
import { npmBin } from "./fixtures/harness-computer.mjs";
import { providerStandIn } from "./fixtures/provider-stand-in.mjs";
import { onCleanup } from "./fixtures/scripted-acp.mjs";
import { signInPrograms } from "./fixtures/sign-in-programs.mjs";

const KEYS=["ANTHROPIC_API_KEY","GEMINI_API_KEY","GOOGLE_API_KEY","META_API_KEY","OPENAI_API_KEY","XAI_API_KEY"];
async function world(t,{scenario={},accounts={},settings={},variables={}}={}){
  // No key of the computer the test runs on counts, only the variables the test names.
  const kept=Object.fromEntries(KEYS.map(name=>[name,process.env[name]]));for(const name of KEYS)delete process.env[name];Object.assign(process.env,variables);
  t.after(()=>{for(const [name,value] of Object.entries(kept))if(value===undefined)delete process.env[name];else process.env[name]=value});
  const standIn=providerStandIn({keys:{xai:["xai-saved"]}}),w=await codexWorld(step=>onCleanup(t,step),scenario,{npm:["claude","grok"],settings,options:{fetchFn:standIn.fetchFn}});
  const programs=await signInPrograms({bin:npmBin(join(w.root,"npm")),root:w.root,accounts});Object.assign(w.programs.answers,programs.answers);
  const status=async kind=>(await w.api("/api/agent-runtimes?as=known")).statuses.find(({id})=>id===kind+"-default"),instance=async kind=>(await w.api("/api/agent-runtimes?as=known")).instances.find(({id})=>id===kind+"-default");
  const reads=(kind,...states)=>until(async()=>{const now=await status(kind);return !now.checking&&states.includes(now.state)&&now},`${kind} to read ${states}`);
  const runsOn=(kind,method)=>w.api("/api/agent-runtime-auth",{action:"method",instanceId:kind+"-default",method,apply:"next-message"}),key=(provider,apiKey)=>w.api("/api/providers",{provider,apiKey,select:false,apply:"next-message",answer:"native"});
  return Object.assign(w,{standIn,status,instance,reads,runsOn,key});
}
const texts=async folder=>{const all=[];for(const entry of await readdir(folder,{withFileTypes:true,recursive:true}).catch(()=>[]))if(entry.isFile())all.push(await readFile(join(entry.parentPath,entry.name),"latin1").catch(()=>""));return all.join("\n")};

test("HARNESS-KEY-01 a, LEDGER-HARN-8, LEDGER-HARN-12 and P-285: a harness set to an API key with none saved reads No API key and never falls back to its sign-in, reads Ready once one is saved, for Trebell Native too, and goes back to its own sign-in",{timeout:90_000},async t=>{
  const w=await world(t,{accounts:{claude:{email:"ada@example.com",plan:"max"}}}),window=await w.open();await w.reads("claude","ready");assert.equal((await w.status("claude")).account.by,"sign-in");
  const picked=await w.runsOn("claude","api-key");assert.deepEqual([picked.method,picked.status.state,picked.status.account],["api-key","no-key",null]);assert.equal((await w.instance("claude")).signIn.method,"api-key");
  assert.equal((await w.api("/api/providers")).providers.find(({id})=>id==="anthropic").hasKey,false);assert.equal((await w.key("anthropic","anthropic-good")).provider.hasKey,true);
  assert.deepEqual((await w.reads("claude","ready")).account,{by:"key",label:"anthropic",address:null,organization:null});
  // Every window hears of both, and none is told of a state in between that is none.
  const told=()=>window.frames.filter(frame=>frame.method==="trebell/harness/changed"&&frame.params.status?.id==="claude-default").map(frame=>frame.params.status.state);await until(()=>told().at(-1)==="ready","the window to hear of it");assert.equal(told().includes("signed-out"),false,told().join(" "));
  const back=await w.runsOn("claude","sign-in");assert.deepEqual([back.status.state,back.status.account.label],["ready","Claude Max"]);
  // The harness's own files hold nothing of the key, which stands in Trebell Code's own store alone.
  assert.doesNotMatch(await texts(join(w.root,"codex-home")),/anthropic-good/);assert.match(await texts(w.home),/anthropic-good/);assert.doesNotMatch(JSON.stringify(window.frames),/anthropic-good/);
});

test("HARNESS-KEY-01, HARNESS-KEPT-01 and P-285: Codex picked to run on a key leaves the turn that runs to its end, the next message goes to a Codex signed in with the key in a folder of its own, and the person's sign-in stays for when it goes back",{timeout:120_000},async t=>{
  const w=await world(t,{scenario:{scripts:{"Check parser.js":[{say:"Reading it."},{wait:"go"},{say:"Checked."}]}}}),window=await w.open();await w.reads("codex","ready");assert.equal((await w.key("openai","openai-good")).provider.hasKey,true);
  const first=await w.send(window,w.draft("one",w.project));assert.equal(first.error,undefined,JSON.stringify(first.error));assert.equal((await w.runsOn("codex","api-key")).method,"api-key");
  await w.release("go");assert.equal((await w.ended(window,first.turnId)).status,"completed","it ends as it began");
  const next=await w.send(window,w.draft("two",{threadId:first.threadId},{text:"And now?"}));assert.equal(next.error,undefined,JSON.stringify(next.error));assert.equal((await w.ended(window,next.turnId)).status,"completed");
  const [before,after]=await w.requests("turn/start");assert.notEqual(before.pid,after.pid);assert.notEqual(before.home,after.home);assert.match(after.home,/codex-api-key-homes/);assert.match(await readFile(join(w.root,"logins.log"),"utf8"),/^login$/m);
  assert.equal(existsSync(join(w.root,"signins.log")),false,"nothing was signed out of the person's own folder");for(const folder of ["codex-home","threads"])assert.doesNotMatch(await texts(join(w.root,folder)),/openai-good/);assert.doesNotMatch(await readFile(join(w.root,"requests.log"),"utf8"),/openai-good/);
  assert.equal((await w.runsOn("codex","sign-in")).status.account.label,"ChatGPT Pro 200");const third=await w.send(window,w.draft("three",{threadId:first.threadId},{text:"And again?"}));assert.equal(third.error,undefined,JSON.stringify(third.error));assert.equal((await w.requests("turn/start")).at(-1).home,before.home);
});

test("HARNESS-KEY-01 b, c, LEDGER-HARN-9, LEDGER-HARN-10: a key from a variable is named by it, one its provider refuses reads so with the provider's words, and a removed one takes the harness's messages at once in every window",{timeout:90_000},async t=>{
  const w=await world(t,{variables:{XAI_API_KEY:"xai-good"}}),window=await w.open();await w.runsOn("grok","api-key");assert.equal((await w.reads("grok","ready")).account.label,"xai");
  const xai=async()=>(await w.api("/api/providers")).providers.find(({id})=>id==="xai"),stands=async()=>{const {hasKey,keySource,keyVariable}=await xai();return [hasKey,keySource,keyVariable]};assert.deepEqual(await stands(),[true,"environment","XAI_API_KEY"]);
  assert.match((await w.key("xai","")).error,/cannot remove it/);assert.equal((await w.key("xai","xai-saved")).provider.hasKey,true);assert.deepEqual(await stands(),[true,"settings",null],"one that is saved here takes its place");
  // The provider takes the key no more: asked again, it says so, and so does each harness on the key.
  w.standIn.answers.xai=({what})=>what==="list"?w.standIn.json({error:"This key was turned off"},401):null;await w.api("/api/providers",{provider:"xai",test:true,select:false,answer:"native"});
  const refused=await w.reads("grok","key-refused");assert.match(refused.said,/turned off/);assert.equal(refused.account.label,"xai");w.standIn.answers.xai=null;
  // Once it goes the variable's counts again. One with nothing behind it leaves the harness without a key, at once and in every window.
  await w.key("xai","");assert.deepEqual(await stands(),[true,"environment","XAI_API_KEY"]);await w.reads("grok","ready");
  await w.runsOn("claude","api-key");await w.key("anthropic","anthropic-good");await w.reads("claude","ready");const from=window.frames.length;await w.key("anthropic","");assert.equal((await w.status("claude")).state,"no-key");
  await until(()=>window.frames.slice(from).some(frame=>frame.method==="trebell/harness/changed"&&frame.params.status?.id==="claude-default"&&frame.params.status.state==="no-key"),"the window to hear of it");
});
