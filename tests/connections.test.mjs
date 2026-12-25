import test from "node:test";
import assert from "node:assert/strict";
import { ConnectionRefused, entriesOf, filledIn, listFrom, MOST_SERVERS, normalizeServers, reaches, sessionEntries, withAdded, withEntry, withFields, withRemoved, withView } from "../src/connections.mjs";
import { acpMcpServersForSession, claudeMcpServersForSession, nativeMcpServersForSession, normalizeMcpServers } from "../src/mcp-registry.mjs";

// One list of MCP servers for every harness, with the classic UI's entries as a view of it (docs/ui-spec/18-connections.md CONNECT-SERVERS-01,
// CONNECT-SERVER-01, CONNECT-KEYS-01, S3-40, S3-44). What a harness starts with is in tests/connections-sessions.test.mjs.
const program=(runtime,more={})=>({id:`${runtime}-files`,name:"files",type:"stdio",runtime,environmentId:null,enabled:true,command:"npx",args:["-y","@example/files-mcp"],env:[{name:"FILES_ROOT",value:"H:/notes"}],...more});
const web=(more={})=>({id:"native-docs",name:"docs",type:"http",runtime:"native",environmentId:null,enabled:true,url:"https://mcp.example.com/mcp",bearerTokenEnv:"MCP_ACCESS_TOKEN",...more});
const given=(entries,environmentId=null)=>({native:nativeMcpServersForSession(entries,{environmentId}),claude:claudeMcpServersForSession(entries,{environmentId}),...Object.fromEntries(["cursor","grok","antigravity","muse"].map(runtime=>[runtime,acpMcpServersForSession(entries,{runtime,environmentId})]))});
const refused=(run,code,field,facts={})=>assert.throws(run,error=>{assert.ok(error instanceof ConnectionRefused,String(error));assert.deepEqual([error.code,error.field,error.facts],[code,field,facts]);return true});
const files={name:"files",kind:"program",command:"npx",args:["-y","@example/files-mcp"],variables:[]},docs={name:"docs",kind:"web",url:"https://mcp.example.com/mcp"};
const add=(list,typed,options={})=>withAdded(list,typed,{id:"mcp-"+(list.length+1),...options});

test("CONNECT-SERVERS-01: the first list is made of the classic's entries, one server for each name and set-up in a place, and every harness is given what it was given, Trebell Native in the same order and under the same ids",()=>{
  const old=[
    program("cursor"),program("native",{id:"n-2"}),program("claude",{enabled:false}),web(),program("native",{id:"n-1",name:"search",command:"search-mcp",args:[],env:[]}),
    // Another place, other variables, another name: each is a server of its own.
    program("cursor",{id:"cursor-linux",environmentId:"wsl-ubuntu"}),program("grok",{env:[]}),program("muse",{name:"Docs tools"}),
    // The same servers the other way round, and one that is switched off wherever it stands.
    program("antigravity",{id:"a-1",name:"search",command:"search-mcp",args:[],env:[]}),program("antigravity",{id:"a-2"}),program("cursor",{id:"c-off",name:"idle",enabled:false}),
  ],list=listFrom(old),view=entriesOf(list);
  assert.deepEqual(list.map(({id,name,environmentId,on,for:chosen,rest})=>[id,name,environmentId,on,chosen,rest]),[
    ["n-2","files",null,true,{cursor:true,native:true,claude:false,antigravity:true},false],["native-docs","docs",null,true,{native:true},false],["n-1","search",null,true,{native:true,antigravity:true},false],
    ["cursor-linux","files","wsl-ubuntu",true,{cursor:true},false],["grok-files","files",null,true,{grok:true},false],["muse-files","Docs tools",null,true,{muse:true},false],["c-off","idle",null,false,{cursor:true},false],
  ]);
  for(const place of [null,"wsl-ubuntu"]){
    const before=given(old,place),after=given(view,place);
    for(const harness of ["native","claude","cursor","grok","muse"])assert.equal(JSON.stringify(after[harness]),JSON.stringify(before[harness]),harness);
    assert.deepEqual(new Set(after.antigravity.map(entry=>JSON.stringify(entry))),new Set(before.antigravity.map(entry=>JSON.stringify(entry))));
  }
  // Made again from its own view it is the same list, and the view needs no mending.
  assert.deepEqual(normalizeMcpServers(view),view);assert.deepEqual(entriesOf(listFrom(view)),view);assert.deepEqual(normalizeServers(JSON.parse(JSON.stringify(list))),list);assert.deepEqual(listFrom([]),[]);assert.equal(normalizeServers(undefined),null);
});

