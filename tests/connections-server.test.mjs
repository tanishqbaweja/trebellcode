import test from "node:test";
import assert from "node:assert/strict";
import { readdir, readFile, stat, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import { join, resolve } from "node:path";
import { Connections } from "../src/connection-service.mjs";
import { ConnectionSecrets } from "../src/connection-secrets.mjs";
import { TrebellStateStore } from "../src/trebell-state.mjs";
import { connectionsResult, frameIssues } from "../src/ui-protocol/index.mjs";
import { mcpWeb, programDoing } from "./fixtures/mcp-stand-ins.mjs";
import { openWindow } from "./fixtures/next-window.mjs";
import { providerStandIn, providerWorld } from "./fixtures/provider-stand-in.mjs";

// The person's MCP servers over the wire (docs/ui-spec/18-connections.md, S3-40, S3-42, S3-44): one change of one server, what is known of each, the
// secrets, and what each window is told. The servers are stand-ins on this computer.
const LONG={timeout:90_000},SECRET="s3cret-files-value";
async function world(t,options={}){
  const standIn=providerStandIn();
  const w=await providerWorld(step=>t.after(step),{...options,standIn:{...standIn,fetchFn:(url,init)=>/^http:\/\/127\.0\.0\.1/.test(String(url))?fetch(url,init):standIn.fetchFn(url,init)}});
  const list=async(query="")=>{const {body}=await w.ask("/api/connections"+query);assert.deepEqual(connectionsResult.safeParse(body).error?.issues??[],[]);return body},change=body=>w.ask("/api/connections",body);
  const told=(window,id,state)=>window.waitFor(({method,params})=>method==="trebell/connection/changed"&&params.server?.id===id&&params.server.state===state).then(({params})=>params.server);
  return {...w,list,change,told,one:async()=>(await list()).servers[0]};
}
const web=async(t,options)=>{const stand=await mcpWeb(options);t.after(stand.close);return stand};
/** Every file below a folder that holds a text. */
async function holding(folder,text){
  const found=[];for(const entry of await readdir(folder,{recursive:true,withFileTypes:true}))if(entry.isFile()&&(await readFile(join(entry.parentPath,entry.name))).includes(text))found.push(entry.name);return found;
}

test("CONNECT-KEYS-01 a, CONNECT-SERVER-01, WIRE-CONNECT-01 a and d: a program added with a secret is asked at once with it, both new windows are told, the classic one is not, and no answer, frame or file but the secrets' own holds it",LONG,async t=>{
  const w=await world(t,{env:{FILES_ROOT:"H:/notes"}}),windows=[await w.open(),await w.open()],classic=await openWindow(w.url.replace(/^http/,"ws")+"/api/agent/ws");t.after(()=>classic.close());
  const file=join(w.root,"got.json"),{command,args}=programDoing("writes",file,"--token=${FILES_TOKEN}","${FILES_ROOT}");
  const {status,body}=await w.change({action:"add",server:{name:"files",kind:"program",command,args,variables:[{name:"FILES_TOKEN",from:"secret",value:SECRET},{name:"FILES_ROOT",from:"computer"},{name:"LEVEL",from:"value",value:"1"}]}}),{id}=body.server;
  assert.deepEqual([status,body.server.state,body.server.variables],[200,"starting",[{name:"FILES_TOKEN",from:"secret",saved:true},{name:"FILES_ROOT",from:"computer",set:true},{name:"LEVEL",from:"value",value:"1"}]]);
  for(const window of windows){assert.deepEqual([(await w.told(window,id,"works")).tools],[2]);assert.ok(window.frames.some(({method,params})=>method==="trebell/connection/changed"&&params.list===true));assert.deepEqual(window.frames.flatMap(frame=>frameIssues(frame,{from:"server"})),[])}
  const got=JSON.parse(await readFile(file,"utf8"));assert.deepEqual([got.env.FILES_TOKEN,got.env.FILES_ROOT,got.env.LEVEL,got.args.slice(2)],[SECRET,"H:/notes","1",["--token="+SECRET,"H:/notes"]]);
  const settings=await w.settings();assert.equal(classic.frames.some(({method})=>method==="trebell/connection/changed"),false);assert.doesNotMatch(JSON.stringify([body,await w.list(),settings,windows.map(({frames})=>frames),classic.frames]),new RegExp(SECRET));
  assert.deepEqual(await holding(w.home,SECRET),["connection-secrets.json"]);if(process.platform!=="win32")assert.equal((await stat(join(w.home,"connection-secrets.json"))).mode&0o777,0o600);
  // The classic UI's entries are the list's view. Removed, its secret goes too.
  assert.deepEqual(settings.mcpServers.map(({runtime,enabled})=>[runtime,enabled]),["native","claude","cursor","grok","antigravity","muse"].map(runtime=>[runtime,true]));
  assert.deepEqual((await w.change({action:"remove",id})).body,{removed:id});assert.deepEqual([(await w.list()).servers,await holding(w.home,SECRET)],[[],[]]);
});

test("CONNECT-SERVER-01: a program starts in the folder its set-up names, ~ in it for the person's own, and in Trebell Code's where it names none",LONG,async t=>{
  const w=await world(t),window=await w.open(),startedIn=async folder=>{
    const file=join(w.root,"in.json"),{command,args}=programDoing("writes",file),{id}=(await w.change({action:"add",server:{name:"files",kind:"program",command,args,...(folder===null?{}:{folder})}})).body.server;
    await w.told(window,id,"works");const {cwd}=JSON.parse(await readFile(file,"utf8"));await w.change({action:"remove",id});window.frames.length=0;return cwd.toLowerCase();
  };
  assert.equal(await startedIn(w.cwd),resolve(w.cwd).toLowerCase());assert.equal(await startedIn("~"),resolve(homedir()).toLowerCase());assert.equal(await startedIn(null),resolve(w.home).toLowerCase());
});

test("CONNECT-KEYS-01 c: a web service that wants a key says so, a wrong key is refused in its words and not kept, one nobody could test neither, and a right one has it work",LONG,async t=>{
  const w=await world(t),{url,on}=await web(t,{bearer:"right-key-1"}),window=await w.open(),{body}=await w.change({action:"add",server:{name:"tracker",kind:"web",url}}),{id}=body.server;
  assert.deepEqual((({state,why})=>[state,why])(await w.told(window,id,"no-key")),["no-key","asks-key"]);
  const wrong=await w.change({action:"key",id,value:"wrong-key-1"});assert.deepEqual([wrong.status,wrong.body.code,wrong.body.status,wrong.body.kept],[400,"key-refused",401,false]);assert.match(wrong.body.error,/^tracker refused this key: .*invalid key/);assert.deepEqual([(await w.one()).variables,await holding(w.home,"wrong-key-1")],[[],[]]);
  const right=await w.change({action:"key",id,value:" Bearer right-key-1 "});assert.deepEqual([right.status,right.body.server.state,right.body.server.tools,right.body.server.variables,right.body.server.headers],[200,"works",3,[{name:"KEY",from:"secret",saved:true}],[{name:"Authorization",value:"Bearer ${KEY}"}]]);
  on.answers=()=>({status:503,text:"Down for repairs"});const down=await w.change({action:"key",id,value:"right-key-2"});assert.deepEqual([down.body.code,down.body.status,down.body.reason,down.body.kept],["key-not-tested",503,"Down for repairs",true]);assert.deepEqual(await holding(w.home,"right-key-1"),["connection-secrets.json"]);
  const gone=(await w.change({action:"key",id,value:null})).body.server;assert.deepEqual([gone.state,gone.why,gone.facts,gone.variables],["no-key","not-set",{names:["KEY"]},[{name:"KEY",from:"secret",saved:false}]]);assert.deepEqual(await holding(w.home,"right-key-1"),[]);
});

test("CONNECT-KEYS-01 b, CONNECT-SERVERS-01 b and f: a variable this computer lacks holds its server back, opening the list asks nothing, Refresh asks every server that is on, and a switch or a new address counts at once",LONG,async t=>{
  const w=await world(t),docs=await web(t),other=await web(t,{tools:["one"]}),window=await w.open(),add=async server=>(await w.change({action:"add",server})).body.server.id;
  const lacks=await add({name:"docs",kind:"web",url:docs.url,headers:[{name:"X-Docs-Key",value:"${DOCS_TOKEN}"}],variables:[{name:"DOCS_TOKEN",from:"computer"}]}),id=await add({name:"search",kind:"web",url:other.url});await w.told(window,id,"works");
  const standing=async()=>(await w.list()).servers.map(({state,why,facts,tools})=>[state,why,facts,tools]);assert.deepEqual(await standing(),[["no-key","not-set",{names:["DOCS_TOKEN"]},null],["works",null,{},1]]);assert.equal(docs.asked.length,0);
  const before=other.asked.length;await w.list();assert.equal(other.asked.length,before,"a read asks nobody");other.on.tools=["one","two"];const shown=(await w.list("?refresh=1")).servers;assert.deepEqual(shown.map(({state,tools})=>[state,tools]),[["no-key",null],["starting",1]]);
  assert.equal((await window.waitFor(({params})=>params?.server?.id===id&&params.server.tools===2)).params.server.state,"works");
  const off=(await w.change({action:"set",id,fields:{on:false}})).body.server;assert.equal(off.state,"off");const asked=other.asked.length;await w.ask(`/api/connections/offers?id=${id}&refresh=1`);assert.equal(other.asked.length,asked,"one that is off is not asked");
  const moved=await w.change({action:"set",id,fields:{on:true,url:docs.url}});assert.equal(moved.body.server.state,"starting");await window.waitFor(({params})=>params?.server?.id===id&&params.server.tools===3);assert.equal((await w.ask("/api/connections/offers?id=nothing")).status,404);assert.equal((await w.list()).servers[0].id,lacks);
});

test("CONNECT-KEYS-01 e: secrets in a file that cannot be read stay as they are, every read says why nothing can be saved there, and a server with one is refused whole",LONG,async t=>{
  const w=await world(t),path=join(w.home,"connection-secrets.json");await writeFile(path,"{ broken");const state=new TrebellStateStore({...process.env,TREBELL_HOME:w.home});t.after(()=>state.close());
  const logged=[],told=[],connections=new Connections({state,env:{...process.env,TREBELL_HOME:w.home},secrets:new ConnectionSecrets({env:{TREBELL_HOME:w.home},log:line=>logged.push(line)}),tell:params=>told.push(params)});
  assert.match(connections.list().keysUnreadable,/connection-secrets\.json \(it is not valid JSON\).*Fix or remove that file/);assert.equal(logged.length,1);
  const refused=await connections.change({action:"add",server:{name:"files",kind:"program",command:"files-mcp",variables:[{name:"FILES_TOKEN",from:"secret",value:SECRET}]}});assert.deepEqual([refused.status,refused.value.code],[400,"keys-unreadable"]);
  assert.deepEqual([connections.list().servers,told,await readFile(path,"utf8")],[[],[],"{ broken"]);
});

test("CONNECT-SERVERS-01: the list is made of the classic's entries at the first start, a second start changes nothing, and what an older Trebell Code changed in the entries meanwhile is taken into the list",LONG,async t=>{
  const w=await world(t),path=join(w.home,"ui-state.json"),env={...process.env,TREBELL_HOME:w.home},open=async(run=()=>null)=>{const state=new TrebellStateStore(env);try{run(state);return state.settings()}finally{state.close()}},saved=async()=>JSON.parse(await readFile(path,"utf8"));
  const entry=(runtime,more={})=>({id:runtime+"-1",name:"files",type:"stdio",runtime,environmentId:null,enabled:true,command:"npx",args:["-y","files-mcp"],env:[],...more}),old=await saved();delete old.settings.agentServers;old.settings.mcpServers=[entry("cursor"),entry("claude",{enabled:false}),entry("grok",{environmentId:"wsl-ubuntu",name:"there"})];await writeFile(path,JSON.stringify(old));
  const first=await open(),text=await readFile(path,"utf8");assert.deepEqual(first.agentServers.map(({name,for:chosen,environmentId})=>[name,chosen,environmentId]),[["files",{cursor:true,claude:false},null],["there",{grok:true},"wsl-ubuntu"]]);assert.deepEqual(first.mcpServers.map(({runtime,enabled})=>[runtime,enabled]),[["claude",false],["cursor",true],["grok",true]]);
  assert.deepEqual(await open(),first);assert.equal(await readFile(path,"utf8"),text,"nothing was written again");
  const before=await saved();before.settings.mcpServers=[...before.settings.mcpServers.filter(({runtime})=>runtime!=="claude"),entry("muse",{name:"notes"})];await writeFile(path,JSON.stringify(before));
  assert.deepEqual((await open()).agentServers.map(({name,for:chosen})=>[name,chosen]),[["files",{cursor:true,claude:null}],["there",{grok:true}],["notes",{muse:true}]]);
});

test("CONNECT-SERVERS-01 d, LEDGER-SET-7, WIRE-COEXIST-02: the classic UI changes one entry at a time or sends them all, the list follows, and nobody sends the list itself",LONG,async t=>{
  const w=await world(t),window=await w.open(),add=server=>w.change({action:"add",server:{kind:"program",command:"npx",args:["-y",server.name],variables:[],on:false,...server}}),{id}=(await add({name:"files"})).body.server;await w.change({action:"set",id,fields:{on:false}});
  const cursor=async()=>(await w.settings()).mcpServers.find(({runtime})=>runtime==="cursor");assert.equal((await cursor()).enabled,false);await w.change({action:"set",id,fields:{on:true}});
  const answer=await w.change({action:"entry",id:`${id}:cursor`,runtime:"cursor",entry:{...await cursor(),enabled:false}});assert.equal(answer.body.mcpServers.find(({runtime})=>runtime==="cursor").enabled,false);assert.deepEqual((await w.one()).for,{cursor:false});
  const told=window.frames.length;await w.ask("/api/settings",{mcpServers:(await w.settings()).mcpServers.filter(({runtime})=>runtime!=="grok")});assert.deepEqual((await w.one()).for,{cursor:false,grok:false});await window.waitFor(({params})=>params?.list===true&&window.frames.length>told);
  const refused=await w.ask("/api/settings",{agentServers:[]});assert.deepEqual([refused.status,refused.body.code],[400,"setting-refused"]);assert.equal((await w.list()).servers.length,1);
  const taken=await w.change({action:"add",server:{name:"FILES",kind:"program",command:"npx"}});assert.deepEqual([taken.status,taken.body],[400,{error:"Another server has this name.",code:"name-taken",field:"name",facts:{}}]);assert.equal((await w.change({action:"set",id:"gone",fields:{on:true}})).body.code,"no-server");
});

test("CONNECT-SERVERS-01: Refresh asks six servers at a time, and what one said is dropped once another set-up is asked",LONG,async()=>{
  let settings={agentServers:[]};const state={settings:()=>structuredClone(settings),setServers:agentServers=>{settings={agentServers};return settings}},waiting=[],told=[];
  const connections=new Connections({state,env:{},secrets:{of:()=>({}),has:()=>false,keep(){},only(){},unreadable:null},tell:params=>told.push(params),ask:server=>new Promise(resolve=>waiting.push({server,answer:tools=>resolve({state:"works",why:null,facts:{},said:null,tools})}))});
  for(let at=0;at<9;at++)await connections.change({action:"add",server:{name:"s"+at,kind:"web",url:`http://127.0.0.1/${at}`}});for(const {answer} of waiting.splice(0))answer(1);await new Promise(setImmediate);
  const all=connections.lookAll();assert.equal(waiting.length,6);waiting[0].answer(2);await new Promise(setImmediate);assert.equal(waiting.length,7);for(let turn=0;turn<4;turn++){for(const {answer} of waiting)answer(2);await new Promise(setImmediate)}await all;assert.equal(waiting.length,9);
  assert.deepEqual(new Set(connections.list().servers.map(({state:is,tools})=>is+tools)),new Set(["works2"]));waiting.length=0;const [{id}]=connections.list().servers;
  await connections.change({action:"set",id,fields:{url:"http://127.0.0.1/slow"}});await connections.change({action:"set",id,fields:{url:"http://127.0.0.1/quick"}});waiting[1].answer(5);await new Promise(setImmediate);waiting[0].answer(9);await new Promise(setImmediate);
  assert.deepEqual([connections.list().servers[0].tools,told.some(({server})=>server?.tools===9)],[5,false]);
});
