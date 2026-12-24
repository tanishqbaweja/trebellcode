// What About is told when something is wrong (docs/ui-spec/09-settings.md SETTINGS-REPORT-01), through the GUI server's own routes. The harness
// programs are stood in for, and the errors are those an earlier run of Trebell wrote down.
import test from "node:test";
import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm } from "node:fs/promises";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { EventJournal } from "../src/event-journal.mjs";
import { createGuiServer, offlineE2eFetch } from "../src/gui-server.mjs";
import { aboutFacts, aboutHealth } from "../src/ui-protocol/index.mjs";
import { harnessPrograms, ranOut, said } from "./fixtures/harness-programs.mjs";

async function freePort(){const server=createServer();await new Promise((resolve,reject)=>server.listen(0,"127.0.0.1",resolve).once("error",reject));const {port}=server.address();await new Promise(resolve=>server.close(resolve));return port}
const KEY="sk-ant-api03-"+"abcdefghij0123456789".repeat(3);
async function world(t,{answers={},errors=[]}={}){
  const root=await mkdtemp(join(tmpdir(),"trebell-about-")),home=join(root,"home"),empty=join(root,"empty"),project=join(root,"acme-web");for(const folder of [home,empty,project])await mkdir(folder,{recursive:true});
  const env={...Object.fromEntries(Object.entries(process.env).filter(([name])=>name.toUpperCase()!=="PATH")),PATH:empty,TREBELL_HOME:home,TREBELL_HISTORY_DISABLE_CLAUDE:"1",TREBELL_E2E_OFFLINE:"1"};delete env.CLAUDE_CONFIG_DIR;
  const journal=new EventJournal(env);for(const [runtime,message] of errors)journal.record({runtime,provider:runtime+"-default",threadId:"t-1",turnId:"u-1",category:"runtime",name:"error",status:"failed",data:{message}});journal.close();
  const {ran,run}=harnessPrograms(answers),gui=await createGuiServer({port:await freePort(),appPort:await freePort(),mock:true,mockAgentRelay:true,env,fetchFn:offlineE2eFetch(),harnessRun:run});
  t.after(async()=>{await gui.close();await rm(root,{recursive:true,force:true,maxRetries:20,retryDelay:100})});
  const api=async(path,body)=>{const response=await fetch(gui.url+path,body===undefined?{}:{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(body)});return response.json()};
  await api("/api/projects",{path:project,environmentId:null});
  const checked=(schema,answer)=>{const read=schema.safeParse(answer);assert.equal(read.success,true,JSON.stringify(read.error?.issues));return answer};
  return {ran,answers,api,health:async(fresh=false)=>checked(aboutHealth,await api("/api/about/health"+(fresh?"?fresh=1":""))),facts:async()=>checked(aboutFacts,await api("/api/about/facts"))};
}
const claude={"claude --version":said("2.1.330 (Claude Code)"),"claude auth":said('{"loggedIn":true}')},named=answer=>Object.fromEntries(answer.harnesses.map(entry=>[entry.harness,entry]));

test("SETTINGS-REPORT-01 a: the facts say what runs here and what went wrong last, and nothing of whose it is",async t=>{
  const w=await world(t,{answers:claude,errors:[["claude",`Could not open C:\\Users\\ada\\clients\\acme\\db.ts for ada@example.com with ${KEY}`],["native","The project acme-web is too large"],["claude","API Error: 529 Overloaded"]]});
  await w.health(true);const facts=await w.facts();assert.deepEqual(facts.harnesses.map(({harness,state})=>[harness,state]),[["native",facts.harnesses[0].state],["claude","ready"]]);assert.equal(facts.harnesses[1].version,"2.1.330 (Claude Code)");
  assert.deepEqual(facts.errors.map(({from,text})=>[from,text.replace(/with .*/,"with")]),[["claude","Could not open (path) for (address) with"],["native","The project (name) is too large"],["claude","API Error: 529 Overloaded"]]);
  const text=JSON.stringify(facts);for(const left of ["ada","acme",KEY.slice(0,24)])assert.equal(text.includes(left),false,left);assert.match(facts.os.version,/\d/);
});

test("SETTINGS-REPORT-01 c, d and f, LEDGER-SET-11, LEDGER-SET-29: no harness is started before Refresh or reads as anything it is not, and each shows its own failed turns, from before a restart too",async t=>{
  const w=await world(t,{answers:claude,errors:[["claude","API Error: 529 Overloaded"],["cursor","Not here"],["native",`No answer for ${KEY}`]]});
  const first=await w.health();assert.deepEqual([first.harnesses.map(({harness})=>harness),w.ran.length],[["native"],0]);assert.equal(named(first).native.lines[0].text.includes(KEY.slice(0,24)),false);
  const {harnesses,provider,trebell}=await w.health(true);assert.deepEqual(harnesses.map(({harness,state})=>[harness,state]),[["native",harnesses[0].state],["claude","ready"]],"one that is not installed is not listed");
  const {lines,record,pid,checkedAtMs}=named({harnesses}).claude;assert.deepEqual([lines.map(({from,text})=>[from,text]),pid,typeof checkedAtMs],[[["turn","API Error: 529 Overloaded"]],null,"number"]);assert.match(record,/[\\/]projects$/);
  assert.deepEqual([provider.id,provider.key===null,Array.isArray(trebell)],["openai",provider.state==="no-key",true]);
});

test("SETTINGS-REPORT-01 e: a harness that does not answer a refresh keeps its lines and says why",async t=>{
  const w=await world(t,{answers:{...claude},errors:[["claude","API Error: 529 Overloaded"]]});assert.equal(named(await w.health(true)).claude.state,"ready");
  w.answers["claude --version"]=ranOut;const after=named(await w.health(true)).claude;assert.deepEqual([after.state,after.why,after.lines.length],["not-answering","timed-out",1]);
});
