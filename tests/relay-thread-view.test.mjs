import test from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { attachAgentRelay } from "../src/agent-relay.mjs";
import { AgentThreadStore } from "../src/agent-thread-store.mjs";
import { frameIssues, helloResult, WINDOW_REQUESTS } from "../src/ui-protocol/index.mjs";
import { EVERY_FEATURE, openWindow, refused } from "./fixtures/timeline-window.mjs";

const method="trebell/thread/view";
const owners=["claude","cursor","grok","opencode","muse","antigravity"];

async function fixture(t,harnessTextSegments){
  const root=await mkdtemp(join(tmpdir(),"trebell-view-"));
  const store=new AgentThreadStore({...process.env,TREBELL_HOME:join(root,"home")});
  const probes=[],windows=[];
  const runtimeManager={
    activeRuntime:()=>"native",instances:()=>owners.map(kind=>({id:`${kind}-default`,kind,enabled:true})),
    probe:async instance=>{probes.push(instance.kind);throw new Error("Opening a transcript must not start a harness.")},
  };
  const server=createServer((_req,res)=>{res.writeHead(404);res.end()});
  const relay=attachAgentRelay(server,{runtimeManager,threadStore:store,terminals:{},state:{settings:()=>({}),threadMeta:()=>({})},harnessTextSegments});
  t.after(async()=>{
    for(const window of windows)window.close();
    await relay.close();await new Promise(resolve=>server.close(resolve));store.close();
    await rm(root,{recursive:true,force:true,maxRetries:8,retryDelay:100});
    assert.deepEqual(probes,[],"no runtime discovery, session start or sign-in");
  });
  await new Promise((resolve,reject)=>server.listen(0,"127.0.0.1",resolve).once("error",reject));
  const open=async hello=>{
    const window=await openWindow(`ws://127.0.0.1:${server.address().port}/api/agent/ws`,hello);
    windows.push(window);return window;
  };
  const seed=runtime=>store.create({runtime,cwd:root,providerSessionId:`stored-${runtime}`,name:`Saved ${runtime}`}).id;
  return {store,open,seed};
}

test("WIRE-HELLO-01: the relay advertises only its own supported transcript readers, and only with the complete timeline handshake",async t=>{
  const {open,seed}=await fixture(t,[...owners,"native","codex","future","claude"]);
  const threadId=seed("claude"),next=await open(EVERY_FEATURE);
  assert.deepEqual(next.hello.relayThreads.toSorted(),owners.toSorted());
  assert.deepEqual(helloResult.parse(next.hello).relayThreads,next.hello.relayThreads);
  // Codex is in the list only where the server follows its threads (tests/codex-threads.test.mjs): this relay has no host for them.
  assert.equal(helloResult.safeParse({...next.hello,relayThreads:["native"]}).success,false);
  assert.deepEqual(await next.request("trebell/hello",{protocol:1,accepts:[]}),next.hello);
  for(const missing of ["timeline","segments","streamIdentity","itemRead"]){
    const partial=await open({...EVERY_FEATURE,accepts:EVERY_FEATURE.accepts.filter(f=>f!==missing)});
    assert.equal(partial.hello.relayThreads,undefined,missing);
    await refused(partial.request(method,{threadId}),-32601);
  }
  await refused((await open()).request(method,{threadId}),-32601);
  for(const owner of ["native","codex","future"])await refused(next.request(method,{threadId:seed(owner)}),-32602);
  await refused(next.request(method,{threadId:"missing"}),-32602);
  await refused(next.request(method,{}),-32602);
  for(const params of [{threadId:[threadId]},{threadId,excludeTurns:false},{threadId,model:"other"}]){
    assert.equal(WINDOW_REQUESTS[method].params.safeParse(params).success,false);
    await refused(next.request(method,params),-32602);
  }
});

test("WIRE-HELLO-01: the minimum read capabilities cover just the configured owners, independently of submit and the feed",async t=>{
  const {open,seed}=await fixture(t,["muse","codex",["claude"],"muse"]);
  const window=await open({protocol:1,accepts:["timeline","segments","streamIdentity","itemRead"]});
  assert.deepEqual(window.hello.relayThreads,["muse"]);
  assert.equal(helloResult.safeParse({...window.hello,features:["timeline"]}).success,false);
  const viewed=await window.request(method,{threadId:seed("muse")});
  assert.equal(viewed.thread.runtime,"muse");
  await refused(window.request(method,{threadId:seed("claude")}),-32602);
});

test("WIRE-RESUME-01: an unconfigured relay neither advertises nor serves a transcript view",async t=>{
  const {open,seed}=await fixture(t,[]),window=await open(EVERY_FEATURE);
  assert.equal(window.hello.relayThreads,undefined);
  await refused(window.request(method,{threadId:seed("cursor")}),-32601);
});

test("WIRE-RESUME-01: viewing saved relay threads is paged, never starts a session and cannot touch the thread's activity",async t=>{
  const {open,seed,store}=await fixture(t,owners),window=await open(EVERY_FEATURE);
  assert.ok(WINDOW_REQUESTS[method]);
  for(const owner of owners){
    const threadId=seed(owner),turn=store.addTurn(threadId,{inputText:"Check my project"});
    store.addItem(threadId,turn.id,{type:"agentMessage",id:`assistant-${turn.id}`,text:"Saved answer"});
    store.finishTurn(threadId,turn.id);
    const before=store.get(threadId);
    const viewed=await window.request(method,{threadId});
    assert.deepEqual(frameIssues({id:10,result:viewed},{from:"server",method}),[]);
    assert.equal(viewed.thread.id,threadId);assert.equal(viewed.thread.runtime,owner);
    assert.equal(viewed.thread.historyMode,"paginated");assert.deepEqual(viewed.thread.turns,[]);
    assert.equal(viewed.liveTurn,undefined);
    const page=await window.request("thread/turns/list",{threadId,limit:20,sortDirection:"desc",itemsView:"full"});
    assert.equal(page.data[0].items.at(-1).text,"Saved answer");
    assert.deepEqual(store.get(threadId),before);
  }
});