test("CONNECT-SERVERS-01: Trebell Native's own order stays also where another harness's entry was saved first",()=>{
  const search={name:"search",command:"search-mcp",args:[],env:[]},old=[program("cursor",{...search,id:"c-1"}),program("cursor"),program("native",{id:"n-1"}),program("native",{...search,id:"n-2"})],view=entriesOf(listFrom(old));
  assert.equal(JSON.stringify(nativeMcpServersForSession(view)),JSON.stringify(nativeMcpServersForSession(old)));assert.deepEqual(nativeMcpServersForSession(view).map(({id})=>id),["n-1","n-2"]);
});

test("CONNECT-SERVERS-01 d, LEDGER-SET-7: Disable and Enable in the classic UI turn one harness's switch, Remove takes the server from that harness and with the last one from the list, and nothing else changes",()=>{
  const other=add(listFrom([program("cursor"),program("claude")]),docs).list,[server]=other,entry=(list,runtime)=>entriesOf(list).find(item=>item.runtime===runtime&&item.name==="files"),off=withEntry(other,{...entry(other,"cursor"),runtime:"cursor",entry:{...entry(other,"cursor"),enabled:false}});
  assert.deepEqual([entry(other,"cursor").id,entry(other,"claude").id],["cursor-files:cursor","cursor-files:claude"]);assert.deepEqual([off[0].for,off[0].on,off[1]],[{cursor:false,claude:true},true,other[1]]);
  // Off for both it is off altogether. Enabled under one harness it comes back for that one alone.
  const none=withEntry(off,{id:"cursor-files:claude",runtime:"claude",entry:{...entry(off,"claude"),enabled:false}});assert.equal(none[0].on,false);assert.deepEqual(["cursor","claude"].map(runtime=>entry(none,runtime).enabled),[false,false]);
  const again=withEntry(none,{id:"cursor-files:cursor",runtime:"cursor",entry:{...entry(none,"cursor"),enabled:true}});assert.deepEqual(["cursor","claude","codex"].map(harness=>reaches(again[0],harness)),[true,false,false]);
  const one=withEntry(other,{id:"cursor-files:cursor",runtime:"cursor",entry:null});assert.deepEqual([one[0].for,entry(one,"cursor"),entry(one,"claude").id],[{cursor:null,claude:true},undefined,server.id]);assert.deepEqual(withEntry(one,{id:server.id,runtime:"claude",entry:null}),[other[1]]);
  assert.equal(withEntry(other,{id:"gone",runtime:"cursor",entry:null}),other);
});

test("CONNECT-SERVERS-01 c and h: a new classic entry is a server for that harness alone, or one more harness of the server it is the same as, and what the view does not show stays when an entry comes back",()=>{
  const {list}=add([],{...files,args:["--token=${FILES_TOKEN}","--root","${FILES_ROOT}"],variables:[{name:"FILES_TOKEN",from:"secret",value:"s3cret-value"},{name:"FILES_ROOT",from:"computer"},{name:"LEVEL",from:"value",value:"1"}]}),view=entriesOf(list);
  assert.deepEqual(view.map(({id,runtime,enabled})=>[id,runtime,enabled]),[["mcp-1","native",true],...["claude","cursor","grok","antigravity","muse"].map(runtime=>[`mcp-1:${runtime}`,runtime,true])]);
  assert.deepEqual([view[2].args,view[2].env],[["--token=${FILES_TOKEN}","--root","${FILES_ROOT}"],[{name:"LEVEL",value:"1"}]]);assert.doesNotMatch(JSON.stringify([list,view]),/s3cret/);
  // As the classic UI sends it back: one entry at a time, or all of them as a window of before does.
  const off={...view[2],enabled:false};for(const next of [withEntry(list,{id:off.id,runtime:"cursor",entry:off}),withView(list,view.map(entry=>entry===view[2]?off:entry))])assert.deepEqual(next,[{...list[0],for:{cursor:false}}]);
  assert.equal(withView(list,view),list);const renamed=withEntry(list,{id:"mcp-1:cursor",runtime:"cursor",entry:{...view[2],name:"Notes",env:[{name:"LEVEL",value:"2"}]}})[0];
  assert.deepEqual([renamed.name,renamed.args,renamed.variables],["Notes",list[0].args,[{name:"FILES_TOKEN",from:"secret"},{name:"FILES_ROOT",from:"computer"},{name:"LEVEL",from:"value",value:"2"}]]);
  const mine=withView(list,[...view,program("muse",{id:"mcp-new",name:"Docs tools",command:"docs-tools"})]);assert.deepEqual([mine[1].id,mine[1].for,mine[1].rest],["mcp-new",{muse:true},false]);
  const both=withView(mine,[...entriesOf(mine),program("cursor",{id:"mcp-newer",name:"Docs tools",command:"docs-tools"})]);assert.deepEqual([both.length,both[1].id,both[1].for],[2,"mcp-new",{muse:true,cursor:true}]);
});

