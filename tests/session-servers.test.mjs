// What a session of each harness gets of the person's MCP servers (src/session-servers.mjs; docs/ui-spec/18-connections.md CONNECT-REACH-01). Nothing is started.
import test from "node:test";
import assert from "node:assert/strict";
import { networkInterfaces } from "node:os";
import { addressElsewhere, handed, serversFor, withoutWords } from "../src/session-servers.mjs";

const SECRET="s3cret-value",same={environmentId:null,on:true,for:{},rest:true,variables:[]};
const files={...same,id:"mcp-files",name:"files",kind:"program",command:"npx",args:["-y","@example/files-mcp"],folder:null,variables:[{name:"LEVEL",from:"value",value:"1"}]};
const keyed={...files,id:"mcp-keyed",name:"keyed files",args:["--token=${TOKEN}"],variables:[{name:"TOKEN",from:"secret"}]};
const docs={...same,id:"mcp-docs",name:"docs",kind:"web",url:"https://mcp.example.com/mcp",headers:[{name:"Authorization",value:"Bearer ${KEY}"}],variables:[{name:"KEY",from:"secret"}]};
const LIST=[files,keyed,docs],secretsOf=id=>({"mcp-keyed":{TOKEN:SECRET},"mcp-docs":{KEY:SECRET}}[id]??{}),address=id=>"http://127.0.0.1:3210/mcp/ticket-of-"+id,behind=url=>({command:"node",args:["bridge"],env:[{name:"AT",value:url}]});
const given=(harness,list=LIST,options={})=>{const {servers}=serversFor(list,harness,{env:{},secretsOf,...options});return handed(servers,harness,{address,bridge:behind,...options})};

test("CONNECT-REACH-01 a and f: each harness is handed a program and a web service in its own way, a web service by an address of Trebell Code's own, and none of them a secret",()=>{
  const plain={command:"npx",args:["-y","@example/files-mcp"],env:[{name:"LEVEL",value:"1"}]},at=id=>address("mcp-"+id);
  assert.deepEqual(given("codex"),{"mcp_servers.files":{command:"npx",args:["-y","@example/files-mcp"],env:{LEVEL:"1"}},"mcp_servers.keyed_files":{command:"node",args:["bridge"],env:{AT:at("keyed")}},"mcp_servers.docs":{url:at("docs")}});
  assert.deepEqual(given("claude"),{files:{type:"stdio",command:"npx",args:["-y","@example/files-mcp"],env:{LEVEL:"1"}},"keyed files":{type:"stdio",command:"node",args:["bridge"],env:{AT:at("keyed")}},docs:{type:"http",url:at("docs")}});
  assert.deepEqual(given("opencode"),[{name:"files",config:{type:"local",command:["npx","-y","@example/files-mcp"],environment:{LEVEL:"1"},enabled:true}},{name:"keyed files",config:{type:"local",command:["node","bridge"],environment:{AT:at("keyed")},enabled:true}},{name:"docs",config:{type:"remote",url:at("docs"),enabled:true,oauth:false}}]);
  assert.deepEqual(given("muse"),[{name:"files",...plain},{name:"keyed files",...behind(at("keyed"))},{name:"docs",url:at("docs")}]);
  for(const harness of ["cursor","grok","antigravity"])assert.deepEqual(given(harness),[{name:"files",...plain},{name:"keyed files",...behind(at("keyed"))},{type:"http",name:"docs",url:at("docs"),headers:[],otherwise:{name:"docs",...behind(at("docs"))}}]);
  for(const harness of ["codex","claude","opencode","muse","cursor","grok","antigravity"])assert.doesNotMatch(JSON.stringify(given(harness)),new RegExp(SECRET+"|example\\.com"));
});

test("CONNECT-REACH-01: Codex gets _ for what it takes in no name and a number after one its own settings have, and a folder goes along where a harness has a place for it",()=>{
  const named=name=>({...files,id:"mcp-"+name,name});assert.deepEqual(Object.keys(given("codex",[named("my docs!"),named("my_docs_"),named("files")],{taken:["files","files_2"]})),["mcp_servers.my_docs_","mcp_servers.my_docs__2","mcp_servers.files_3"]);
  const inFolder=[{...files,folder:"H:/notes"}];assert.equal(given("codex",inFolder)["mcp_servers.files"].cwd,"H:/notes");assert.deepEqual(given("claude",inFolder).files,{type:"stdio",command:"node",args:["bridge"],env:{AT:address("mcp-files")}});
});

