// The small program between a harness and a server (src/mcp-bridge.mjs, src/mcp-bridge-stdio.mjs; docs/ui-spec/18-connections.md CONNECT-REACH-01), started as
// a harness starts it, with the protocol's own client in the harness's place.
import test from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { McpAddresses } from "../src/mcp-address.mjs";
import { bridgeFor } from "../src/mcp-bridge.mjs";
import { mcpWeb, programDoing } from "./fixtures/mcp-stand-ins.mjs";

async function world(t,entries){
  let base="";const made=new McpAddresses({base:()=>base,entryOf:id=>entries[id]??null}),server=createServer((req,res)=>void made.handle(req,res,new URL(req.url,"http://a").pathname));
  await new Promise(resolve=>server.listen(0,"127.0.0.1",resolve));base=`http://127.0.0.1:${server.address().port}`;
  // A program ends before the folder it started in goes.
  const root=await mkdtemp(join(tmpdir(),"trebell-bridge-")),clients=[];t.after(async()=>{for(const client of clients)await client.close().catch(()=>{});made.close();server.closeAllConnections();await new Promise(resolve=>server.close(resolve));await rm(root,{recursive:true,force:true,maxRetries:20,retryDelay:100})});
  const start=async(address,more={})=>{
    const {command,args,env}=bridgeFor(address),transport=new StdioClientTransport({command,args,env:{...process.env,...Object.fromEntries(env.map(({name,value})=>[name,value])),...more},stderr:"pipe"});
    let said="";transport.stderr.on("data",part=>{said+=part});const client=new Client({name:"a-harness",version:"1"},{capabilities:{}});clients.push(client);
    try{await client.connect(transport)}catch(error){error.said=said;throw error}
    return {client,said:()=>said};
  };
  return {made,root,start};
}

test("CONNECT-REACH-01 b: a harness that takes no addresses lists and calls a web service's tools through the small program",async t=>{
  const docs=await mcpWeb({bearer:"right-key"});t.after(docs.close);const w=await world(t,{docs:{url:docs.url,headers:{Authorization:"Bearer right-key"}}}),{client}=await w.start(w.made.issue("docs").url);
  assert.deepEqual((await client.listTools()).tools.map(({name})=>name),["read","write"]);assert.deepEqual((await client.callTool({name:"read",arguments:{}})).content,[{type:"text",text:"called read"}]);
  docs.on.bearer="another";await assert.rejects(client.callTool({name:"read",arguments:{}}),/invalid key/);
});

test("CONNECT-REACH-01, CONNECT-KEYS-01: a program with a secret starts behind it with its variables in its folder, and neither the command, the options nor the variables handed to the harness hold the secret",async t=>{
  const entries={},w=await world(t,entries),{root}=w,got=join(root,"got.json"),{command,args}=programDoing("writes",got),address=w.made.issue("files");
  entries.files={command,args:[...args,"--token=s3cret"],folder:root,env:[{name:"FILES_TOKEN",value:"s3cret"}]};
  assert.doesNotMatch(JSON.stringify(bridgeFor(address.url)),/s3cret/);
  const {client}=await w.start(address.url,{FROM_THE_HARNESS:"yes"});assert.equal((await client.listTools()).tools.length,2);assert.deepEqual((await client.callTool({name:"write",arguments:{}})).content,[{type:"text",text:"called write"}]);
  const {env,cwd,args:options}=JSON.parse(await readFile(got,"utf8"));assert.deepEqual([env.FILES_TOKEN,env.FROM_THE_HARNESS,env.TREBELL_MCP_ADDRESS,options.at(-1)],["s3cret","yes",undefined,"--token=s3cret"]);assert.equal(cwd.toLowerCase(),root.toLowerCase());
});

test("CONNECT-REACH-01: the small program says why it cannot go on, and ends with the harness",async t=>{
  const w=await world(t,{files:{command:"no-such-program-here",args:[],folder:null,env:[]}}),gone=w.made.issue("files");
  await assert.rejects(w.start(gone.url),error=>/no-such-program-here is not on this computer/.test(error.said));gone.close();
  await assert.rejects(w.start(gone.url),error=>/not good any more/.test(error.said));
});
