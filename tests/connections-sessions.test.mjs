import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readdir, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Connections } from "../src/connection-service.mjs";
import { ConnectionSecrets } from "../src/connection-secrets.mjs";
import { NativeMcpBroker } from "../src/native-mcp-broker.mjs";
import { nativeMcpServersForSession } from "../src/mcp-registry.mjs";
import { asking, harnessWorld } from "./fixtures/harness-world.mjs";
import { mcpWeb, programDoing } from "./fixtures/mcp-stand-ins.mjs";
import { providerWorld } from "./fixtures/provider-stand-in.mjs";
import { onCleanup } from "./fixtures/scripted-acp.mjs";

// What a session starts with of the person's MCP servers (docs/ui-spec/18-connections.md CONNECT-KEYS-01, CONNECT-SERVERS-01): each variable in its
// place, one that lacks a variable left out, and what the session learns of a server told as what is known of it.
const LONG={timeout:90_000},SECRET="s3cret-files-value";
/** A relay with one harness's stand-in, and the person's list beside it. */
async function world(t,kind,options={}){
  let service=null;const connections={sessionEntries:()=>service.sessionEntries(),cover:text=>service.cover(text),learnedFrom:(...told)=>service.learnedFrom(...told)},w=await harnessWorld(t,kind,{relayOptions:{connections},...options});
  const env={DOCS_LEVEL:"2",TREBELL_HOME:await mkdtemp(join(w.root,"kept-"))};let agentServers=[];service=new Connections({state:{settings:()=>({agentServers}),setServers:next=>{agentServers=next}},env,secrets:new ConnectionSecrets({env}),ask:async()=>({state:"works",why:null,facts:{},said:null,tools:1})});return {...w,service,kept:env.TREBELL_HOME};
}
const files={name:"files",kind:"program",command:"files-mcp",args:["--token=${FILES_TOKEN}"],variables:[{name:"FILES_TOKEN",from:"secret",value:SECRET},{name:"DOCS_LEVEL",from:"computer"},{name:"MODE",from:"value",value:"quick"}]};

test("CONNECT-KEYS-01 a and b, LEDGER-SET-5: Claude Code, Cursor and Muse Code start a server with its secret and this computer's variables, and go without one that lacks a variable",LONG,async t=>{
  const whole=[["FILES_TOKEN",SECRET],["DOCS_LEVEL","2"],["MODE","quick"]],lacks={name:"lacks",kind:"program",command:"lacks-mcp",variables:[{name:"NOT_THERE",from:"computer"}]};
  for(const kind of ["claude","cursor","muse"]){
    const w=await world(t,kind),window=await w.open(asking([kind]));for(const server of [files,lacks])assert.equal((await w.service.change({action:"add",server})).status,200);
    const {turnId,threadId}=await w.send(window,w.draft("m-1",w.project));assert.equal((await w.ended(window,turnId)).status,"completed");
    if(kind==="claude")assert.deepEqual(w.stand.calls[0].log.findLast(([name])=>name==="setMcpServers")[1],{files:{type:"stdio",command:"files-mcp",args:["--token="+SECRET],env:Object.fromEntries(whole)}});
    // Muse Code takes it as one its session can go without.
    else if(kind==="muse"){
      const starts=(await readFile(w.stand.muse.log,"utf8")).split(/\r?\n/).filter(Boolean).map(text=>JSON.parse(text).frame).filter(frame=>frame?.method==="session/start");
      assert.deepEqual(starts.at(-1).params.config.mcpServers.files,{transport:"stdio",command:"files-mcp",args:["--token="+SECRET],env:Object.fromEntries(whole),mode:"optional"});
    }else assert.deepEqual((await w.stand.fx.log()).find(({method})=>method==="session/new").params.mcpServers,[{name:"files",command:"files-mcp",args:["--token="+SECRET],env:whole.map(([name,value])=>({name,value}))}]);
    // Nothing of the thread, its window or what Trebell keeps holds the secret but the secrets' own file.
    assert.doesNotMatch(JSON.stringify([w.store.get(threadId),window.frames,w.service.list(),w.requests]),new RegExp(SECRET));assert.deepEqual(await readdir(w.kept),["connection-secrets.json"]);
  }
});

