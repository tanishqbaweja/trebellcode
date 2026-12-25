// Who writes commit messages and pull request texts (docs/ui-spec/19-providers.md PROVIDER-TEXTS-01, S3-63), and what new threads start with as the
// server keeps it (PROVIDER-START-01, S3-62). The providers and the programs on this computer are the test's own.
import test from "node:test";
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { appendFile } from "node:fs/promises";
import { createServer } from "node:http";
import { join } from "node:path";
import { promisify } from "node:util";
import { NEW_SETTINGS } from "../src/new-settings.mjs";
import { createShortTexts, localAddress } from "../src/short-texts.mjs";
import { TrebellStateStore } from "../src/trebell-state.mjs";
import { shortTextsResult } from "../src/ui-protocol/index.mjs";
import { providerStandIn, providerWorld } from "./fixtures/provider-stand-in.mjs";

const LONG={timeout:60_000},run=promisify(execFile);
/** A program on this computer that speaks the interface most have. answer({path, body}): {status, json, to}, or a promise of it that may never end. */
async function program(t,answer=({path,body})=>path.endsWith("/models")?{json:{data:[{id:"local-small"},{id:"local-large"}]}}:{json:{choices:[{message:{content:`Written by ${body.model}`}}]}}){
  const asked=[],server=createServer(async(req,res)=>{
    let text="";for await(const part of req)text+=part;const call={path:req.url,method:req.method,headers:req.headers,body:text?JSON.parse(text):null};asked.push(call);
    const {status=200,json,to}=await answer(call);res.writeHead(status,{"content-type":"application/json",...(to?{location:to}:{})});res.end(json===undefined?"":JSON.stringify(json));
  });
  await new Promise(resolve=>server.listen(0,"127.0.0.1",resolve));t.after(()=>{server.closeAllConnections();server.close()});
  return {asked,server,address:`http://127.0.0.1:${server.address().port}/v1`};
}
/** The server with the stand-ins of the providers, whose requests to this computer go where they say, on a project with a change in it. */
async function world(t,options={}){
  const standIn=options.standIn??providerStandIn(),elsewhere=[];
  const w=await providerWorld(cleanup=>t.after(cleanup),{secrets:{openai:"openai-good"},...options,standIn:{...standIn,fetchFn:(url,init)=>{if(/^http:\/\/127\.0\.0\.1/.test(String(url)))return fetch(url,init);elsewhere.push(String(url));return standIn.fetchFn(url,init)}}});
  const git=(...args)=>run("git",["-c","user.name=T","-c","user.email=t@example.com",...args],{cwd:w.cwd,windowsHide:true});await git("init","-q");await git("add","-A");await git("commit","-qm","Start");await appendFile(join(w.cwd,"parser.js"),"export const line=2;\n");
  return {...w,standIn,elsewhere,commit:(more={})=>w.ask("/api/git/commit-message",{cwd:w.cwd,environmentId:null,...more}),turns:()=>standIn.asked.filter(({what})=>what==="turn")};
}

test("PROVIDER-TEXTS-01 e: only a program on this computer is taken, with no name, password or key in its address",()=>{
  for(const [typed,kept] of [["http://127.0.0.1:11434/v1/","http://127.0.0.1:11434/v1"],[" http://localhost:8080/v1","http://localhost:8080/v1"],["https://[::1]:9/","https://[::1]:9"]])assert.equal(localAddress(typed),kept);
  for(const typed of ["http://192.168.1.20:11434/v1","https://api.openai.com/v1","http://me:secret@127.0.0.1/v1","http://127.0.0.1/v1?key=abc","http://127.0.0.1.example.com/v1","ftp://127.0.0.1/","127.0.0.1:11434",""])assert.equal(localAddress(typed),null,typed);
});

test("PROVIDER-TEXTS-01 and PROVIDER-START-01 g: each setting takes what it says and refuses the rest by name, and a project can have its own, one of none too",()=>{
  const {shortTexts,newThread}=NEW_SETTINGS,luna={provider:"openai",model:"gpt-6-luna"},claude={harness:"claude",profile:"claude-default",provider:null,model:"opus"};
  assert.deepEqual([shortTexts.keep(luna),shortTexts.keep({address:"http://127.0.0.1:1/v1/",model:" small "}),shortTexts.keep(null)],[luna,{address:"http://127.0.0.1:1/v1",model:"small"},null]);
  assert.deepEqual([newThread.keep(claude),newThread.keep({harness:"native",provider:"anthropic",model:"claude-opus-5-5"}),newThread.keep({harness:"codex"}),newThread.keep(null)],[claude,{harness:"native",profile:null,provider:"anthropic",model:"claude-opus-5-5"},{harness:"codex",profile:null,provider:null,model:null},null]);
  for(const [entry,setting,wrong,words] of [[shortTexts,"shortTexts",{address:"http://10.0.0.1/v1",model:"m"},"shortTexts.address takes a program on this computer"],[shortTexts,"shortTexts",{provider:"elsewhere",model:"m"},"shortTexts.provider"],[shortTexts,"shortTexts",{provider:"openai"},"shortTexts.model"],[shortTexts,"shortTexts",{...luna,key:"x"},"shortTexts takes null"],
    [newThread,"newThread",{harness:"elsewhere"},"newThread.harness takes a harness Trebell Code knows."],[newThread,"newThread",{harness:"native",profile:"p"},"newThread.profile"],[newThread,"newThread",{harness:"claude",provider:"openai"},"newThread.provider"],[newThread,"newThread",{harness:"native",provider:"elsewhere"},"newThread.provider"],[newThread,"newThread",{harness:"claude",model:7},"newThread.model"],[newThread,"newThread","claude","newThread takes null"]])
    assert.throws(()=>entry.keep(wrong),error=>error.code==="setting-refused"&&error.setting===setting&&error.message.startsWith(words),words);
});

