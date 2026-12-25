// What a thread of each harness gets of the person's MCP servers, and what it goes without (docs/ui-spec/18-connections.md CONNECT-REACH-01), with a scripted
// stand-in for each harness. What a harness was handed is read from the stand-in, and a client of the protocol's own package takes its place then: it calls
// the servers with nothing but that. Nothing outside this computer is reached.
import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readdir, readFile, rm } from "node:fs/promises";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import { Connections } from "../src/connection-service.mjs";
import { isMcpAddress } from "../src/mcp-address.mjs";
import { nativeMcpServersForSession } from "../src/mcp-registry.mjs";
import { NativeMcpBroker } from "../src/native-mcp-broker.mjs";
import { TrebellStateStore } from "../src/trebell-state.mjs";
import { frameIssues } from "../src/ui-protocol/index.mjs";
import { codexWorld } from "./fixtures/codex-world.mjs";
import { asking, harnessWorld } from "./fixtures/harness-world.mjs";
import { mcpWeb, programDoing } from "./fixtures/mcp-stand-ins.mjs";
import { providerStandIn, providerWorld } from "./fixtures/provider-stand-in.mjs";
import { onCleanup } from "./fixtures/scripted-acp.mjs";

const LONG={timeout:120_000},KEY="s3cret-docs-key",TOKEN="s3cret-files-token",ENDING=60;
const answered=async({sessionID,emit,reply})=>{await new Promise(resolve=>setTimeout(resolve,ENDING));emit({type:"session.text.delta",data:{sessionID,assistantMessageID:"msg_a1",ordinal:0,delta:"Checked."}});reply("Checked.","msg_a1");emit({type:"session.execution.succeeded",data:{sessionID}})};
const ADDS="PUT /api/experimental/mcp/",asList=servers=>Object.entries(servers??{}).map(([name,server])=>({name,...server}));
const listed=env=>Array.isArray(env)?Object.fromEntries(env.map(({name,value})=>[name,value])):env;
const acp=async world=>(await world.stand.fx.log()).filter(({method})=>["session/new","session/load","session/resume"].includes(method)).at(-1).params.mcpServers;
const local=({name,config})=>config.type==="remote"?{name,url:config.url}:{name,command:config.command[0],args:config.command.slice(1),env:config.environment};
// How each harness is played, and the servers its last session was handed. OpenCode 1 and 2 are told of each server by a call of its own.
const PLAYED={
  "Claude Code":["claude",{},async world=>asList(world.stand.calls.at(-1).log.filter(([what])=>what==="setMcpServers").at(-1)?.[1])],
  "OpenCode 1":["opencode",{},async world=>world.stand.fake.called("POST /mcp").map(({body})=>local(body))],
  "OpenCode 2":["opencode",{version:2,onPrompt:answered},async world=>[...new Map(world.stand.fake.calls.filter(({key})=>key.startsWith(ADDS)).map(({key,body})=>[key,local({name:decodeURIComponent(key.slice(ADDS.length)),config:body.config})])).values()]],
  "Muse Code":["muse",{},async world=>asList(((await world.stand.muse.frames("session/resume")).at(-1)??(await world.stand.muse.frames("session/start")).at(-1)).params.config?.mcpServers)],
  Cursor:["cursor",{},acp],"Grok Build":["grok",{},acp],Antigravity:["antigravity",{},acp],
};
// The harness's place, taken by a client that has only what the harness was handed: how many tools the server says it has, and what one of them answers.
async function uses({url,command,args,env}){
  const made=new Client({name:"a-harness",version:"1"});await made.connect(url?new StreamableHTTPClientTransport(new URL(url)):new StdioClientTransport({command,args,env:{...listed(env)},stderr:"ignore"}));
  try{return [(await made.listTools()).tools.length,(await made.callTool({name:"read",arguments:{}})).content[0].text]}finally{await made.close().catch(()=>{})}
}
async function reaching(t,name,script={}){
  const [kind,own,handed]=PLAYED[name],home=await mkdtemp(join(tmpdir(),"trebell-reach-")),env={TREBELL_HOME:home,DOCS_LEVEL:"2"},state=new TrebellStateStore({...process.env,CLAUDE_CONFIG_DIR:join(home,"none"),TREBELL_HOME:home});
  let base="";const server=createServer((req,res)=>{const {pathname}=new URL(req.url,"http://a");if(isMcpAddress(pathname))void connections.addresses.handle(req,res,pathname);else res.writeHead(404).end()});
  const connections=new Connections({state,env,base:()=>base,ask:async()=>({state:"works",why:null,facts:{},said:null,tools:2}),tell:params=>world?.relay.relay?.tell?.("connections","trebell/connection/changed",params)});
  await new Promise(resolve=>server.listen(0,"127.0.0.1",resolve));base=`http://127.0.0.1:${server.address().port}`;
  t.after(async()=>{connections.close();server.closeAllConnections();await new Promise(resolve=>server.close(resolve));state.close();await rm(home,{recursive:true,force:true,maxRetries:20,retryDelay:100})});
  const world=await harnessWorld(t,kind,{...own,...script,relayOptions:{connections}});
  const change=async body=>{const {status,value}=await connections.change(body);assert.equal(status,200,JSON.stringify(value));return value.server},web=async options=>{const stand=await mcpWeb(options);t.after(stand.close);return stand};
  const window=await world.open(asking([kind]));let threadId=null,sent=0;
  const send=async()=>{const {threadId:id,turnId}=await world.send(window,world.draft("m-"+ ++sent,threadId?{threadId}:world.project));threadId=id;return world.ended(window,turnId)};
  return {world,window,connections,change,web,send,handed:()=>handed(world),home,threadId:()=>threadId,lines:turn=>turn.items.filter(item=>item.type==="notice").map(({title,tone,without})=>[title,tone,without])};
}
async function holding(folder,text){
  const found=[];for(const entry of await readdir(folder,{recursive:true,withFileTypes:true}))if(entry.isFile()&&(await readFile(join(entry.parentPath,entry.name)).catch(()=>"")).includes(text))found.push(entry.name);return found;
}
const docsOf=(url,more={})=>({name:"docs",kind:"web",url,headers:[{name:"Authorization",value:"Bearer ${KEY}"}],variables:[{name:"KEY",from:"secret",value:KEY}],...more});
const filesOf=(...more)=>({name:"files",kind:"program",...programDoing("works",...more),variables:[{name:"FILES_TOKEN",from:"secret",value:TOKEN}]});

