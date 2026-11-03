import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createServer } from "node:http";
import { AgentRuntimeManager } from "../src/agent-runtime-manager.mjs";
import { createGuiServer } from "../src/gui-server.mjs";
import { ProviderManager } from "../src/provider-manager.mjs";
import { TrebellStateStore } from "../src/trebell-state.mjs";

// The 2.1.4 demo check (D214-2): a wrong Meta key typed over the working one was saved (provider-secrets.json) before Meta was asked,
// and put back only after the refusal, so a model list asked for meanwhile went out with the wrong key (two overlapping 401s), a
// crash in that window would have left the wrong key saved, and the card kept reading "key check failed" while the working key ran.
const savedKey=root=>{const file=join(root,"provider-secrets.json");return existsSync(file)?JSON.parse(readFileSync(file,"utf8")).meta??null:null};

test("a typed key is checked with that key alone, and saved only once the provider answers to it",async()=>{
  const root=mkdtempSync(join(tmpdir(),"trebell-key-check-order-")),working="meta-working-key-fixture-123456",wrong="meta-wrong-key-fixture-654321";
  const requests=[],during=[];let manager=null;
  const fetchFn=async(url,init={})=>{
    const key=String(init.headers?.Authorization||"").replace(/^Bearer /,"");requests.push({url:String(url),key});
    if(key===wrong){
      // While the wrong key is being checked, nothing about it is saved or in use, and a model list asked for meanwhile goes out
      // with the working key (asked once; a list that went out with the wrong key is refused, as Meta refused it).
      if(!during.length){
        during.push({saved:savedKey(root),inUse:manager.key("meta")});
        const listed=await manager.models("meta").then(list=>list.models,error=>"refused: "+error.message);during.push({concurrentModels:listed});
      }
      return new Response(JSON.stringify({error:{message:"Unauthorized",type:"authentication_error"}}),{status:401});
    }
    if(key===working)return Response.json({data:[{id:"muse-spark-1.3"}]});
    return new Response("{}",{status:401});
  };
  try{
    manager=new ProviderManager({env:{TREBELL_HOME:root},fetchFn});
    // The working key: one model list, asked with it, and the key is saved after it answered.
    assert.deepEqual((await manager.checkKey("meta",working)).models,["muse-spark-1.3"]);
    assert.equal(requests.length,1,"one GET /v1/models per check");assert.equal(requests[0].key,working);
    assert.equal(savedKey(root),working);
    // A wrong key typed over it: refused, with the working key saved and in use throughout.
    requests.length=0;
    const refusal=await manager.checkKey("meta",wrong).then(()=>null,error=>error.message);
    assert.deepEqual(during,[{saved:working,inUse:working},{concurrentModels:["muse-spark-1.3"]}]);
    assert.equal(refusal,"Meta Model API refused the key you typed (HTTP 401: Unauthorized). It was not saved, and the earlier key stays in use.");
    assert.deepEqual(requests.map(item=>item.key===wrong?"wrong":item.key===working?"working":"other"),["wrong","working"]);
    assert.equal(manager.key("meta"),working);assert.equal(savedKey(root),working);
    // The card reads the working key's state: the refusal is not kept while that key is in use.
    assert.equal(manager.status("meta").keyCheck,null);assert.equal(manager.status("meta").hasKey,true);
    assert.doesNotMatch(readFileSync(join(root,"provider-secrets.json"),"utf8"),/meta-wrong-key/);
    // With no key in use, the refusal is kept, so Settings can still say why after it is left.
    manager.setKey("meta","");
    await assert.rejects(manager.checkKey("meta",wrong),error=>error.message==="HTTP 401: Unauthorized. The key was not saved.");
    assert.equal(manager.status("meta").keyCheck.status,401);assert.equal(manager.hasKey("meta"),false);assert.equal(savedKey(root),null);
  }finally{rmSync(root,{recursive:true,force:true})}
});