test("CONNECT-KEYS-01 d, LEDGER-SET-30: a classic web service with a variable for its key keeps that variable as on this computer, and the classic UI reads it back as it was",()=>{
  const list=listFrom([web()]);assert.deepEqual([list[0].kind,list[0].headers,list[0].variables],["web",[{name:"Authorization",value:"Bearer ${MCP_ACCESS_TOKEN}"}],[{name:"MCP_ACCESS_TOKEN",from:"computer"}]]);assert.deepEqual(entriesOf(list),[web()]);
  assert.deepEqual(withEntry(list,{id:"native-docs",runtime:"native",entry:web({bearerTokenEnv:"OTHER_NAME"})})[0].variables,[{name:"OTHER_NAME",from:"computer"}]);
  const plain=withEntry(list,{id:"native-docs",runtime:"native",entry:web({bearerTokenEnv:null})})[0];assert.deepEqual([plain.headers,plain.variables],[[],[]]);
});

test("CONNECT-SERVERS-01 a and b: a server added here stands for every harness, also one of tomorrow, and a harness's switch outlasts the server's own",()=>{
  let {list}=add([],docs);const harnesses=["native","codex","claude","cursor","grok","opencode","antigravity","muse","acorn"],who=()=>harnesses.filter(harness=>reaches(list[0],harness));assert.deepEqual(who(),harnesses);
  list=withFields(list,"mcp-1",{for:{cursor:false}}).list;assert.deepEqual(who(),harnesses.filter(name=>name!=="cursor"));list=withFields(list,"mcp-1",{on:false}).list;assert.deepEqual(who(),[]);list=withFields(list,"mcp-1",{on:true}).list;assert.deepEqual(who(),harnesses.filter(name=>name!=="cursor"));
  assert.deepEqual([add([],docs,{project:"p-7"}).server.on,withRemoved(list,"mcp-1")],[false,[]]);refused(()=>withFields(list,"mcp-9",{on:false}),"no-server",null);refused(()=>withFields(list,"mcp-1",{on:"yes"}),"no-change","on");refused(()=>withFields(list,"mcp-1",{for:{cursor:"no"}}),"no-change","for");
});

test("CONNECT-SERVER-01 c: a secret typed into an option, an address or a header is refused at its field with how to write it, and no refusal holds its value",()=>{
  const args=list=>()=>add([],{...files,args:list}),url=text=>()=>add([],{...docs,url:text}),header=(name,value)=>()=>add([],{...docs,headers:[{name,value}]});
  refused(args(["--token=abc"]),"option-secret","args",{option:"--token",example:"${TOKEN}"});refused(args(["--api-key","abc"]),"option-secret","args",{option:"--api-key",example:"${API_KEY}"});refused(args(["--header","Authorization: Bearer abc123"]),"option-secret","args",{option:"--header",example:"${HEADER}"});
  refused(url("https://mcp.example.com/mcp?api_key=abc"),"address-has-key","url",{example:"${API_KEY}"});refused(url("https://ada:pw@mcp.example.com/"),"address-has-key","url",{example:"${KEY}"});for(const text of ["mcp.example.com","ftp://mcp.example.com/","",null])refused(url(text),"bad-address","url");
  refused(header("Authorization","Bearer abc123"),"header-secret","headers",{names:["Authorization"],example:"${AUTHORIZATION}"});refused(header("X-Api-Key","abc"),"header-secret","headers",{names:["X-Api-Key"],example:"${X_API_KEY}"});
  // With a variable in its place each is taken, once the variable stands under Variables.
  refused(args(["--token=${TOKEN}"]),"no-variable","args",{names:["TOKEN"]});refused(url("https://mcp.example.com/mcp?api_key=${API_KEY}"),"no-variable","url",{names:["API_KEY"]});refused(header("Authorization","Bearer ${KEY}"),"no-variable","headers",{names:["KEY"]});
  const secret=name=>[{name,from:"secret",value:"abc"}];assert.deepEqual(add([],{...docs,url:"https://mcp.example.com/mcp?api_key=${API_KEY}",variables:secret("API_KEY")}).secrets,{API_KEY:"abc"});assert.deepEqual(add([],{...files,args:["--token","${TOKEN}","--verbose"],variables:secret("TOKEN")}).server.args,["--token","${TOKEN}","--verbose"]);
});