for(const name of Object.keys(PLAYED))test(`CONNECT-REACH-01 a and f: a ${name} thread gets a program and a web service of the list, both work with what it was handed, it never has their secrets, and what it had is no good once its session ends`,LONG,async t=>{
  const w=await reaching(t,name),docs=await w.web({bearer:KEY});await w.change({action:"add",server:docsOf(docs.url)});await w.change({action:"add",server:filesOf()});
  const turn=await w.send();assert.equal(turn.status,"completed");assert.deepEqual(w.lines(turn),[]);
  const handed=await w.handed();assert.deepEqual(handed.map(server=>server.name).sort(),["docs","files"]);
  docs.asked.length=0;const by=Object.fromEntries(handed.map(server=>[server.name,server]));
  assert.deepEqual([await uses(by.docs),await uses(by.files)],[[2,"called read"],[2,"called read"]]);
  assert.ok(docs.asked.length>0&&docs.asked.every(({headers})=>headers.authorization===`Bearer ${KEY}`),"the service gets the headers of its set-up");
  const ticket=/\/mcp\/([0-9a-f]{64})/.exec(JSON.stringify(by.docs))[1];assert.doesNotMatch(JSON.stringify(handed),new RegExp(`${KEY}|${TOKEN}`));
  // Nothing Trebell Code writes holds the ticket, and a secret is in the secrets' own file alone. A harness may write down what it was handed.
  assert.deepEqual([await holding(w.home,ticket),await holding(w.home,KEY)],[[],["connection-secrets.json"]]);assert.deepEqual([await holding(w.world.root,KEY),await holding(w.world.root,TOKEN)],[[],[]]);
  await w.world.relay.relay.reset();await assert.rejects(uses(by.docs),/not good any more|403|closed/i);
});