test("a relay's key check with a fixed model list asks with the typed key and saves it once the relay answers",async()=>{
  const root=mkdtempSync(join(tmpdir(),"trebell-key-check-relay-")),typed="jw-typed-key-fixture-123456";const seen=[];
  try{
    const manager=new ProviderManager({env:{TREBELL_HOME:root},fetchFn:async(url,init={})=>{
      seen.push({saved:existsSync(join(root,"provider-secrets.json"))?JSON.parse(readFileSync(join(root,"provider-secrets.json"),"utf8")).justworker??null:null,key:init.headers?.["x-api-key"]});
      return new Response("not here",{status:404});
    }});
    const catalog=await manager.checkKey("justworker",typed);
    assert.deepEqual(seen,[{saved:null,key:typed}],"asked with the typed key before it was saved");
    assert.deepEqual(catalog.models,["claude-opus-4-8"]);assert.equal(manager.key("justworker"),typed);
  }finally{rmSync(root,{recursive:true,force:true})}
});

// What Settings shows: the save of a wrong key typed over the working one answers with what happened to the typed key, and the card's
// provider status (GET /api/providers) keeps reading the working key, with no refusal kept.
async function freePort(){const server=createServer();await new Promise((resolve,reject)=>server.listen(0,"127.0.0.1",resolve).once("error",reject));const port=server.address().port;await new Promise(resolve=>server.close(resolve));return port}
test("Settings says a wrong key typed over the working one was refused and the earlier key stays in use, and reads that key as ready",async()=>{
  const root=mkdtempSync(join(tmpdir(),"trebell-key-over-working-gui-")),working="sk-ant-working-fixture-123456",wrong="sk-ant-wrong-fixture-654321",busy="sk-ant-busy-fixture-529529",probe=AgentRuntimeManager.prototype.probe;
  const env={...Object.fromEntries(Object.entries(process.env).filter(([name])=>!/API_KEY$/.test(name))),TREBELL_HOME:root,TREBELL_HISTORY_DISABLE_CLAUDE:"1",CODEX_HOME:join(root,"codex-home"),CLAUDE_CONFIG_DIR:join(root,"claude-config")};
  const state=new TrebellStateStore(env);state.updateSettings({agentRuntime:"native",agentRuntimeInstanceId:"native-default",modelProvider:"anthropic",onboardingComplete:true});state.close?.();
  AgentRuntimeManager.prototype.probe=async function(instanceOrKind,options){
    const kind=String((typeof instanceOrKind==="string"?instanceOrKind:instanceOrKind?.kind)||"").trim().toLowerCase();
    if(kind==="native")return probe.call(this,instanceOrKind,options);
    return {id:typeof instanceOrKind==="string"?kind+"-default":instanceOrKind.id,kind,name:kind,available:false,installed:false,authenticated:null,account:null,version:null,message:"Not installed in this test."};
  };
  const fetchFn=async(input,init={})=>{
    const url=String(input instanceof URL?input.href:input?.url||input),key=init.headers?.["x-api-key"];
    if(url.endsWith("/v1/models")&&key===busy)return new Response(JSON.stringify({type:"error",error:{type:"overloaded_error",message:"Overloaded"}}),{status:529});
    if(url.endsWith("/v1/models"))return key===working?Response.json({data:[{type:"model",id:"claude-haiku-5-5",max_tokens:128000}]}):new Response(JSON.stringify({type:"error",error:{type:"authentication_error",message:"invalid x-api-key"}}),{status:401});
    throw new Error("Unexpected external request: "+url);
  };
  const [port,appPort]=await Promise.all([freePort(),freePort()]);
  const gui=await createGuiServer({port,appPort,mock:false,env,fetchFn});
  const post=body=>fetch(gui.url+"/api/providers",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(body)});
  try{
    assert.equal((await post({provider:"anthropic",apiKey:working})).status,200);
    const refused=await post({provider:"anthropic",apiKey:wrong});
    assert.equal(refused.status,400);
    assert.equal((await refused.json()).error,"Anthropic API refused the key you typed (HTTP 401: invalid x-api-key). It was not saved, and the earlier key stays in use.");
    const providers=await fetch(gui.url+"/api/providers").then(response=>response.json());
    assert.equal(providers.status.hasKey,true);assert.equal(providers.status.ready,true);assert.equal(providers.status.keyCheck,null);
    assert.doesNotMatch(JSON.stringify(providers),/sk-ant-wrong|sk-ant-working/);
    // One Anthropic could not check because it was overloaded is not said to be refused.
    const unchecked=await post({provider:"anthropic",apiKey:busy});
    assert.equal(unchecked.status,400);
    assert.equal((await unchecked.json()).error,"Anthropic API could not check the key you typed right now (HTTP 529: Overloaded). It was not saved, and the earlier key stays in use. Try again in a few minutes.");
    const after=await fetch(gui.url+"/api/providers").then(response=>response.json());
    assert.equal(after.status.ready,true);assert.equal(after.status.keyCheck,null);
    // With no key in use, the refusal stays the card's state, as before.
    await post({provider:"anthropic",apiKey:""});
    const alone=await post({provider:"anthropic",apiKey:wrong});
    assert.equal((await alone.json()).error,"Anthropic API key check failed: HTTP 401: invalid x-api-key. The key was not saved.");
    assert.equal((await fetch(gui.url+"/api/providers").then(response=>response.json())).status.keyCheck.status,401);
  }finally{try{await gui.close()}finally{AgentRuntimeManager.prototype.probe=probe;rmSync(root,{recursive:true,force:true,maxRetries:20,retryDelay:250})}}
});

