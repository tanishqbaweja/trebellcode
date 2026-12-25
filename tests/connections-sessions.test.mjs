import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { NativeMcpBroker } from "../src/native-mcp-broker.mjs";
import { nativeMcpServersForSession } from "../src/mcp-registry.mjs";
import { mcpWeb, programDoing } from "./fixtures/mcp-stand-ins.mjs";
import { providerWorld } from "./fixtures/provider-stand-in.mjs";
import { onCleanup } from "./fixtures/scripted-acp.mjs";

// What a Trebell Native session starts with of the person's MCP servers (docs/ui-spec/18-connections.md CONNECT-KEYS-01, CONNECT-SERVERS-01): each variable
// in its place, and what the session learns of a server told as what is known of it. The other harnesses are in connections-reach.test.mjs.
const LONG={timeout:90_000},SECRET="s3cret-files-value";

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