test("CONNECT-KEYS-01 a and b, LEDGER-SET-5: Claude Code, Cursor and Muse Code start a server with its secret and this computer's variables, and go without one that lacks a variable",LONG,async t=>{
  for(const name of ["Claude Code","Cursor","Muse Code"]){
    const w=await reaching(t,name),got=join(w.home,"got.json"),variables=[{name:"FILES_TOKEN",from:"secret",value:TOKEN},{name:"DOCS_LEVEL",from:"computer"},{name:"MODE",from:"value",value:"quick"}];
    await w.change({action:"add",server:{name:"files",kind:"program",...programDoing("writes",got,"--token=${FILES_TOKEN}"),variables}});await w.change({action:"add",server:{name:"lacks",kind:"program",command:"lacks-mcp",variables:[{name:"NOT_THERE",from:"computer"}]}});
    const turn=await w.send(),handed=await w.handed();assert.deepEqual(handed.map(server=>server.name),["files"]);assert.deepEqual(w.lines(turn).map(([title])=>title),["Went without lacks: NOT_THERE is not set."]);
    // Started as the harness starts it, the program has all three, and its option too. What the harness holds, the thread, its window and the list have no secret.
    assert.deepEqual(await uses(handed[0]),[2,"called read"]);const {env,args}=JSON.parse(await readFile(got,"utf8"));assert.deepEqual([env.FILES_TOKEN,env.DOCS_LEVEL,env.MODE,args.at(-1)],[TOKEN,"2","quick","--token="+TOKEN]);await rm(got);
    assert.doesNotMatch(JSON.stringify([handed,w.world.store.get(w.threadId()),w.window.frames,w.connections.list(),w.world.requests]),new RegExp(TOKEN));assert.deepEqual(await holding(w.home,TOKEN),["connection-secrets.json"]);
  }
});

test("CONNECT-REACH-01 b: a harness that says it takes web addresses is handed the address itself, and one that does not gets the small program in its place",LONG,async t=>{
  for(const http of [true,false]){
    const w=await reaching(t,"Cursor",{acp:{initialize:{protocolVersion:1,agentCapabilities:{loadSession:true,mcpCapabilities:{http}}}}}),docs=await w.web({bearer:KEY});await w.change({action:"add",server:docsOf(docs.url)});
    await w.send();const [handed]=await w.handed();assert.deepEqual(http?[handed.type,handed.name,handed.headers,Object.hasOwn(handed,"otherwise")]:[Boolean(handed.command),handed.url],http?["http","docs",[],false]:[true,undefined]);
    assert.deepEqual(await uses(handed),[2,"called read"]);
  }
});