// A provider that was busy or failing when the typed key was checked (a rate limit, an overload, a server error) did not check it:
// the words say so and when to try again, never that the provider refused the key.
test("a key typed over the working one that the provider could not check right now is not said to be refused",async()=>{
  const root=mkdtempSync(join(tmpdir(),"trebell-key-check-busy-")),working="sk-ant-working-fixture-123456";
  const answers={
    [working]:()=>Response.json({data:[{type:"model",id:"claude-haiku-5-5",max_tokens:128000}]}),
    "sk-ant-typed-fixture-529":()=>new Response(JSON.stringify({type:"error",error:{type:"overloaded_error",message:"Overloaded"}}),{status:529}),
    "sk-ant-typed-fixture-429":()=>new Response(JSON.stringify({type:"error",error:{type:"rate_limit_error",message:"Number of requests has exceeded your rate limit"}}),{status:429}),
    "sk-ant-typed-fixture-500":()=>new Response(JSON.stringify({type:"error",error:{type:"api_error",message:"Internal server error"}}),{status:500}),
    "sk-ant-typed-fixture-403":()=>new Response(JSON.stringify({type:"error",error:{type:"permission_error",message:"Your API key does not have permission to use the specified resource."}}),{status:403}),
  };
  try{
    const manager=new ProviderManager({env:{TREBELL_HOME:root},fetchFn:async(url,init={})=>answers[init.headers?.["x-api-key"]]()});
    await manager.checkKey("anthropic",working);
    for(const [typed,words] of [
      ["sk-ant-typed-fixture-529","Anthropic API could not check the key you typed right now (HTTP 529: Overloaded). It was not saved, and the earlier key stays in use. Try again in a few minutes."],
      ["sk-ant-typed-fixture-429","Anthropic API could not check the key you typed right now (HTTP 429: Number of requests has exceeded your rate limit). It was not saved, and the earlier key stays in use. Try again in a minute."],
      ["sk-ant-typed-fixture-500","Anthropic API could not check the key you typed right now (HTTP 500: Internal server error). It was not saved, and the earlier key stays in use. Try again in a few minutes."],
      // A refusal is still one.
      ["sk-ant-typed-fixture-403","Anthropic API refused the key you typed (HTTP 403: Your API key does not have permission to use the specified resource). It was not saved, and the earlier key stays in use."],
    ]){
      await assert.rejects(manager.checkKey("anthropic",typed),error=>{assert.equal(error.message,words);assert.equal(error.keptKey,true);return true});
      assert.equal(manager.key("anthropic"),working);assert.equal(manager.status("anthropic").keyCheck,null);
    }
  }finally{rmSync(root,{recursive:true,force:true})}
});