test("CONNECT-KEYS-01, CONNECT-SERVERS-01 e: a Trebell Native thread starts a program with its secret, learns how many tools it has, and starts it again with a changed one before the next message",LONG,async t=>{
  const w=await providerWorld(step=>onCleanup(t,step),{secrets:{openai:"openai-good"}}),window=await w.open(),got=join(w.root,"got.json"),{command,args}=programDoing("writes",got),read=async()=>JSON.parse(await readFile(got,"utf8")).env.FILES_TOKEN;
  const {id}=(await w.ask("/api/connections",{action:"add",server:{name:"files",kind:"program",command,args,variables:[{name:"FILES_TOKEN",from:"secret",value:SECRET}]}})).body.server,works=()=>window.waitFor(({params})=>params?.server?.id===id&&params.server.state==="works"&&params.server.tools===2);await works();await rm(got);
  const first=await w.send(window,"m-1",w.project,{provider:"openai",model:"gpt-6-luna"});assert.equal((await w.ended(window,first.turnId)).status,"completed");assert.equal(await read(),SECRET);
  await w.ask("/api/connections",{action:"set",id,fields:{variables:[{name:"FILES_TOKEN",from:"secret",value:"another-value"}]}});await rm(got,{force:true});
  const next=await w.send(window,"m-2",{threadId:first.threadId},{provider:"openai",model:"gpt-6-luna"});assert.equal((await w.ended(window,next.turnId)).status,"completed");assert.equal(await read(),"another-value");assert.doesNotMatch(JSON.stringify(window.frames),/another-value|s3cret/);
  // Its tools go by the server's own id.
  assert.match(JSON.stringify(w.standIn.of("openai","turn").at(-1).body.tools),/trebell_mcp/);
});

test("CONNECT-SERVERS-01, CONNECT-KEYS-01: Trebell Native's own client speaks the form before today's too, reads what a program prints, hides a secret a failing one printed, and tells what it learned",LONG,async t=>{
  const older=await mcpWeb({older:true,bearer:"key-1"});onCleanup(t,older.close);const cwd=await mkdtemp(join(tmpdir(),"trebell-broker-"));onCleanup(t,()=>rm(cwd,{recursive:true,force:true}));const told=[],events=[];
  const entry=(id,more)=>({id,name:id,runtime:"native",environmentId:null,enabled:true,...more}),program=(id,...does)=>{const {command,args}=programDoing(...does);return entry(id,{type:"stdio",command,args,env:[]})};
  const servers=nativeMcpServersForSession([entry("old",{type:"http",url:older.url,bearerTokenEnv:null,headers:{Authorization:"Bearer key-1"}}),program("loud","prints"),program("gone","ends","No folder for "+SECRET)],{whole:true});
  const broker=new NativeMcpBroker({servers,cwd,localEnvironment:process.env,cover:text=>text.replaceAll(SECRET,"[redacted]"),onServer:(server,what)=>told.push([server.id,what.tools??null,Boolean(what.error),/No folder/.test(what.printed??"")]),onEvent:event=>events.push(event)});onCleanup(t,()=>broker.close());
  await broker.connect();assert.deepEqual(told,[["old",3,false,false],["loud",2,false,false],["gone",null,true,true]]);assert.equal((await broker.call({namespace:"mcp_old",name:"read"})).contentItems[0].text,"called read");
  assert.doesNotMatch(JSON.stringify([events,broker.failures()]),new RegExp(SECRET));assert.ok(events.some(({name,data})=>name==="native.mcp.stderr"&&/No folder for \[redacted\]/.test(data.message)));
});