// How each harness lets go of a server between two messages, and whether it is the same process that goes on.
const LETS_GO={
  "Claude Code":async w=>[w.world.stand.calls.length,(await w.handed()).map(({name})=>name)],
  "OpenCode 1":async w=>[w.world.stand.fake.called("POST /session").length,w.world.stand.fake.calls.filter(({key})=>key.endsWith("/disconnect")).map(({key})=>key)],
  "OpenCode 2":async w=>[w.world.stand.fake.called("POST /api/session").length,w.world.stand.fake.calls.filter(({key})=>key.startsWith("DELETE ")).map(({key})=>key)],
};
for(const [name,gone] of [["Claude Code",[1,["files"]]],["OpenCode 1",[1,["POST /mcp/docs/disconnect"]]],["OpenCode 2",[1,["DELETE /api/experimental/mcp/docs"]]],["Muse Code"],["Cursor"],["Grok Build"],["Antigravity"]])
test(`CONNECT-REACH-01 e: ${name} goes without a server from the message after it was switched off, in the same conversation, and has it again once it is on`,LONG,async t=>{
  const w=await reaching(t,name),docs=await w.web();const {id}=await w.change({action:"add",server:{name:"docs",kind:"web",url:docs.url}});await w.change({action:"add",server:filesOf()});await w.send();
  await w.change({action:"set",id,fields:{on:false}});const second=await w.send();assert.deepEqual([second.status,w.lines(second)],["completed",[]],"one that is off is not missed");
  if(gone)assert.deepEqual(await LETS_GO[name](w),gone);else assert.deepEqual((await w.handed()).map(server=>server.name),["files"]);
  await w.change({action:"set",id,fields:{on:true}});await w.send();const again=(await w.handed()).findLast(server=>server.name==="docs");assert.deepEqual(await uses(again),[2,"called read"]);
  assert.equal(w.world.store.get(w.threadId()).turns.length,3);if(!gone)assert.ok(w.world.store.get(w.threadId()).turns.every(turn=>!turn.items.some(({type})=>type==="sessionHandoff")),"the harness goes on with its own conversation");
  // A key or an address that changes needs no other set: what the harness has goes on.
  const before=JSON.stringify(await w.handed()),other=await w.web({bearer:KEY});const {url,headers,variables}=docsOf(other.url);await w.change({action:"set",id,fields:{url,headers,variables}});await w.send();assert.equal(JSON.stringify(await w.handed()),before);assert.deepEqual(await uses(again),[2,"called read"]);assert.ok(other.asked.length>0);
});

test("CONNECT-REACH-01 c, WIRE-CONNECT-01 c, WIRE-RESUME-01: a turn says once which server it goes without and why, the windows are told, and one that opens the thread knows; with its variable set the server is there again",LONG,async t=>{
  const w=await reaching(t,"Claude Code",{control:{setMcpServers:servers=>({added:Object.keys(servers),removed:[],errors:servers.files?{files:"spawn ENOENT"}:{}})}}),{id}=await w.change({action:"add",server:{...filesOf(),variables:[{name:"FILES_TOKEN",from:"secret"}]}});
  const gone={server:"files",id,why:"not-set",facts:{names:["FILES_TOKEN"]}},pushed=()=>w.window.frames.filter(({method})=>method==="trebell/connection/changed").map(({params})=>params).filter(({threadId})=>threadId),opened=async()=>(await w.window.request("trebell/thread/view",{threadId:w.threadId()})).without;
  const first=await w.send();assert.deepEqual(w.lines(first),[["Went without files: FILES_TOKEN is not set.","warning",gone]]);assert.deepEqual(first.items.map(({type})=>type).slice(0,2),["userMessage","notice"]);
  assert.deepEqual(pushed(),[{threadId:w.threadId(),without:[{...gone,own:null,told:false}]}]);assert.deepEqual(await opened(),[{...gone,own:null,told:false}]);
  assert.deepEqual(w.lines(await w.send()),[]);assert.deepEqual(pushed().at(-1).without,[{...gone,own:null,told:true}]);const told=pushed().length;await w.send();assert.equal(pushed().length,told,"nothing changed");
  await w.change({action:"set",id,fields:{variables:[{name:"FILES_TOKEN",from:"secret",value:TOKEN}]}});const back=await w.send();assert.deepEqual(w.lines(back).map(([words])=>words),['The MCP server "files" did not start: spawn ENOENT. Its tools are not available in this thread.']);
  assert.deepEqual([pushed().at(-1).without,await opened()],[[],[]]);
  // Once it was there, the same reason is news again.
  for(const variables of [[],[{name:"FILES_TOKEN",from:"secret"}]])await w.change({action:"set",id,fields:{variables}});assert.deepEqual(w.lines(await w.send()).map(([,,without])=>without),[gone]);
  assert.deepEqual(w.window.frames.flatMap(frame=>frameIssues(frame,{from:"server"})),[]);assert.equal(w.world.stand.calls.length,1,"one process of Claude Code all along");
});