test("CONNECT-SERVER-01, CONNECT-KEYS-01: what is typed for a name, a program or a variable is refused by its code where it cannot be used, with nothing changed",()=>{
  const {list}=add([],files),variable=item=>()=>add([],{...files,variables:[item]});
  refused(()=>add(list,{...docs,name:"Files"}),"name-taken","name");refused(()=>add(list,{...docs,name:"trebell_repository"}),"name-own","name");refused(()=>add(list,{...docs,name:"  "}),"no-name","name");refused(()=>add(list,{...files,name:"b",command:" "}),"no-command","command");
  refused(()=>add(list,{name:"b"}),"nothing-found",null);refused(variable({name:"1ST",from:"value",value:"a"}),"bad-variable","variables",{names:["1ST"]});refused(variable({name:"BUILD_TOKEN",from:"value",value:"a"}),"name-needs-secret","variables",{names:["BUILD_TOKEN"]});refused(variable({name:"PROXY",from:"value",value:"http://ada:pw@proxy:8080"}),"value-needs-secret","variables",{names:["PROXY"]});
  assert.deepEqual(withFields(list,"mcp-1",{name:"Files"}).server.name,"Files");let full=[];for(let at=0;at<MOST_SERVERS;at++)full=add(full,{...docs,name:"docs "+at}).list;refused(()=>add(full,{...docs,name:"one more"}),"too-many",null);assert.equal(entriesOf(full).length,MOST_SERVERS);
});

test("CONNECT-SERVER-01 f, CONNECT-KEYS-01: a change of some fields leaves the others, a secret saved without a value stays the one that is there, and only what a server runs on asks for another look at it",()=>{
  const {list}=add([],{...files,folder:"~/notes",variables:[{name:"FILES_TOKEN",from:"secret",value:"abc"}]}),named=withFields(list,"mcp-1",{name:"Files"});
  assert.deepEqual([named.server,named.setUp],[{...list[0],name:"Files"},false]);const kept=withFields(list,"mcp-1",{variables:[{name:"FILES_TOKEN",from:"secret"},{name:"LEVEL",from:"value",value:"1"}]});assert.deepEqual([kept.secrets,kept.setUp,kept.server.folder],[{},true,"~/notes"]);
});

test("CONNECT-KEYS-01 a and b: a variable reaches the server from its value, this computer or the secrets, wherever it is named, and a server that lacks one is left out and says which",()=>{
  const {list}=add([],{...files,args:["--root","${FILES_ROOT}"],variables:[{name:"FILES_TOKEN",from:"secret",value:"abc"},{name:"FILES_ROOT",from:"computer"},{name:"LEVEL",from:"value",value:"1"}]}),env={FILES_ROOT:"H:/notes"},secrets={FILES_TOKEN:"abc"};
  assert.deepEqual(filledIn(list[0],{env,secrets}),{command:"npx",args:["--root","H:/notes"],folder:null,env:[{name:"FILES_TOKEN",value:"abc"},{name:"FILES_ROOT",value:"H:/notes"},{name:"LEVEL",value:"1"}]});assert.deepEqual([filledIn(list[0],{env}),filledIn(list[0],{env:{},secrets:{}})],[{missing:["FILES_TOKEN"]},{missing:["FILES_TOKEN","FILES_ROOT"]}]);
  // Of variables that are plain values alone too, in every server, however many are asked for one after the other.
  let plain=[];for(const name of ["a","b","c"])plain=add(plain,{...files,name,args:["${LEVEL}"],variables:[{name:"LEVEL",from:"value",value:"1"}]}).list;assert.deepEqual(sessionEntries(plain).map(({args})=>args),Array(18).fill(["1"]));
  const all=[...list,...listFrom([web(),program("cursor",{name:"plain"})])],entries=sessionEntries(all,{env,secretsOf:id=>id==="mcp-1"?secrets:{}});assert.deepEqual(entries.map(({name,runtime})=>[name,runtime]),[...["native","claude","cursor","grok","antigravity","muse"].map(runtime=>["files",runtime]),["plain","cursor"]]);
  assert.deepEqual(sessionEntries(listFrom([web()]),{env:{MCP_ACCESS_TOKEN:"key-1"}}),[{...web(),bearerTokenEnv:null,headers:{Authorization:"Bearer key-1"}}]);assert.deepEqual(sessionEntries(listFrom([program("cursor"),program("native")])),entriesOf(listFrom([program("cursor"),program("native")])));
});