test("PROVIDER-TEXTS-01 c: a program's models are listed and one writes a few words, in one message that holds no key and no tool",async t=>{
  const one=await program(t),texts=createShortTexts({providers:null});
  assert.deepEqual(await texts.models(one.address),["local-small","local-large"]);const tried=await texts.test({address:one.address,model:"local-small"});assert.equal(tried.ok,true);assert.ok(tried.durationMs>=0);assert.equal(tried.model,"local-small");
  const {headers,body}=one.asked.at(-1);assert.deepEqual([body.model,body.stream,body.messages.map(({role})=>role),Object.keys(body).sort(),headers.authorization,headers["x-api-key"]],["local-small",false,["user"],["messages","model","stream"],undefined,undefined]);
});

test("PROVIDER-TEXTS-01 c: what a program cannot do is said by what it is: nothing there, no models, a refusal in its own words, a model it lacks, an empty answer, and one that sends the request on is not followed",async t=>{
  const texts=createShortTexts({providers:null}),code=async(address,model="m")=>{const {ok,code,reason}=await texts.test({address,model});assert.equal(ok,false);return [code,reason]};
  const gone=await program(t);await new Promise(resolve=>{gone.server.closeAllConnections();gone.server.close(resolve)});const [silent,why]=await code(gone.address);assert.equal(silent,"not-answering");assert.match(why,/ECONNREFUSED/);await assert.rejects(texts.models(gone.address),{code:"not-answering",words:"It did not answer."});
  const none=await program(t,()=>({json:{data:[]}}));await assert.rejects(texts.models(none.address),{code:"no-models",message:"It lists no models."});await assert.rejects(async()=>texts.models("http://10.0.0.1/v1"),{code:"not-here"});
  const strict=await program(t,({path})=>path.endsWith("/models")?{json:{data:[{id:"small"}]}}:{status:400,json:{error:{message:"the context is too long"}}});assert.deepEqual(await code(strict.address,"small"),["refused","the context is too long."]);assert.deepEqual(await code(strict.address,"large"),["no-model",null]);
  const empty=await program(t,()=>({json:{choices:[{message:{content:"  "}}]}}));assert.deepEqual(await code(empty.address),["empty",null]);
  const other=await program(t),sends=await program(t,()=>({status:307,to:other.address+"/chat/completions"}));assert.equal((await code(sends.address))[0],"refused");assert.deepEqual(other.asked,[]);
});

test("PROVIDER-TEXTS-01 a and f, USAGE-COUNT-01: a commit message for a Claude Code thread is written by the model picked for texts, in one request without tools at its lowest level, for the project it was picked for alone, and stands in the records as no turn",LONG,async t=>{
  const w=await world(t,{settings:{agentRuntime:"claude",agentRuntimeInstanceId:"claude-default"}}),luna={provider:"openai",model:"gpt-6-luna"},thread={harness:"claude",profile:"claude-default",provider:null,model:"opus"};
  const project=(await w.ask("/api/projects")).body.projects.find(({path})=>path===w.cwd),saved=await w.ask("/api/scoped-settings",{projectId:project.id,patch:{shortTexts:luna}});assert.deepEqual([saved.status,saved.body.effective.shortTexts],[200,luna]);
  const {status,body}=await w.commit(thread);assert.equal(status,200,JSON.stringify(body));assert.deepEqual([body.model,body.runtime,body.generatedWith,body.message],["gpt-6-luna","native","OpenAI API","Done."]);
  const [turn,...more]=w.turns();assert.deepEqual(more,[]);assert.equal(turn.provider,"openai");assert.deepEqual([turn.body.model,turn.body.reasoning?.effort,turn.body.tools??[]],["gpt-6-luna","none",[]]);
  const records=new TrebellStateStore({...process.env,TREBELL_HOME:w.home});t.after(()=>records.close());const [record]=records.usage({days:1}).records;assert.deepEqual([record.kind,record.provider,record.model,record.threadId,record.turnId],["text","openai","gpt-6-luna",null,null]);
  // Without the project's own the computer's counts, which is the harness in use.
  assert.equal((await w.ask("/api/scoped-settings",{projectId:project.id,patch:{},resetKeys:["shortTexts"]})).body.effective.shortTexts,null);assert.equal((await w.ask("/api/providers")).body.providers.find(({id})=>id==="openai").usedBy.shortTexts,false);
  await w.ask("/api/settings",{shortTexts:luna});assert.equal((await w.ask("/api/providers")).body.providers.find(({id})=>id==="openai").usedBy.shortTexts,true);
});