test("CONNECT-REACH-01: a server that wants a key or a sign-in is left out and named, and one that failed when it was asked last is handed over all the same",LONG,async t=>{
  const w=await reaching(t,"Cursor"),docs=await w.web(),{id}=await w.change({action:"add",server:{name:"docs",kind:"web",url:docs.url}});
  for(const [known,words] of [[{state:"no-key",why:"asks-key"},"Went without docs: it wants a key."],[{state:"signed-out"},"Went without docs: it needs you to sign in."],[{state:"failed",why:"away"},null]]){
    w.connections.learned(id,known);const turn=await w.send();assert.deepEqual(w.lines(turn).map(([title])=>title),words?[words]:[]);assert.equal((await w.handed()).length,words?0:1);
  }
});

test("CONNECT-REACH-01 a, c, e and f: a Codex thread gets its servers as Codex loads it, under names Codex takes, has another set from the message after a change on, in the same conversation, and says once what it goes without",LONG,async t=>{
  const w=await codexWorld(step=>t.after(step),{steps:[{say:"Checked."}],config:{mcp_servers:{docs:{url:"https://own.example.com/mcp"}}}}),docs=await mcpWeb({bearer:KEY});t.after(docs.close);
  const change=async body=>{const {server,error}=await w.api("/api/connections",body);assert.ok(server,error);return server},add=server=>change({action:"add",server}),window=await w.open();let threadId=null,sent=0;
  const send=async()=>{const end=await w.send(window,w.draft("m-"+ ++sent,threadId?{threadId}:w.project));threadId=end.threadId;return w.ended(window,end.turnId)};
  const config=async method=>(await w.requests(method)).at(-1)?.params.config,only=given=>Object.fromEntries(Object.entries(given??{}).filter(([name])=>name.startsWith("mcp_servers.")));
  const {id}=await add(docsOf(docs.url));await add({...filesOf(),name:"my files!"});const lacks=await add({...filesOf(),name:"tracker",variables:[{name:"TRACKER_TOKEN",from:"secret"}]});
  const first=await send(),began=only(await config("thread/start"));assert.deepEqual(Object.keys(began),["mcp_servers.docs_2","mcp_servers.my_files_"],"its own settings have a docs of theirs");assert.equal((await config("thread/start")).mcp_optional_startup_grace_ms,10_000);
  docs.asked.length=0;assert.deepEqual([await uses(began["mcp_servers.docs_2"]),await uses(began["mcp_servers.my_files_"])],[[2,"called read"],[2,"called read"]]);assert.ok(docs.asked.length>0&&docs.asked.every(({headers})=>headers.authorization===`Bearer ${KEY}`));
  const gone={server:"tracker",id:lacks.id,why:"not-set",facts:{names:["TRACKER_TOKEN"]}},lines=turn=>turn.items.filter(({type})=>type==="notice").map(({title,tone,without})=>[title,tone,without]);
  assert.deepEqual(lines(first),[["Went without tracker: TRACKER_TOKEN is not set.","warning",gone]]);
  assert.deepEqual(lines(await send()),[]);assert.equal((await w.requests("thread/resume")).length,0,"nothing changed, so the same process goes on");
  await change({action:"set",id,fields:{on:false}});assert.equal((await send()).status,"completed");assert.deepEqual(Object.keys(only(await config("thread/resume"))),["mcp_servers.my_files_"]);
  assert.equal(await w.processes(),(await w.requests("thread/start")).length+(await w.requests("thread/resume")).length+1,"one process for each time the thread was loaded, and the one that lists");
  await assert.rejects(uses(began["mcp_servers.docs_2"]),/not good any more|403|closed/i);
  const {turns}=await w.requests("turn/start").then(async()=>({turns:(await window.request("thread/turns/list",{threadId,limit:10,sortDirection:"asc",itemsView:"full"})).data}));assert.equal(turns.length,3);assert.deepEqual(turns.map(lines),[[["Went without tracker: TRACKER_TOKEN is not set.","warning",gone]],[],[]],"the line stands in its turn as it is read again");
  assert.deepEqual((await window.request("trebell/thread/view",{threadId})).without,[{...gone,own:null,told:true}]);assert.deepEqual(window.frames.flatMap(frame=>frameIssues(frame,{from:"server"})),[]);
  assert.deepEqual(await holding(w.home,/\/mcp\/([0-9a-f]{64})/.exec(JSON.stringify(began))[1]),[]);assert.deepEqual(await holding(w.home,KEY),["connection-secrets.json"]);
});