test("CONNECT-REACH-01 c, CONNECT-KEYS-01 b: a server that is off, for another harness or of another place is not there, and one that lacks something is named with what",()=>{
  const list=[{...files,on:false},{...files,id:"b",for:{claude:false}},{...files,id:"c",environmentId:"wsl"},{...files,id:"d",rest:false,for:{claude:true}},{...keyed,id:"e",variables:[{name:"TOKEN",from:"computer"},{name:"MORE",from:"secret"}]},{...docs,id:"f",name:"signs in"},{...docs,id:"g",name:"wants a key",variables:[],headers:[]},{...docs,id:"h",name:"was away",variables:[],headers:[]}];
  const known={f:{state:"signed-out"},g:{state:"no-key",why:"asks-key"},h:{state:"failed",why:"away"}},{servers,without}=serversFor(list,"claude",{env:{},secretsOf:()=>({KEY:"k"}),knownOf:id=>known[id]});
  assert.deepEqual(servers.map(({id})=>id),["d","h"]);assert.deepEqual(without,[{server:"keyed files",id:"e",why:"not-set",facts:{names:["TOKEN","MORE"]}},{server:"signs in",id:"f",why:"signed-out",facts:{}},{server:"wants a key",id:"g",why:"asks-key",facts:{}}]);
  assert.deepEqual(without.map(item=>withoutWords(item)),["Went without keyed files: TOKEN, MORE are not set.","Went without signs in: it needs you to sign in.","Went without wants a key: it wants a key."]);
  assert.deepEqual(serversFor([files],"opencode",{elsewhere:"https://team.example.com"}),{servers:[],without:[{server:"files",id:"mcp-files",why:"elsewhere",facts:{address:"https://team.example.com"}}],print:serversFor([],"opencode").print});
  assert.deepEqual(serversFor(list,"claude",{environmentId:"wsl",env:{}}).servers.map(({id})=>id),["c"]);
});

test("CONNECT-REACH-01 d and e: another key or sign-in is no other set, another switch, name, program or variable is",()=>{
  const print=(list,options={})=>serversFor(list,"codex",{env:{},secretsOf,...options}).print,now=print(LIST);
  assert.equal(print([files,keyed,{...docs,url:"https://other.example.com/mcp"}],{secretsOf:id=>id==="mcp-docs"?{KEY:"another"}:secretsOf(id)}),now);
  for(const list of [[files,keyed],[files,keyed,{...docs,name:"papers"}],[{...files,args:[]},keyed,docs],[docs,files,keyed]])assert.notEqual(print(list),now);
  assert.notEqual(print(LIST,{secretsOf:id=>id==="mcp-keyed"?{TOKEN:"another"}:secretsOf(id)}),now,"a program has its variables from its start");assert.doesNotMatch(now,new RegExp(SECRET));
});

test("CONNECT-REACH-01: an OpenCode server the person runs counts as this computer by any of its own addresses, and one on another computer goes without each server, with where it is",()=>{
  const own=Object.values(networkInterfaces()).flat().find(({family,internal})=>family==="IPv4"&&!internal)?.address;
  for(const url of [null,"","no address","http://127.0.0.1:4096","http://localhost:4096/","http://[::1]:4096",...(own?[`http://${own}:4096`]:[])])assert.equal(addressElsewhere(url),null,String(url));
  assert.equal(addressElsewhere("https://me:pass@team.example.com:4096/base"),"team.example.com:4096","neither a name nor a password of the address is said");
  assert.equal(withoutWords({server:"files",why:"elsewhere",facts:{address:"team.example.com:4096"}}),"Went without files: the OpenCode server at team.example.com:4096 runs on another computer.");
});

test("CONNECT-REACH-01: in a WSL system or on a linked computer a harness calls a service itself, with its headers, and no small program is asked for there",()=>{
  const there=[{...keyed,environmentId:"wsl"},{...docs,environmentId:"wsl"}],given=harness=>handed(serversFor(there,harness,{environmentId:"wsl",env:{},secretsOf}).servers,harness,{address,bridge:()=>assert.fail("not there"),there:true});
  const program={command:"npx",args:["--token="+SECRET],env:[{name:"TOKEN",value:SECRET}]};
  assert.deepEqual(given("cursor"),[{name:"keyed files",...program},{type:"http",name:"docs",url:docs.url,headers:[{name:"Authorization",value:"Bearer "+SECRET}],otherwise:null}]);
  assert.deepEqual(given("codex"),{"mcp_servers.keyed_files":{...program,env:{TOKEN:SECRET}},"mcp_servers.docs":{url:docs.url,http_headers:{Authorization:"Bearer "+SECRET}}});
  assert.deepEqual(given("claude").docs,{type:"http",url:docs.url,headers:{Authorization:"Bearer "+SECRET}});
});