test("PROVIDER-TEXTS-01 d and g: when the picked writer cannot write, the answer says why and nobody writes in its place",LONG,async t=>{
  const w=await world(t),one=await program(t),picked={address:one.address,model:"local-small"};assert.equal((await w.ask("/api/settings",{shortTexts:picked})).status,200);
  const written=await w.commit();assert.deepEqual([written.status,written.body.message,written.body.runtime,written.body.generatedWith],[200,"Written by local-small","program","A program on this computer"]);assert.match(one.asked.at(-1).body.messages[0].content,/export const line=2/);
  await new Promise(resolve=>{one.server.closeAllConnections();one.server.close(resolve)});const silent=await w.commit();assert.deepEqual([silent.status,silent.body.code],[400,"not-answering"]);assert.match(silent.body.error,/^It did not answer\. .*ECONNREFUSED/);
  await w.ask("/api/settings",{shortTexts:{provider:"gemini",model:"gemini-3.7-flash"}});const keyless=await w.commit();assert.deepEqual([keyless.status,keyless.body.code,keyless.body.error],[400,"no-key","Google Gemini API has no API key."]);assert.deepEqual(w.turns(),[]);
});

test("PROVIDER-TEXTS-01 b, LEDGER-NATIVE-5: with the harness in use a thread's own provider and model write its text, and a request that names none has the active one with the classic's Git text model first",LONG,async t=>{
  const w=await world(t,{secrets:{openai:"openai-good",anthropic:"anthropic-good"}});
  const own=await w.commit({harness:"native",profile:null,provider:"anthropic",model:"claude-haiku-5-5"});assert.deepEqual([own.status,own.body.generatedWith,own.body.model],[200,"Anthropic API","claude-haiku-5-5"]);assert.equal(w.turns().at(-1).provider,"anthropic");
  await w.ask("/api/settings",{sourceControlTextModel:"gpt-6-sol"});const classic=await w.commit({model:"gpt-6-luna"});assert.deepEqual([classic.body.generatedWith,classic.body.model],["OpenAI API","gpt-6-sol"]);
  // The new UI names the thread's model, which is what the harness in use means there.
  assert.equal((await w.commit({harness:"native",profile:null,provider:"openai",model:"gpt-6-luna"})).body.model,"gpt-6-luna");
});

test("PROVIDER-TEXTS-01 c and e over the wire: a try lists the models, says how long a writer took or why it could not, and an address elsewhere is refused",LONG,async t=>{
  const w=await world(t),one=await program(t),texts=async body=>{const answer=await w.ask("/api/short-texts",body);shortTextsResult.parse(answer.body);return answer};
  assert.deepEqual((await texts({action:"models",address:one.address+"/"})).body,{models:["local-small","local-large"]});assert.equal((await texts({action:"test",shortTexts:{address:one.address,model:"local-large"}})).body.ok,true);
  assert.deepEqual((await texts({action:"test",shortTexts:{provider:"openai",model:"gpt-6-luna"}})).body.model,"gpt-6-luna");w.standIn.answers.openai=()=>w.standIn.json({error:{message:"You exceeded your quota",type:"insufficient_quota"}},429);
  const refused=(await texts({action:"test",shortTexts:{provider:"openai",model:"gpt-6-luna"}})).body;assert.deepEqual([refused.ok,refused.code],[false,"refused"]);assert.match(refused.reason,/You exceeded your quota/);
  const elsewhere=await texts({action:"models",address:"http://192.168.1.20:11434/v1"});assert.deepEqual([elsewhere.status,elsewhere.body.code],[400,"not-here"]);assert.equal((await w.ask("/api/settings")).body.shortTexts??null,null);
});

test("PROVIDER-START-01 g, SETTINGS-SAVE-01: a harness or a profile Trebell does not know is refused for the computer and for a project, and the value before stands",LONG,async t=>{
  const w=await world(t),good={harness:"codex",profile:"codex-default",provider:null,model:null};assert.equal((await w.ask("/api/settings",{newThread:good})).status,200);
  const project=(await w.ask("/api/projects")).body.projects.find(({path})=>path===w.cwd);
  for(const [newThread,error] of [[{harness:"elsewhere"},"newThread.harness takes a harness Trebell Code knows."],[{harness:"codex",profile:"claude-default"},"newThread.profile takes a profile of that harness, or null."],[{harness:"codex",profile:"gone"},"newThread.profile takes a profile of that harness, or null."]])
    for(const answer of [await w.ask("/api/settings",{newThread}),await w.ask("/api/scoped-settings",{projectId:project.id,patch:{newThread}})])assert.deepEqual([answer.status,answer.body],[400,{error,code:"setting-refused",setting:"newThread"}]);
  assert.deepEqual((await w.ask("/api/settings")).body.newThread,good);const own=(await w.ask("/api/scoped-settings",{projectId:project.id,patch:{newThread:null}})).body;assert.deepEqual([own.overrides.newThread,own.effective.newThread,own.defaults.newThread],[null,null,good]);
});