test("CONNECT-REACH-01 a, c and g: a Trebell Native thread calls both itself, its model has the same tools as with the classic UI's entries, and a server that wants a key is left out, named once and never asked by the thread",LONG,async t=>{
  const standIn=providerStandIn(),w=await providerWorld(step=>onCleanup(t,step),{secrets:{openai:"openai-good"},standIn:{...standIn,fetchFn:(url,init)=>/^http:\/\/127\.0\.0\.1/.test(String(url))?fetch(url,init):standIn.fetchFn(url,init)}}),window=await w.open();
  const docs=await mcpWeb(),locked=await mcpWeb({bearer:KEY});onCleanup(t,docs.close);onCleanup(t,locked.close);const change=async body=>(await w.ask("/api/connections",body)).body.server,stands=(id,state)=>window.waitFor(({params})=>params?.server?.id===id&&params.server.state===state);
  for(const server of [{name:"docs",kind:"web",url:docs.url},{name:"files",kind:"program",...programDoing("works")}])await stands((await change({action:"add",server})).id,"works");
  const send=async(id,target)=>{const end=await w.send(window,id,target,{provider:"openai",model:"gpt-6-luna"}),turn=await w.ended(window,end.turnId);return {threadId:end.threadId,turn,tools:JSON.stringify(standIn.of("openai","turn").at(-1).body.tools)}},lines=turn=>turn.items.filter(({type})=>type==="notice").map(({title})=>title);
  const first=await send("m-1",w.project);assert.deepEqual([first.turn.status,lines(first.turn)],["completed",[]]);
  // What the classic UI's entries give Native's own client, as they always did.
  const broker=new NativeMcpBroker({servers:nativeMcpServersForSession((await w.settings()).mcpServers),cwd:w.cwd,localEnvironment:process.env});onCleanup(t,()=>broker.close());await broker.connect();
  assert.deepEqual(broker.namespaces().map(({tools})=>tools.length),[3,2]);const {name,tools}=broker.discoveryNamespace();for(const {name:tool,description} of tools)assert.ok(first.tools.includes(tool)&&first.tools.includes(JSON.stringify(description).slice(1,-1)),name+"."+tool);
  const {id}=await change({action:"add",server:{name:"tracker",kind:"web",url:locked.url}});await stands(id,"no-key");locked.asked.length=0;
  const second=await send("m-2",{threadId:first.threadId}),third=await send("m-3",{threadId:first.threadId});
  assert.deepEqual([lines(second.turn),lines(third.turn),locked.asked.length],[["Went without tracker: it wants a key."],[],0]);assert.deepEqual([second.tools,third.tools],[first.tools,first.tools],"what its model gets stays the same");
  await w.ask("/api/connections",{action:"key",id,value:KEY});const fourth=await send("m-4",{threadId:first.threadId});assert.deepEqual(lines(fourth.turn),[]);assert.ok(locked.asked.some(({headers})=>headers.authorization===`Bearer ${KEY}`));assert.equal(fourth.tools,first.tools);
});
