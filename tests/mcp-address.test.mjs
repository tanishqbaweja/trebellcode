// The address of Trebell Code's own that a harness gets for a web service (src/mcp-address.mjs; docs/ui-spec/18-connections.md CONNECT-REACH-01), with a
// client of the protocol's own package in the harness's place and stand-ins for the services. Nothing outside this computer is reached.
import test from "node:test";
import assert from "node:assert/strict";
import { createServer, request } from "node:http";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import { McpAddresses } from "../src/mcp-address.mjs";
import { mcpWeb } from "./fixtures/mcp-stand-ins.mjs";

async function addresses(t,entries){
  const told=[],logged=[];let base="";const made=new McpAddresses({base:()=>base,entryOf:id=>entries[id]??null,told:(id,what)=>told.push([id,what]),cover:text=>String(text).replaceAll("right-key","[redacted]"),log:message=>logged.push(message)});
  const server=createServer((req,res)=>void made.handle(req,res,new URL(req.url,"http://a").pathname));await new Promise(resolve=>server.listen(0,"127.0.0.1",resolve));base=`http://127.0.0.1:${server.address().port}`;
  t.after(async()=>{made.close();server.closeAllConnections();await new Promise(resolve=>server.close(resolve))});
  const connect=async url=>{const client=new Client({name:"a-harness",version:"1"},{capabilities:{}});t.after(()=>client.close().catch(()=>{}));await client.connect(new StreamableHTTPClientTransport(new URL(url)));return client};
  return {made,told,logged,connect,base:()=>base};
}
const ask=(url,{method="POST",headers={},body}={})=>new Promise((resolve,reject)=>{
  const asked=request(url,{method,headers:{"content-type":"application/json",accept:"application/json, text/event-stream",...headers}},res=>{let text="";res.on("data",part=>{text+=part});res.on("end",()=>resolve({status:res.statusCode,text}))});asked.on("error",reject);asked.end(body);
});

test("CONNECT-REACH-01 a and d: a harness lists and calls a service's tools at its address, the service gets the headers of that moment, and the harness never has them",async t=>{
  const docs=await mcpWeb({bearer:"right-key-1"}),entries={docs:{url:docs.url,headers:{Authorization:"Bearer right-key-1"}}};t.after(docs.close);const w=await addresses(t,entries);
  const address=w.made.issue("docs"),client=await w.connect(address.url);assert.match(address.url,/^http:\/\/127\.0\.0\.1:\d+\/mcp\/[0-9a-f]{64}$/);
  const first=await client.listTools();assert.deepEqual(first.tools.map(({name})=>name),["read","write"]);
  assert.deepEqual((await client.callTool({name:"read",arguments:{}})).content,[{type:"text",text:"called read"}]);
  assert.ok(docs.asked.every(({headers})=>headers.authorization==="Bearer right-key-1"));assert.equal(docs.asked.some(({headers})=>JSON.stringify(headers).includes(address.url)),false);
  // The key is another one from now on, and the same connection goes on.
  docs.on.bearer="right-key-2";entries.docs={url:docs.url,headers:{Authorization:"Bearer right-key-2"}};
  assert.deepEqual((await client.callTool({name:"write",arguments:{}})).content,[{type:"text",text:"called write"}]);
  // Without a page left to read, the list says how many tools there are.
  docs.on.tools=["one"];await client.listTools();assert.deepEqual(w.told.at(-1),["docs",{tools:1}]);assert.doesNotMatch(JSON.stringify([w.told,w.logged]),/right-key/);
});

test("CONNECT-REACH-01: a service of the protocol's form before today's is reached all the same, and one that refuses or is away is told as that, with its secret covered",async t=>{
  const older=await mcpWeb({older:true,bearer:"right-key"}),locked=await mcpWeb({bearer:"right-key"}),entries={older:{url:older.url,headers:{Authorization:"Bearer right-key"}},locked:{url:locked.url,headers:{Authorization:"Bearer wrong"}},away:{url:"http://127.0.0.1:9/mcp",headers:{}}};
  t.after(older.close);t.after(locked.close);const w=await addresses(t,entries);
  const client=await w.connect(w.made.issue("older").url);assert.equal((await client.listTools()).tools.length,2);assert.deepEqual((await client.callTool({name:"search",arguments:{}})).content,[{type:"text",text:"called search"}]);
  await assert.rejects(w.connect(w.made.issue("locked").url),/invalid key/);assert.deepEqual([w.told.at(-1)[0],w.told.at(-1)[1].last.status],["locked",401]);
  await assert.rejects(w.connect(w.made.issue("away").url));assert.equal(w.told.at(-1)[0],"away");assert.ok(w.told.at(-1)[1].last.away);
  await assert.rejects(w.connect(w.made.issue("gone").url),/not set up any more/);
});

test("CONNECT-REACH-01: an address is good for its session alone, for this computer and never for a page",async t=>{
  const docs=await mcpWeb();t.after(docs.close);const w=await addresses(t,{docs:{url:docs.url,headers:{}},files:{command:"npx",args:["-y"],folder:null,env:[{name:"TOKEN",value:"s"}]}}),address=w.made.issue("docs"),client=await w.connect(address.url);await client.listTools();
  const hello=JSON.stringify({jsonrpc:"2.0",id:1,method:"initialize",params:{protocolVersion:"2025-06-18",capabilities:{},clientInfo:{name:"x",version:"1"}}});
  assert.equal((await ask(address.url,{body:hello,headers:{origin:"http://127.0.0.1:1"}})).status,403);assert.equal((await ask(w.base()+"/mcp/"+"0".repeat(64),{body:hello})).status,403);
  assert.equal((await ask(address.url,{body:JSON.stringify({jsonrpc:"2.0",id:1,method:"tools/list"})})).status,400);assert.equal((await ask(address.url,{body:hello,headers:{"mcp-session-id":"gone"}})).status,404);assert.equal((await ask(address.url,{body:"{"})).status,400);
  // A program's set-up is given to whoever has its ticket, and a service has none.
  const files=w.made.issue("files");assert.deepEqual(JSON.parse((await ask(files.url+"/program",{method:"GET"})).text),{command:"npx",args:["-y"],folder:null,env:[{name:"TOKEN",value:"s"}]});assert.equal((await ask(address.url+"/program",{method:"GET"})).status,404);
  address.close();files.close();assert.equal((await ask(address.url,{body:hello})).status,403);assert.equal((await ask(files.url+"/program",{method:"GET"})).status,403);await assert.rejects(client.listTools());
});
