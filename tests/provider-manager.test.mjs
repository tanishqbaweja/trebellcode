import test from "node:test";
import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DEFAULT_MODEL_PROVIDER, MODEL_PROVIDERS, ProviderManager, normalizeProviderId } from "../src/provider-manager.mjs";
import { RETIRED_MODEL_PROVIDERS } from "../src/legacy-provider-migration.mjs";
import { compactBatchEvidencePrecommitProviderMessages } from "../src/native-agent-loop.mjs";
import { nativeRequestMetrics, NATIVE_TOOL_SCHEMA_FINGERPRINT } from "../src/native-request-metrics.mjs";
import { NATIVE_OPENAI_CONTINUATION_IDENTITY } from "../src/openai-response-continuation.mjs";
import { OpenAiResponsesWebSocket } from "../src/openai-responses-websocket.mjs";
import { NATIVE_CHAT_MESSAGE_CACHE_IDENTITY } from "../src/provider-turn.mjs";

// The Codex version every AgentRouter request names, which the app fixes at 0.155.1 (the version the Codex package it used to ship
// had), so the requests stay as they were.
const AGENTROUTER_CLIENT_VERSION="0.155.1";

function abortingFetch(seen) {
  return async (url, init = {}) => {
    seen.push({ url, signal: init.signal });
    return await new Promise((resolve, reject) => {
      const signal = init.signal;
      const aborted = () => reject(signal.reason);
      if (signal?.aborted) return aborted();
      signal?.addEventListener?.("abort", aborted, { once: true });
    });
  };
}

test("provider keys are stored separately and never returned by definitions", () => {
  const root=mkdtempSync(join(tmpdir(),"trebell-provider-"));
  const env={...process.env,TREBELL_HOME:root};
  const manager=new ProviderManager({env,fetchFn:async()=>new Response("{}")});
  manager.setKey("agentrouter","ar-secret");
  assert.equal(manager.hasKey("agentrouter"),true);
  assert.equal(manager.keyFor("agentrouter").key,"ar-secret");
  const def=manager.definitions().find(x=>x.id==="agentrouter");
  assert.equal(def.hasKey,true);
  assert.deepEqual(def.protocolCompatibility,["openai-chat-completions"]);
  assert.equal("apiKey" in def,false);
  const stored=readFileSync(join(root,"provider-secrets.json"),"utf8");
  assert.match(stored,/ar-secret/);
});

test("OpenAI completion judge forks onto a different WebSocket stream without advancing the coding lane",async()=>{
  const root=mkdtempSync(join(tmpdir(),"trebell-provider-judge-fork-")),calls=[];
  try{
    const manager=new ProviderManager({
      env:{TREBELL_HOME:root},
      openAiResponsesWebSocketFactory:()=>({request:async(body,{streamId}={})=>{
        calls.push({body,streamId});
        const index=calls.length,text=index===2?'(structured judge)':'coding-'+index;
        return {requestBytes:10,response:{id:"fork-resp-"+index,model:body.model,status:"completed",output:[{type:"message",role:"assistant",content:[{type:"output_text",text}]}],usage:{input_tokens:12,output_tokens:2,total_tokens:14}},telemetry:{responseBytes:10,totalLatencyMs:1}};
      }}),
      fetchFn:async()=>{throw new Error("Healthy judge fork must stay on WebSocket")},
    });manager.setKey("openai","test-key");
    const identity={},first={role:"user",content:"Make a safe coding change"},sourceMeta={sessionId:"native-judge-test"};
    const initial=await manager.turn("openai",{model:"gpt-5.6",messages:[first],tools:[],metadata:sourceMeta,[NATIVE_OPENAI_CONTINUATION_IDENTITY]:identity},{streamResponses:true});
    const history=[first,{role:"assistant",content:initial.text}];
    await manager.turn("openai",{model:"gpt-5.6",messages:[...history,{role:"developer",content:"Independently audit the result"}],tools:[],metadata:{...sourceMeta,sessionId:"gate-native-judge-test",completionGate:true},openAiContinuationResponseId:initial.id,promptCacheComparisonResponseId:initial.id,[NATIVE_OPENAI_CONTINUATION_IDENTITY]:identity},{streamResponses:true});
    await manager.turn("openai",{model:"gpt-5.6",messages:[...history,{role:"developer",content:"Continue the original coding work"}],tools:[],metadata:sourceMeta,openAiContinuationResponseId:initial.id,promptCacheComparisonResponseId:initial.id,[NATIVE_OPENAI_CONTINUATION_IDENTITY]:identity},{streamResponses:true});
    assert.deepEqual(calls.map(call=>call.streamId),["native-judge-test","gate-native-judge-test","native-judge-test"]);
    assert.equal(calls[1].body.previous_response_id,initial.id,"judge should reuse the cached source response");
    assert.equal(calls[2].body.previous_response_id,initial.id,"coding lane must resume the original response, not the judge");
    manager.close();
  }finally{rmSync(root,{recursive:true,force:true})}
});

test("OpenAI judge without a usable WebSocket safely sends full HTTP input without a foreign cache comparison",async()=>{
  const root=mkdtempSync(join(tmpdir(),"trebell-provider-judge-fallback-")),env={TREBELL_HOME:root},httpBodies=[];
  try{
    const manager=new ProviderManager({env,
      openAiResponsesWebSocketFactory:()=>({request:async body=>({requestBytes:10,response:{id:"fallback-source-response",model:body.model,status:"completed",output:[{type:"message",role:"assistant",content:[{type:"output_text",text:"Implemented"}]}],usage:{}},telemetry:{responseBytes:10,totalLatencyMs:1}})}),
      fetchFn:async(_url,init)=>{const body=JSON.parse(init.body);httpBodies.push(body);return Response.json({id:"fallback-judge",model:body.model,status:"completed",output:[{type:"message",role:"assistant",content:[{type:"output_text",text:"verified"}]}],usage:{}})}
    });manager.setKey("openai","test-key");
    const identity={},user={role:"user",content:"Implement and then audit"},meta={sessionId:"native-fallback"};
    const initial=await manager.turn("openai",{model:"gpt-5.6",messages:[user],tools:[],metadata:meta,[NATIVE_OPENAI_CONTINUATION_IDENTITY]:identity},{streamResponses:true});
    env.TREBELL_OPENAI_RESPONSES_WEBSOCKET="0";
    const verdict=await manager.turn("openai",{model:"gpt-5.6",messages:[user,{role:"assistant",content:initial.text},{role:"developer",content:"Judge completion"}],tools:[],metadata:{...meta,sessionId:"gate-native-fallback",completionGate:true},openAiContinuationResponseId:initial.id,promptCacheComparisonResponseId:initial.id,[NATIVE_OPENAI_CONTINUATION_IDENTITY]:identity},{streamResponses:true});
    assert.equal(verdict.text,"verified");assert.equal(httpBodies.length,1);
    assert.equal(Object.hasOwn(httpBodies[0],"previous_response_id"),false);
    assert.equal(Object.hasOwn(httpBodies[0].prompt_cache_options||{},"comparison_response_id"),false);
    assert.ok(httpBodies[0].input.length>=3,"fallback must send the full judge context, not only its delta");
    manager.close();
  }finally{rmSync(root,{recursive:true,force:true})}
});

// provider-secrets.json holds every key saved in Settings. One that is there but cannot be read or understood used to read as no keys,
// and the next key saved wrote over all the others. Now no key is saved over it, and the save says why before anything is checked or
// changed; the next start reads the file again.
test("an unreadable provider-secrets.json is never written over, and a key save says why",async()=>{
  const root=mkdtempSync(join(tmpdir(),"trebell-provider-unreadable-")),file=join(root,"provider-secrets.json");
  try{
    // The last one's fault is inside a key, which the parser's own words would quote: the reason never shows it.
    for(const broken of ['{"openai":"sk-saved-one","anthropic":',"[]",'{"openai":sk-saved-two-Ab1}']){
      writeFileSync(file,broken,"utf8");const requests=[];
      const manager=new ProviderManager({env:{TREBELL_HOME:root},fetchFn:async url=>{requests.push(String(url));return new Response("{}")}});
      assert.equal(manager.hasKey("openai"),false,broken);
      assert.throws(()=>manager.setKey("agentrouter","ar-new-key"),error=>error.code==="PROVIDER_KEYS_UNREADABLE"&&error.message.includes(file)&&/saves no key over them/.test(error.message)&&!/sk-saved/.test(error.message),broken);
      await assert.rejects(()=>manager.checkKey("agentrouter","ar-new-key"),{code:"PROVIDER_KEYS_UNREADABLE"});
      assert.deepEqual(requests,[],"no key is checked with the provider");assert.equal(manager.hasKey("agentrouter"),false,"nor used");
      assert.equal(readFileSync(file,"utf8"),broken,"the file is as it was");
    }
    writeFileSync(file,JSON.stringify({openai:"sk-saved-one"}),"utf8");
    const manager=new ProviderManager({env:{TREBELL_HOME:root},fetchFn:async()=>new Response("{}")});
    manager.setKey("agentrouter","ar-new-key");
    assert.deepEqual(JSON.parse(readFileSync(file,"utf8")),{openai:"sk-saved-one",agentrouter:"ar-new-key"},"a readable file keeps its other keys");
    // A file with nothing in it but white space or zero bytes holds no key to keep: it reads as no keys yet, and a key saves.
    for(const empty of ["","\n  \n","\0\0\0\0"]){
      writeFileSync(file,empty,"utf8");
      const fresh=new ProviderManager({env:{TREBELL_HOME:root},fetchFn:async()=>new Response("{}")});
      fresh.setKey("agentrouter","ar-new-key");
      assert.deepEqual(JSON.parse(readFileSync(file,"utf8")),{agentrouter:"ar-new-key"},JSON.stringify(empty));
    }
  }finally{rmSync(root,{recursive:true,force:true})}
});

test("previously stored provider keys with wrapping quotes are normalized on read", () => {
  const root=mkdtempSync(join(tmpdir(),"trebell-provider-"));
  writeFileSync(join(root,"provider-secrets.json"),JSON.stringify({agentrouter:'"ar-existing-key"'}),"utf8");
  const manager=new ProviderManager({env:{...process.env,TREBELL_HOME:root},fetchFn:async()=>new Response("{}")});
  assert.equal(manager.key("agentrouter"),"ar-existing-key");
  assert.equal(manager.keyFor("agentrouter").key,"ar-existing-key");
});

test("AgentRouter validates the key and loads its live model catalog", async () => {
  const root=mkdtempSync(join(tmpdir(),"trebell-provider-"));
  const env={...process.env,TREBELL_HOME:root};
  let seen=null;
  const manager=new ProviderManager({env,fetchFn:async(url,init)=>{
    seen={url,headers:init?.headers};
    return new Response(JSON.stringify({object:"list",data:[
      {id:"gpt-5.5"},
      {id:"claude-opus-4-8"},
      {id:"glm-5.1"},
      {id:"kimi-k2.6"},
    ]}),{status:200});
  }});
  const beforeKey=await manager.models("agentrouter");
  assert.equal(beforeKey.error,"API key required");
  assert.deepEqual(beforeKey.models,[]);
  manager.setKey("agentrouter",'"ar-key"');
  assert.equal(manager.key("agentrouter"),"ar-key");
  const result=await manager.models("agentrouter");
  assert.equal(seen.url,"https://co.agentrouter.org/v1/models");
  assert.equal(seen.headers.Authorization,"Bearer ar-key");
  assert.equal(seen.headers["Content-Type"],"application/json");
  assert.equal(seen.headers["User-Agent"],`codex_cli_rs/${AGENTROUTER_CLIENT_VERSION}`);
  assert.equal(seen.headers.originator,"codex_cli_rs");
  assert.equal(seen.headers.version,AGENTROUTER_CLIENT_VERSION);
  assert.deepEqual(result.models,["claude-opus-4-8","glm-5.1","gpt-5.5","kimi-k2.6"]);
  assert.equal(result.source,"live");
  assert.ok(result.metadata.every(model=>model.protocolCompatibility?.[0]==="openai-chat-completions"));
});

test("AgentRouter chat always uses the required Codex fingerprint", async () => {
  const root=mkdtempSync(join(tmpdir(),"trebell-provider-"));
  const env={...process.env,TREBELL_HOME:root};
  let seen=null;
  const manager=new ProviderManager({env,fetchFn:async(url,init)=>{
    seen={url,headers:init.headers,body:JSON.parse(init.body)};
    return new Response(JSON.stringify({choices:[{message:{role:"assistant",content:"ok"}}]}),{status:200,headers:{"content-type":"application/json"}});
  }});
  manager.setKey("agentrouter","ar-key");
  const response=await manager.forwardChat("agentrouter",{model:"gpt-5.5",messages:[{role:"user",content:"hello"}],stream:false},{userAgent:"generic-client/1.0"});
  assert.equal(response.status,200);
  assert.equal(seen.url,"https://co.agentrouter.org/v1/chat/completions");
  assert.equal(seen.headers.Authorization,"Bearer ar-key");
  assert.equal(seen.headers["User-Agent"],`codex_cli_rs/${AGENTROUTER_CLIENT_VERSION}`);
  assert.equal(seen.headers.originator,"codex_cli_rs");
  assert.equal(seen.headers.version,AGENTROUTER_CLIENT_VERSION);
  assert.equal(seen.body.model,"gpt-5.5");
});

test("JustWorker and HCNSec expose only their configured model", async () => {
  const root=mkdtempSync(join(tmpdir(),"trebell-provider-"));
  const manager=new ProviderManager({env:{...process.env,TREBELL_HOME:root}});
  assert.deepEqual((await manager.models("justworker")).models,["claude-opus-4-8"]);
  assert.deepEqual((await manager.models("hcnsec")).models,["glm-5.3"]);
  assert.deepEqual((await manager.models("justworker")).metadata[0].protocolCompatibility,["anthropic-messages"]);
  assert.deepEqual((await manager.models("hcnsec")).metadata[0].protocolCompatibility,["openai-chat-completions"]);
  manager.setKey("justworker","jw");
  manager.setKey("hcnsec","hc");
  assert.equal((await manager.models("justworker")).error,undefined);
  assert.equal((await manager.models("hcnsec")).error,undefined);
});


test("Vyce AI models are loaded live from /v1/models", async () => {
  const root=mkdtempSync(join(tmpdir(),"trebell-provider-"));
  const env={...process.env,TREBELL_HOME:root};
  let seen=null;
  const manager=new ProviderManager({env,fetchFn:async(url,init)=>{
    seen={url,authorization:init?.headers?.Authorization};
    return new Response(JSON.stringify({object:"list",data:[
      {id:"claude-sonnet-4-6"},
      {id:"gpt-astra"},
      {id:"deepseek-v4.1"},
      {id:"auto"},
    ]}),{status:200});
  }});
  manager.setKey("vyceai","sk-vyce");
  const result=await manager.models("vyceai");
  assert.equal(seen.url,"https://vyceai.com/v1/models");
  assert.equal(seen.authorization,"Bearer sk-vyce");
  assert.deepEqual(result.models,["auto","claude-sonnet-4-6","deepseek-v4.1","gpt-astra"]);
  assert.equal(result.source,"live");
});

test("a refused key check keeps the previous key and reads as the provider's own message, never raw JSON or the key",async()=>{
  // Live, VyceAi answered a typed key with HTTP 402 and Settings showed its raw JSON body under "API key required".
  const root=mkdtempSync(join(tmpdir(),"trebell-key-check-"));
  const typed="vy-typed-key-fixture-1234567890",saved="vy-saved-key-fixture-0987654321";
  const refusal=JSON.stringify({error:{message:"Insufficient balance. Please top up your account.",type:"insufficient_quota",param:null,code:"insufficient_balance"},request_id:"req_fixture_402"});
  let answer=()=>new Response(refusal,{status:402,headers:{"content-type":"application/json"}});
  const manager=new ProviderManager({env:{TREBELL_HOME:root},fetchFn:async()=>answer()});
  const detail="HTTP 402: Insufficient balance. Please top up your account. The key was not saved.";
  try{
    await assert.rejects(manager.checkKey("vyceai",typed),error=>error.message===detail&&error.keyCheck?.status===402);
    assert.equal(manager.hasKey("vyceai"),false,"the refused key is not saved");
    const check=manager.status("vyceai").keyCheck;
    assert.equal(check.status,402);assert.equal(check.message,detail);
    assert.deepEqual(manager.definitions().find(item=>item.id==="vyceai").keyCheck,check);
    assert.equal(manager.status("openai").keyCheck,null,"a refusal belongs to its provider");
    assert.doesNotMatch(JSON.stringify({status:manager.status("vyceai"),definitions:manager.definitions()}),/vy-typed-key|request_id|insufficient_quota|\{"error/);

    answer=()=>new Response(JSON.stringify({data:[{id:"vyce-fixture-model"}]}),{status:200});
    assert.deepEqual((await manager.checkKey("vyceai",saved)).models,["vyce-fixture-model"]);
    assert.equal(manager.status("vyceai").keyCheck,null,"a key that passes clears the refusal");
    answer=()=>new Response(refusal,{status:402});
    await assert.rejects(manager.checkKey("vyceai",typed),error=>error.message==="VyceAi refused the key you typed (HTTP 402: Insufficient balance. Please top up your account). It was not saved, and the earlier key stays in use."&&error.keptKey===true);
    assert.equal(manager.key("vyceai"),saved,"a refused key leaves the saved key in place");
    assert.equal(manager.status("vyceai").keyCheck,null,"with the saved key still in use, Settings reads its state, not the refusal");
    manager.setKey("vyceai","");
    assert.equal(manager.status("vyceai").keyCheck,null,"removing the key clears the refusal");
  }finally{rmSync(root,{recursive:true,force:true})}
});

test("a failed model list reads as the provider's message in every error shape, with keys and masked keys redacted",async()=>{
  const root=mkdtempSync(join(tmpdir(),"trebell-model-list-error-"));
  const key="sk-proj-modellisterrorfixture1234567890abcd";
  const bodies={
    openai:[401,JSON.stringify({error:{message:"Incorrect API key provided: sk-proj-************************abcd. You can find your API key at https://platform.openai.com/account/api-keys.",type:"invalid_request_error",param:null,code:"invalid_api_key"}})],
    anthropic:[401,JSON.stringify({type:"error",error:{type:"authentication_error",message:"invalid x-api-key"},request_id:"req_fixture"})],
    gemini:[400,JSON.stringify([{error:{code:400,message:"API key not valid. Please pass a valid API key.",status:"INVALID_ARGUMENT"}}])],
    vyceai:[502,"<!DOCTYPE html><html><body><h1>502 Bad Gateway</h1></body></html>"],
  };
  let provider="openai";
  const manager=new ProviderManager({env:{TREBELL_HOME:root},fetchFn:async()=>new Response(bodies[provider][1],{status:bodies[provider][0]})});
  const expected={
    openai:"OpenAI API model list failed with HTTP 401: Incorrect API key provided: [redacted] You can find your API key at https://platform.openai.com/account/api-keys.",
    anthropic:"Anthropic API model list failed with HTTP 401: invalid x-api-key",
    gemini:"Google Gemini API model list failed with HTTP 400: API key not valid. Please pass a valid API key.",
    vyceai:"VyceAi model list failed with HTTP 502",
  };
  try{
    for(provider of Object.keys(bodies)){
      manager.setKey(provider,key);
      await assert.rejects(manager.models(provider),error=>{assert.equal(error.message,expected[provider],provider);return true});
    }
  }finally{rmSync(root,{recursive:true,force:true})}
});

test("Vyce accepts VYCE_API_KEY as an environment alias", () => {
  const root=mkdtempSync(join(tmpdir(),"trebell-provider-"));
  const manager=new ProviderManager({env:{TREBELL_HOME:root,VYCE_API_KEY:"sk-vyce-alias"},fetchFn:async()=>new Response("{}")});
  assert.equal(manager.key("vyceai"),"sk-vyce-alias");
  assert.equal(manager.keyFor("vyceai").key,"sk-vyce-alias");
});

test("provider environment aliases match Trebell root .env names", () => {
  const root=mkdtempSync(join(tmpdir(),"trebell-provider-"));
  const manager=new ProviderManager({env:{TREBELL_HOME:root,JUST_WORKER_API_KEY:"jw-alias",HNSEC_API_KEY:"hc-alias"},fetchFn:async()=>new Response("{}")});
  assert.equal(manager.key("justworker"),"jw-alias");
  assert.equal(manager.key("hcnsec"),"hc-alias");
  assert.equal(manager.keyFor("justworker").key,"jw-alias");
  assert.equal(manager.keyFor("hcnsec").key,"hc-alias");
});

test("official API providers are first-class Trebell Native inference providers without exposing keys", () => {
  const root=mkdtempSync(join(tmpdir(),"trebell-provider-"));
  const manager=new ProviderManager({env:{TREBELL_HOME:root,OPENAI_API_KEY:"oa-env",ANTHROPIC_API_KEY:"an-env",GOOGLE_API_KEY:"gm-env"}});
  const definitions=manager.definitions();
  for(const id of ["openai","anthropic","gemini"]){
    const provider=definitions.find(item=>item.id===id);
    assert.equal(provider?.official,true);
    assert.equal(provider?.hasKey,true);
    assert.equal("apiKey" in provider,false);
  }
  assert.equal(manager.key("openai"),"oa-env");
  assert.equal(manager.key("anthropic"),"an-env");
  assert.equal(manager.key("gemini"),"gm-env");
  assert.equal(manager.keyFor("gemini").key,"gm-env");
});

test("official API model catalogs use their documented authentication styles",async()=>{
  const root=mkdtempSync(join(tmpdir(),"trebell-provider-"));
  const requests=[];
  const manager=new ProviderManager({env:{TREBELL_HOME:root},fetchFn:async(url,init={})=>{
    requests.push({url,headers:init.headers});
    return Response.json({data:[{id:url.includes("anthropic.com")?"claude-opus-5":url.includes("googleapis.com")?"gemini-3.8-flash":"gpt-5.6"}]});
  }});
  manager.setKey("openai","oa-key");manager.setKey("anthropic","an-key");manager.setKey("gemini","gm-key");
  assert.deepEqual((await manager.models("openai")).models,["gpt-5.6"]);
  assert.deepEqual((await manager.models("anthropic")).models,["claude-opus-5"]);
  assert.deepEqual((await manager.models("gemini")).models,["gemini-3.8-flash"]);
  const openai=requests.find(item=>item.url==="https://api.openai.com/v1/models");
  const anthropic=requests.find(item=>item.url==="https://api.anthropic.com/v1/models");
  const gemini=requests.find(item=>item.url==="https://generativelanguage.googleapis.com/v1beta/openai/models");
  assert.equal(openai.headers.Authorization,"Bearer oa-key");
  assert.equal(anthropic.headers["x-api-key"],"an-key");
  assert.equal(anthropic.headers["anthropic-version"],"2023-06-01");
  assert.equal(gemini.headers.Authorization,"Bearer gm-key");
});

test("the Native provider registry is exactly the nine API-key providers with OpenAI as the default",()=>{
  const root=mkdtempSync(join(tmpdir(),"trebell-provider-registry-"));
  try{
    const ids=["openai","anthropic","gemini","xai","meta","agentrouter","justworker","hcnsec","vyceai"];
    assert.equal(DEFAULT_MODEL_PROVIDER,"openai");
    assert.deepEqual(Object.keys(MODEL_PROVIDERS),ids);
    for(const id of ids){assert.equal(MODEL_PROVIDERS[id].id,id);assert.equal(MODEL_PROVIDERS[id].requiresKey,true,id);assert.ok(MODEL_PROVIDERS[id].envKey,id)}
    const manager=new ProviderManager({env:{TREBELL_HOME:root},fetchFn:async()=>{throw new Error("registry checks must not touch the network")}});
    const definitions=manager.definitions();
    assert.deepEqual(definitions.map(item=>item.id),ids);
    for(const item of definitions){assert.equal(item.requiresKey,true,item.id);assert.equal(item.hasKey,false,item.id);assert.equal(manager.status(item.id).ready,false,item.id)}
    assert.equal(manager.key(),"");
  }finally{rmSync(root,{recursive:true,force:true})}
});

test("provider ids normalize to known providers and fall back to the default for empty, unknown and retired ids",()=>{
  const root=mkdtempSync(join(tmpdir(),"trebell-provider-normalize-"));
  try{
    assert.equal(normalizeProviderId(" AgentRouter "),"agentrouter");
    assert.equal(normalizeProviderId("HCNSEC"),"hcnsec");
    for(const value of [undefined,null,"","   ","unknown-provider","constructor","__proto__","toString",...RETIRED_MODEL_PROVIDERS])assert.equal(normalizeProviderId(value),DEFAULT_MODEL_PROVIDER,String(value));
    const manager=new ProviderManager({env:{TREBELL_HOME:root},fetchFn:async()=>{throw new Error("normalization must not touch the network")}});
    for(const value of [undefined,"",...RETIRED_MODEL_PROVIDERS,"unknown-provider"]){
      assert.equal(manager.get(value).id,"openai",String(value));
      assert.equal(manager.status(value).id,"openai",String(value));
      assert.equal(manager.hasKey(value),false,String(value));
    }
  }finally{rmSync(root,{recursive:true,force:true})}
});

test("official OpenAI catalog drops models that cannot run an agent turn and defaults to the newest full-size GPT model",async()=>{
  const root=mkdtempSync(join(tmpdir(),"trebell-provider-openai-catalog-"));
  try{
    const rows=[
      {id:"babbage-002",created:1692634615},{id:"davinci-002",created:1692634301},
      {id:"text-embedding-3-large",created:1705953180},{id:"text-embedding-ada-002",created:1671217299},
      {id:"whisper-1",created:1677532384},{id:"tts-1",created:1681940951},{id:"tts-1-hd",created:1699046015},{id:"gpt-4o-mini-tts",created:1742403959},{id:"gpt-4o-transcribe",created:1742068463},
      {id:"dall-e-3",created:1698785189},{id:"gpt-image-1",created:1745517030},{id:"omni-moderation-latest",created:1731689265},
      {id:"gpt-4o-realtime-preview",created:1727659998},{id:"gpt-6-realtime",created:1795000000},{id:"gpt-4o-audio-preview",created:1727460443},{id:"gpt-3.5-turbo-instruct",created:1692901427},
      {id:"gpt-6-luna-mini",created:1794000000},{id:"gpt-6-luna-nano",created:1794000001},{id:"gpt-6-codex",created:1794500000},{id:"gpt-6-search-preview",created:1794600000},{id:"gpt-6-chat-latest",created:1794700000},{id:"gpt-oss-120b",created:1794800000},
      {id:"gpt-6-luna",created:1793000000},{id:"gpt-5.6-sol",created:1770000000},{id:"gpt-4.1",created:1744316542},{id:"o4-mini",created:1744225351},{id:"chatgpt-4o-latest",created:1723515131},
    ];
    const requests=[];
    const manager=new ProviderManager({env:{TREBELL_HOME:root,OPENAI_API_KEY:"oa-catalog"},fetchFn:async(url,init={})=>{requests.push({url,authorization:init.headers?.Authorization});return Response.json({object:"list",data:rows.map(row=>({...row,object:"model",owned_by:"openai"}))})}});
    const result=await manager.models("openai");
    assert.deepEqual(requests,[{url:"https://api.openai.com/v1/models",authorization:"Bearer oa-catalog"}]);
    assert.deepEqual(result.models,["chatgpt-4o-latest","gpt-4.1","gpt-5.6-sol","gpt-6-chat-latest","gpt-6-codex","gpt-6-luna","gpt-6-luna-mini","gpt-6-luna-nano","gpt-oss-120b","o4-mini"]);
    assert.equal(result.defaultModel,"gpt-6-luna");
    assert.equal(result.source,"live");
    assert.deepEqual(result.metadata.map(item=>item.id).sort(),result.models);
    assert.ok(result.metadata.every(item=>item.provider==="openai"&&item.protocolCompatibility?.[0]==="openai-responses"));
    assert.equal(result.models.includes(result.defaultModel),true);
  }finally{rmSync(root,{recursive:true,force:true})}
});

test("official OpenAI catalog drops video and search-only models and keeps legacy chat models that run Responses turns with tools",async()=>{
  // Live, 2026-10-11: the Responses API refuses gpt-4o-search-preview and gpt-5-search-api ("not supported with the Responses
  // API") and has no sora-2 (a video model), while gpt-3.5-turbo, gpt-3.5-turbo-16k and chat-latest answered a turn with a
  // function tool by calling it.
  const root=mkdtempSync(join(tmpdir(),"trebell-provider-openai-video-search-"));
  try{
    const kept=["chat-latest","gpt-3.5-turbo","gpt-3.5-turbo-0125","gpt-3.5-turbo-16k","gpt-6.1-sol","ft:gpt-4.1-2025-04-14:acme:search-bot:S1","ft:gpt-4o-2024-08-06:sora-studio::V1"];
    const dropped=["sora-2","sora-2-pro","gpt-4o-search-preview","gpt-4o-search-preview-2025-03-11","gpt-4o-mini-search-preview","gpt-4o-mini-search-preview-2025-03-11","gpt-5-search-api","gpt-5-search-api-2025-10-14"];
    const rows=[...kept,...dropped].map((id,index)=>({id,created:id==="gpt-6.1-sol"?1795000000:1700000000+index}));
    const manager=new ProviderManager({env:{TREBELL_HOME:root,OPENAI_API_KEY:"oa-video-search"},fetchFn:async()=>Response.json({data:rows})});
    const result=await manager.models("openai");
    assert.deepEqual(result.models,[...kept].sort());
    assert.deepEqual(result.metadata.map(item=>item.id).sort(),result.models);
    assert.equal(result.defaultModel,"gpt-6.1-sol");
  }finally{rmSync(root,{recursive:true,force:true})}
});

test("official OpenAI catalog drops models past their shutdown date and the live voice model",async()=>{
  // Live, 2026-10-11: /v1/models still listed these with a shutdown_date already past, and the Responses API answered each
  // with 404 "The model `<id>` does not exist or you do not have access to it."; gpt-live-1 answered 500 to every request.
  const root=mkdtempSync(join(tmpdir(),"trebell-provider-openai-shutdown-"));
  const rows=[
    {id:"gpt-5-codex",created:1757527818,shutdown_date:"2026-07-23"},
    {id:"gpt-5.1-codex-max",created:1763671532,shutdown_date:"2026-07-23"},
    {id:"gpt-5.1-chat-latest",created:1762988221,shutdown_date:"2026-07-23"},
    {id:"gpt-5.3-chat-latest",created:1770537915,shutdown_date:"2026-08-10"},
    {id:"gpt-3.5-turbo-1106",created:1698959748,shutdown_date:"2026-09-28"},
    {id:"gpt-3.5-turbo",created:1677610602,shutdown_date:"2026-10-23"},
    {id:"o4-mini",created:1744225351,shutdown_date:"2026-10-23"},
    {id:"gpt-live-1",created:1790000000,shutdown_date:null},
    {id:"gpt-6.1-sol",created:1790552874,shutdown_date:null},
    {id:"gpt-6.2-sol",created:1799000000,shutdown_date:"2026-10-11"},
  ].map(row=>({...row,object:"model",owned_by:"system"}));
  try{
    const manager=new ProviderManager({env:{TREBELL_HOME:root,OPENAI_API_KEY:"oa-shutdown-fixture"},nowFn:()=>Date.parse("2026-10-11T12:00:00Z"),fetchFn:async()=>Response.json({object:"list",data:rows})});
    const result=await manager.models("openai");
    assert.deepEqual(result.models,["gpt-3.5-turbo","gpt-6.1-sol","o4-mini"],"a model shuts down from the start of its shutdown date");
    assert.deepEqual(result.metadata.map(item=>item.id).sort(),result.models);
    assert.equal(result.defaultModel,"gpt-6.1-sol","a shut-down model is never the default, however new");
  }finally{rmSync(root,{recursive:true,force:true})}
});

test("a refused key check never shows a masked key or raw JSON, and says so when the provider could not be reached",async()=>{
  const typed="sk-typedkeyfixture1234567890abcdef";
  const answers={
    // new-api style relays mask a token with three asterisks (sk-abc***xyz); others shorten it with an ellipsis.
    masked:()=>new Response(JSON.stringify({error:{message:"Invalid token sk-typ***cdef",type:"new_api_error"}}),{status:401}),
    ellipsis:()=>new Response(JSON.stringify({error:{message:"Invalid API key sk-…f...cdef, check it and retry...",type:"auth"}}),{status:401}),
    // A relay that passes its upstream's error body on as the message string.
    nested:()=>new Response(JSON.stringify({error:{message:JSON.stringify({error:{message:"bad key",code:401}}),type:"upstream_error"}}),{status:401}),
    fastapi:()=>new Response(JSON.stringify({detail:[{loc:["header","authorization"],msg:"Invalid key",type:"value_error"}]}),{status:401}),
    network:()=>{throw new TypeError("fetch failed",{cause:Object.assign(new Error("getaddrinfo ENOTFOUND vyceai.com"),{code:"ENOTFOUND"})})},
    timeout:()=>{throw new DOMException("The operation was aborted due to timeout","TimeoutError")},
    // A provider that sends its headers in time and then stalls the list: fetch's time limit fires while the body is read.
    stalled:()=>new Response(new ReadableStream({pull:controller=>controller.error(new DOMException("The operation was aborted due to timeout","TimeoutError"))})),
  };
  const messages={};
  for(const [name,answer] of Object.entries(answers)){
    const root=mkdtempSync(join(tmpdir(),"trebell-key-check-shapes-"));
    try{
      const manager=new ProviderManager({env:{TREBELL_HOME:root},fetchFn:async()=>answer()});
      await assert.rejects(manager.checkKey("vyceai",typed),error=>{messages[name]=error.message;return true});
      assert.equal(manager.status("vyceai").keyCheck.message,messages[name],name);
    }finally{rmSync(root,{recursive:true,force:true})}
  }
  assert.deepEqual(messages,{
    masked:"HTTP 401: Invalid token [redacted]. The key was not saved.",
    ellipsis:"HTTP 401: Invalid API key [redacted] check it and retry... The key was not saved.",
    nested:"HTTP 401: bad key. The key was not saved.",
    fastapi:"HTTP 401: Invalid key. The key was not saved.",
    network:"Could not reach VyceAi: getaddrinfo ENOTFOUND vyceai.com. The key was not saved.",
    timeout:"VyceAi did not answer within 12 seconds. The key was not saved.",
    stalled:"VyceAi did not answer within 12 seconds. The key was not saved.",
  });
});

test("a provider whose key check was refused says why in its catalog until a key is saved or removed",async()=>{
  // Live, VyceAi refused a typed key with HTTP 402; afterwards the composer still read only "API key required".
  const root=mkdtempSync(join(tmpdir(),"trebell-key-check-catalog-"));
  const refusal=JSON.stringify({error:{message:"Insufficient balance. Please top up your account.",type:"insufficient_quota",code:"insufficient_balance"}});
  let answer=()=>new Response(refusal,{status:402});
  const manager=new ProviderManager({env:{TREBELL_HOME:root},fetchFn:async()=>answer()});
  try{
    assert.deepEqual(await manager.models("vyceai"),{models:[],defaultModel:null,source:"none",error:"API key required"});
    await assert.rejects(manager.checkKey("vyceai","vy-refused-key-fixture-1234"),/HTTP 402/);
    assert.deepEqual(await manager.models("vyceai"),{models:[],defaultModel:null,source:"none",error:"API key check failed: HTTP 402: Insufficient balance. Please top up your account. The key was not saved."});
    assert.equal((await manager.models("openai")).error,"API key required","a refusal belongs to its provider");
    manager.setKey("vyceai","");
    assert.equal((await manager.models("vyceai")).error,"API key required","removing the key clears the refusal");
    await assert.rejects(manager.checkKey("vyceai","vy-refused-key-fixture-1234"),/HTTP 402/);
    answer=()=>Response.json({data:[{id:"vyce-fixture-model"}]});
    assert.deepEqual((await manager.checkKey("vyceai","vy-accepted-key-fixture-5678")).models,["vyce-fixture-model"]);
    assert.equal((await manager.models("vyceai")).error,undefined,"a key that passes clears the refusal");
  }finally{rmSync(root,{recursive:true,force:true})}
});

test("official OpenAI catalog judges fine-tunes by their base model and filtered words as whole id tokens",async()=>{
  const root=mkdtempSync(join(tmpdir(),"trebell-provider-openai-fine-tunes-"));
  try{
    const kept=[
      "ft:gpt-4o-2024-08-06:speechify::AbC123",
      "ft:gpt-4o-mini-2024-07-18:acme:image-captions:Xy12",
      "ft:gpt-4.1-2025-04-14:acme:instructions-bot:Zz9",
      "ft:gpt-4.1-mini-2025-04-14:audio-notes-org:support:Q1",
      "ft:gpt-4o-2024-08-06:acme:realtime-support:R2",
      "gpt-4.1",
    ];
    const dropped=[
      "ft:davinci-002:acme::Old1","ft:babbage-002:acme:chat:Old2",
      "gpt-4o-mini-tts","text-embedding-3-small","dall-e-3","gpt-3.5-turbo-instruct","gpt-3.5-turbo-instruct-0914",
      "gpt-4o-transcribe-diarize","gpt-image-1-mini","gpt-realtime-mini","gpt-audio","whisper-1","tts-1-hd","omni-moderation-latest",
    ];
    const rows=[...kept,...dropped].map((id,index)=>({id,created:id==="gpt-4.1"?1744316542:1700000000+index}));
    const manager=new ProviderManager({env:{TREBELL_HOME:root,OPENAI_API_KEY:"oa-fine-tunes"},fetchFn:async()=>Response.json({data:rows})});
    const result=await manager.models("openai");
    assert.deepEqual(result.models,[...kept].sort(),"an organization or suffix such as speechify or image-captions never hides a chat fine-tune");
    assert.deepEqual(result.metadata.map(item=>item.id).sort(),result.models);
    assert.equal(result.defaultModel,"gpt-4.1","a fine-tune is never the silent default");
  }finally{rmSync(root,{recursive:true,force:true})}
});

test("official OpenAI default model breaks created-time ties deterministically and falls back to the newest remaining model",async()=>{
  const root=mkdtempSync(join(tmpdir(),"trebell-provider-openai-default-"));
  try{
    let rows=[];
    const manager=new ProviderManager({env:{TREBELL_HOME:root,OPENAI_API_KEY:"oa-default"},fetchFn:async()=>Response.json({data:rows})});
    rows=[{id:"gpt-6-sol-2026-09-01",created:1790000000},{id:"gpt-6-sol",created:1790000000},{id:"gpt-6-astra"},{id:"gpt-5.6-sol",created:1770000000}];
    assert.equal((await manager.models("openai")).defaultModel,"gpt-6-sol");
    rows=[{id:"o3",created:100},{id:"o4-mini",created:300},{id:"gpt-6-luna-mini",created:200},{id:"text-embedding-3-small",created:400}];
    const fallback=await manager.models("openai");
    assert.deepEqual(fallback.models,["gpt-6-luna-mini","o3","o4-mini"]);
    assert.equal(fallback.defaultModel,"o4-mini");
    rows=[{id:"whisper-1",created:1},{id:"dall-e-3",created:2}];
    assert.deepEqual(await manager.models("openai").then(({models,defaultModel})=>({models,defaultModel})),{models:[],defaultModel:null});
    rows=[];
    assert.deepEqual(await manager.models("openai").then(({models,defaultModel})=>({models,defaultModel})),{models:[],defaultModel:null});
  }finally{rmSync(root,{recursive:true,force:true})}
});

test("official OpenAI default model never silently picks an expensive pro variant",async()=>{
  const root=mkdtempSync(join(tmpdir(),"trebell-provider-openai-pro-"));
  try{
    let rows=[];
    const manager=new ProviderManager({env:{TREBELL_HOME:root,OPENAI_API_KEY:"oa-pro"},fetchFn:async()=>Response.json({data:rows})});
    rows=[{id:"gpt-6-pro",created:1796000000},{id:"gpt-6-pro-2026-10-01",created:1796500000},{id:"o3-pro",created:1797000000},{id:"gpt-6-sol",created:1795000000},{id:"gpt-5.6-sol",created:1770000000}];
    const result=await manager.models("openai");
    assert.deepEqual(result.models,["gpt-5.6-sol","gpt-6-pro","gpt-6-pro-2026-10-01","gpt-6-sol","o3-pro"],"pro models stay in the catalog and remain selectable");
    assert.equal(result.defaultModel,"gpt-6-sol");
    rows=[{id:"GPT-6-Pro",created:1796000000},{id:"gpt-6-luna-mini",created:1795500000},{id:"o3-pro",created:1797000000},{id:"o4-mini",created:1790000000}];
    assert.equal((await manager.models("openai")).defaultModel,"gpt-6-luna-mini","the fallback skips pro variants as well");
    rows=[{id:"gpt-6-prometheus",created:1796000000},{id:"gpt-6-proto",created:1795900000},{id:"gpt-6-sol",created:1795000000}];
    assert.equal((await manager.models("openai")).defaultModel,"gpt-6-prometheus","pro is matched as a whole id token, not as a substring");
    rows=[{id:"o3-pro",created:2},{id:"gpt-6-pro",created:1}];
    assert.deepEqual(await manager.models("openai").then(({models,defaultModel})=>({models,defaultModel})),{models:["gpt-6-pro","o3-pro"],defaultModel:null});
  }finally{rmSync(root,{recursive:true,force:true})}
});

test("non-OpenAI catalogs keep their live list unfiltered while static catalogs report their configured default",async()=>{
  const root=mkdtempSync(join(tmpdir(),"trebell-provider-default-model-"));
  try{
    const manager=new ProviderManager({env:{TREBELL_HOME:root},fetchFn:async()=>Response.json({data:[{id:"text-embedding-3-large",created:5},{id:"gpt-5.5",created:4}]})});
    assert.deepEqual(await manager.models("openai"),{models:[],defaultModel:null,source:"none",error:"API key required"});
    const justworker=await manager.models("justworker"),hcnsec=await manager.models("hcnsec");
    assert.equal(justworker.defaultModel,"claude-opus-4-8");assert.equal(justworker.error,"API key required");
    assert.equal(hcnsec.defaultModel,"glm-5.3");
    manager.setKey("justworker","jw");assert.equal((await manager.models("justworker")).defaultModel,"claude-opus-4-8");
    manager.setKey("agentrouter","ar");manager.setKey("vyceai","vy");manager.setKey("gemini","gm");manager.setKey("anthropic","an");
    for(const id of ["agentrouter","vyceai","gemini","anthropic"]){
      const result=await manager.models(id);
      assert.deepEqual(result.models,["gpt-5.5","text-embedding-3-large"],id);
      assert.equal(result.defaultModel,null,id);
    }
  }finally{rmSync(root,{recursive:true,force:true})}
});

test("official OpenAI Anthropic and Gemini turns use their native compatibility endpoints",async()=>{
  const root=mkdtempSync(join(tmpdir(),"trebell-provider-"));
  const requests=[];
  const manager=new ProviderManager({env:{TREBELL_HOME:root},fetchFn:async(url,init={})=>{
    const body=JSON.parse(init.body||"{}");requests.push({url,headers:init.headers,body});
    if(url.endsWith("/responses"))return Response.json({id:"resp-official",model:body.model,status:"completed",output:[{type:"message",role:"assistant",content:[{type:"output_text",text:"openai-ok"}]}],usage:{input_tokens:3,output_tokens:2,total_tokens:5}});
    if(url.includes("anthropic.com"))return Response.json({id:"msg-official",type:"message",role:"assistant",model:body.model,content:[{type:"text",text:"anthropic-ok"}],stop_reason:"end_turn",usage:{input_tokens:3,output_tokens:2}},{headers:{"content-type":"application/json"}});
    return Response.json({id:"chat-official",model:body.model,choices:[{finish_reason:"stop",message:{role:"assistant",content:"gemini-ok"}}],usage:{prompt_tokens:3,completion_tokens:2,total_tokens:5}});
  }});
  manager.setKey("openai","oa-key");manager.setKey("anthropic","an-key");manager.setKey("gemini","gm-key");
  const common={messages:[{role:"user",content:"hello"}],tools:[],toolChoice:"none"};
  assert.equal((await manager.turn("openai",{...common,model:"gpt-5.6"})).text,"openai-ok");
  assert.equal((await manager.turn("anthropic",{...common,model:"claude-opus-5"})).text,"anthropic-ok");
  assert.equal((await manager.turn("gemini",{...common,model:"gemini-3.8-flash"})).text,"gemini-ok");
  const openai=requests.find(item=>item.url==="https://api.openai.com/v1/responses");
  const anthropic=requests.find(item=>item.url==="https://api.anthropic.com/v1/messages");
  const gemini=requests.find(item=>item.url==="https://generativelanguage.googleapis.com/v1beta/openai/chat/completions");
  assert.equal(openai.headers.Authorization,"Bearer oa-key");
  assert.equal(openai.body.reasoning?.context,"current_turn");
  assert.equal(anthropic.headers["x-api-key"],"an-key");
  assert.equal(anthropic.headers["anthropic-version"],"2023-06-01");
  assert.equal(gemini.headers.Authorization,"Bearer gm-key");
  assert.equal(anthropic.body.messages[0].content[0].text,"hello");
  assert.equal(gemini.body.messages[0].content,"hello");
});

test("official OpenAI defaults to current-turn reasoning context while preserving explicit overrides",async()=>{
  const root=mkdtempSync(join(tmpdir(),"trebell-provider-reasoning-context-")),bodies=[];
  try{
    const manager=new ProviderManager({env:{TREBELL_HOME:root},fetchFn:async(_url,init={})=>{
      const body=JSON.parse(init.body||"{}");bodies.push(body);
      return Response.json({id:`resp-reasoning-${bodies.length}`,model:body.model,status:"completed",output:[{type:"message",role:"assistant",content:[{type:"output_text",text:"ok"}]}],usage:{input_tokens:2,output_tokens:1,total_tokens:3}});
    }});
    manager.setKey("openai","oa-key");
    const common={model:"gpt-6-luna",messages:[{role:"user",content:"continue"}],tools:[],reasoningEffort:"max"};
    await manager.turn("openai",common);
    await manager.turn("openai",{...common,reasoningContext:"all_turns"});
    assert.deepEqual(bodies[0].reasoning,{effort:"max",context:"current_turn"});
    assert.deepEqual(bodies[1].reasoning,{effort:"max",context:"all_turns"});
  }finally{rmSync(root,{recursive:true,force:true})}
});

test("official OpenAI sends the shipped low text verbosity for GPT-5.5+ text models and keeps explicit choices",async()=>{
  const root=mkdtempSync(join(tmpdir(),"trebell-provider-verbosity-")),bodies=[];
  try{
    const manager=new ProviderManager({env:{TREBELL_HOME:root},fetchFn:async(_url,init={})=>{
      const body=JSON.parse(init.body||"{}");bodies.push(body);
      return Response.json({id:`resp-verbosity-${bodies.length}`,model:body.model,status:"completed",output:[{type:"message",role:"assistant",content:[{type:"output_text",text:"ok"}]}],usage:{input_tokens:2,output_tokens:1,total_tokens:3}});
    }});
    manager.setKey("openai","oa-key");
    const turn=extra=>manager.turn("openai",{messages:[{role:"user",content:"continue"}],tools:[],reasoningEffort:"max",...extra}).then(()=>bodies.at(-1));
    for(const model of ["gpt-6-luna","gpt-6","gpt-5.6-terra","gpt-5.5"])assert.deepEqual((await turn({model})).text,{verbosity:"low"},model);
    for(const model of ["gpt-5.4","gpt-5","gpt-4.1","o3","gpt-6-pro","gpt-5.6-codex","gpt-5.6-chat-latest","gpt-6-search-api","gpt-6-audio","gpt-6-realtime"])assert.equal(Object.prototype.hasOwnProperty.call(await turn({model}),"text"),false,model);
    assert.deepEqual((await turn({model:"gpt-6-luna",textVerbosity:"medium"})).text,{verbosity:"medium"});
    assert.deepEqual((await turn({model:"gpt-5.4",textVerbosity:"high"})).text,{verbosity:"high"});
    assert.equal(Object.prototype.hasOwnProperty.call(await turn({model:"gpt-6-luna",textVerbosity:"default"}),"text"),false);
    const schema={type:"object",additionalProperties:false,properties:{status:{type:"string"}},required:["status"]};
    assert.deepEqual((await turn({model:"gpt-6-luna",responseJsonSchema:{name:"trebell_gate",strict:true,schema}})).text,{format:{type:"json_schema",name:"trebell_gate",strict:true,schema}});
    assert.deepEqual((await turn({model:"gpt-6-luna"})).reasoning,{effort:"max",context:"current_turn"});
  }finally{rmSync(root,{recursive:true,force:true})}
});

test("official OpenAI Responses flattens Trebell namespaces into standard function tools and restores them on tool calls",async()=>{
  const root=mkdtempSync(join(tmpdir(),"trebell-provider-"));let seen=null;
  const manager=new ProviderManager({env:{TREBELL_HOME:root},fetchFn:async(url,init={})=>{
    seen={url,body:JSON.parse(init.body||"{}")};;
    return Response.json({id:"resp-tools",model:"gpt-5.6",status:"completed",output:[{type:"function_call",call_id:"call-1",name:"trebell_repo__search_symbols",arguments:'{"query":"Session"}'}],usage:{input_tokens:5,output_tokens:2,total_tokens:7}});
  }});
  manager.setKey("openai","oa-key");
  const result=await manager.turn("openai",{
    model:"gpt-5.6",messages:[{role:"user",content:"Find Session"}],
    tools:[{type:"namespace",name:"trebell_repo",description:"Repository tools",tools:[{type:"function",name:"search_symbols",description:"Search symbols",inputSchema:{type:"object",properties:{query:{type:"string"}},required:["query"]}}]}],
  });
  assert.equal(seen.url,"https://api.openai.com/v1/responses");
  assert.deepEqual(seen.body.tools,[{type:"function",name:"trebell_repo__search_symbols",description:"Search symbols",parameters:{type:"object",properties:{query:{type:"string"}},required:["query"]}}]);
  assert.match(seen.body.prompt_cache_key,/^trebell-[a-f0-9]{32}$/);
  assert.deepEqual(result.toolCalls,[{id:"call-1",namespace:"trebell_repo",name:"search_symbols",arguments:'{"query":"Session"}'}]);
});

test("official OpenAI Responses keeps the full tool manifest while restricting calls with allowed_tools",async()=>{
  const root=mkdtempSync(join(tmpdir(),"trebell-provider-allowed-tools-"));let seen=null;
  try{
    const manager=new ProviderManager({env:{TREBELL_HOME:root},fetchFn:async(_url,init={})=>{
      seen=JSON.parse(init.body||"{}");
      return Response.json({id:"resp-allowed-tools",model:seen.model,status:"completed",output:[{type:"function_call",call_id:"call-verify",name:"trebell_terminal__run",arguments:'{"command":"verify"}'}],usage:{input_tokens:5,output_tokens:2,total_tokens:7}});
    }});
    manager.setKey("openai","oa-key");
    const tools=[
      {type:"namespace",name:"trebell_workspace",tools:[{name:"replace_text",description:"Edit",inputSchema:{type:"object",properties:{path:{type:"string"}}}}]},
      {type:"namespace",name:"trebell_terminal",tools:[{name:"run",description:"Run",inputSchema:{type:"object",properties:{command:{type:"string"}}}}]},
    ];
    await manager.turn("openai",{model:"gpt-6-luna",messages:[{role:"user",content:"verify"}],tools,toolChoice:{type:"allowed_tools",mode:"required",tools:[{namespace:"trebell_terminal",name:"run"}]}});
    assert.deepEqual(seen.tools.map(tool=>tool.name),["trebell_workspace__replace_text","trebell_terminal__run"]);
    assert.deepEqual(seen.tool_choice,{type:"allowed_tools",mode:"required",tools:[{type:"function",name:"trebell_terminal__run"}]});
  }finally{rmSync(root,{recursive:true,force:true})}
});

test("official OpenAI Responses forwards bounded server-side compaction policy",async()=>{
  const root=mkdtempSync(join(tmpdir(),"trebell-provider-compaction-"));let seen=null;
  try{
    const manager=new ProviderManager({env:{TREBELL_HOME:root},fetchFn:async(_url,init={})=>{
      seen=JSON.parse(init.body||"{}");
      return Response.json({id:"resp-compaction",model:seen.model,status:"completed",output:[{type:"message",role:"assistant",content:[{type:"output_text",text:"ok"}]}],usage:{input_tokens:5,output_tokens:1,total_tokens:6}});
    }});
    manager.setKey("openai","oa-key");
    await manager.turn("openai",{model:"gpt-6-luna",messages:[{role:"user",content:"continue"}],tools:[],contextManagement:[{type:"compaction",compactThreshold:245_000}]});
    assert.deepEqual(seen.context_management,[{type:"compaction",compact_threshold:245_000}]);
  }finally{rmSync(root,{recursive:true,force:true})}
});

test("official OpenAI Responses forwards strict structured-output schemas for control turns",async()=>{
  const root=mkdtempSync(join(tmpdir(),"trebell-provider-structured-"));let seen=null;
  try{
    const manager=new ProviderManager({env:{TREBELL_HOME:root},fetchFn:async(_url,init={})=>{
      seen=JSON.parse(init.body||"{}");
      return Response.json({id:"resp-structured",model:seen.model,status:"completed",output:[{type:"message",role:"assistant",content:[{type:"output_text",text:'{"status":"complete"}'}]}],usage:{input_tokens:5,output_tokens:2,total_tokens:7}});
    }});
    manager.setKey("openai","oa-key");
    const schema={type:"object",additionalProperties:false,properties:{status:{type:"string",enum:["complete","incomplete"]}},required:["status"]};
    await manager.turn("openai",{model:"gpt-6-luna",messages:[{role:"user",content:"judge"}],tools:[],reasoningEffort:"max",responseJsonSchema:{name:"trebell_gate",strict:true,schema}});
    assert.deepEqual(seen.text,{format:{type:"json_schema",name:"trebell_gate",strict:true,schema}});
    assert.deepEqual(seen.reasoning,{effort:"max",context:"current_turn"});
  }finally{rmSync(root,{recursive:true,force:true})}
});

test("official OpenAI Responses sends only strict appended input when the previous response prefix is proven",async()=>{
  const root=mkdtempSync(join(tmpdir(),"trebell-provider-continuation-")),bodies=[];let calls=0;
  try{
    const manager=new ProviderManager({env:{TREBELL_HOME:root},fetchFn:async(_url,init={})=>{
      const body=JSON.parse(init.body||"{}");bodies.push(body);calls++;
      if(calls===1)return Response.json({id:"resp-1",model:body.model,status:"completed",output:[{type:"function_call",call_id:"call-1",name:"trebell_terminal__run",arguments:'{"command":"node","args":["verify.mjs"]}'}],usage:{input_tokens:10,output_tokens:3,total_tokens:13}});
      return Response.json({id:"resp-2",model:body.model,status:"completed",output:[{type:"message",role:"assistant",content:[{type:"output_text",text:"Verifier failed."}]}],usage:{input_tokens:14,output_tokens:3,total_tokens:17}});
    }});
    manager.setKey("openai","oa-key");
    const tools=[{type:"namespace",name:"trebell_terminal",tools:[{type:"function",name:"run",inputSchema:{type:"object",properties:{command:{type:"string"},args:{type:"array",items:{type:"string"}}},required:["command","args"]}}]}];
    const token={},user={role:"user",content:"Run node verify.mjs"},first=await manager.turn("openai",{model:"gpt-5.6",messages:[user],tools,[NATIVE_OPENAI_CONTINUATION_IDENTITY]:token});
    const assistant={role:"assistant",content:first.text,toolCalls:first.toolCalls},tool={role:"tool",toolCallId:"call-1",content:"exit 1"};
    const second=await manager.turn("openai",{model:"gpt-5.6",messages:[user,assistant,tool],tools,promptCacheComparisonResponseId:"resp-1",[NATIVE_OPENAI_CONTINUATION_IDENTITY]:token});
    assert.equal(Object.prototype.hasOwnProperty.call(bodies[0],"previous_response_id"),false);
    assert.equal(bodies[1].previous_response_id,"resp-1");assert.equal(bodies[1].input.length,1);assert.equal(bodies[1].input[0].type,"function_call_output");assert.equal(bodies[1].input[0].call_id,"call-1");
    assert.deepEqual(bodies[1].prompt_cache_options,{mode:"implicit",comparison_response_id:"resp-1"});
    assert.equal(second.telemetry.responseContinuation.used,true);assert.equal(second.telemetry.responseContinuation.parentId,"resp-1");assert.equal(second.telemetry.responseContinuation.fullInputCount,3);assert.equal(second.telemetry.responseContinuation.deltaInputCount,1);assert.ok(second.telemetry.responseContinuation.savedRequestBytes>0);assert.equal(second.telemetry.responseContinuation.inputBuildReused,true);assert.equal(second.telemetry.responseContinuation.canonicalPrefixMessageCount,1);
  }finally{rmSync(root,{recursive:true,force:true})}
});

test("official OpenAI can compare against a cached response without branching the continuation chain",async()=>{
  const root=mkdtempSync(join(tmpdir(),"trebell-provider-cache-only-parent-")),bodies=[];let calls=0;
  try{
    const manager=new ProviderManager({env:{TREBELL_HOME:root},fetchFn:async(_url,init={})=>{
      const body=JSON.parse(init.body||"{}");bodies.push(body);calls++;
      return Response.json({id:calls===1?"resp-cache-parent":"resp-cache-judge",model:body.model,status:"completed",output:[{type:"message",role:"assistant",content:[{type:"output_text",text:calls===1?"candidate":"judge"}]}],usage:{input_tokens:8,output_tokens:2,total_tokens:10}});
    }});
    manager.setKey("openai","oa-key");const token={},user={role:"user",content:"Implement the change"};
    await manager.turn("openai",{model:"gpt-5.6",messages:[user],tools:[],[NATIVE_OPENAI_CONTINUATION_IDENTITY]:token});
    const messages=[user,{role:"assistant",content:"candidate"},{role:"developer",content:"Judge completion"}];
    const judged=await manager.turn("openai",{model:"gpt-5.6",messages,tools:[],promptCacheComparisonResponseId:"resp-cache-parent",openAiContinuationResponseId:"",[NATIVE_OPENAI_CONTINUATION_IDENTITY]:token});
    assert.equal(Object.prototype.hasOwnProperty.call(bodies[1],"previous_response_id"),false);
    assert.equal(bodies[1].input.length,3);
    assert.deepEqual(bodies[1].prompt_cache_options,{mode:"implicit",comparison_response_id:"resp-cache-parent"});
    assert.equal(judged.telemetry.responseContinuation.used,false);
    assert.equal(judged.telemetry.responseContinuation.attempted,false);
  }finally{rmSync(root,{recursive:true,force:true})}
});

test("official OpenAI control-gate retry continues only from the incomplete judge response",async()=>{
  const root=mkdtempSync(join(tmpdir(),"trebell-provider-control-retry-")),bodies=[];let calls=0;
  try{
    const manager=new ProviderManager({env:{TREBELL_HOME:root},fetchFn:async(_url,init={})=>{
      const body=JSON.parse(init.body||"{}");bodies.push(body);calls++;
      if(calls===1)return Response.json({id:"resp-gate-incomplete",model:body.model,status:"incomplete",incomplete_details:{reason:"max_output_tokens"},output:[],usage:{input_tokens:100,output_tokens:12288,total_tokens:12388}});
      return Response.json({id:"resp-gate-complete",model:body.model,status:"completed",output:[{type:"message",role:"assistant",content:[{type:"output_text",text:'{"status":"complete"}'}]}],usage:{input_tokens:4,output_tokens:2,total_tokens:6}});
    }});
    manager.setKey("openai","oa-key");
    const token={},schema={type:"object",additionalProperties:false,properties:{status:{type:"string",enum:["complete","incomplete"]}},required:["status"]};
    const user={role:"user",content:"Implement the change"},candidate={role:"assistant",content:"candidate"},gate={role:"developer",content:"Judge completion"};
    const gateMessages=[user,candidate,gate];
    const first=await manager.turn("openai",{model:"gpt-6-luna",messages:gateMessages,tools:[],reasoningEffort:"max",serviceTier:"fast",maxOutputTokens:12288,responseJsonSchema:{name:"trebell_gate",strict:true,schema},promptCacheComparisonResponseId:"resp-candidate",openAiContinuationResponseId:"",[NATIVE_OPENAI_CONTINUATION_IDENTITY]:token});
    assert.equal(first.finishReason,"incomplete");assert.equal(Object.prototype.hasOwnProperty.call(bodies[0],"previous_response_id"),false);
    const retryMessages=[...gateMessages,{role:"assistant",content:""},{role:"developer",content:"Return only the required JSON."}];
    const second=await manager.turn("openai",{model:"gpt-6-luna",messages:retryMessages,tools:[],reasoningEffort:"max",serviceTier:"fast",maxOutputTokens:32768,responseJsonSchema:{name:"trebell_gate",strict:true,schema},promptCacheComparisonResponseId:"resp-candidate",openAiContinuationResponseId:"resp-gate-incomplete",[NATIVE_OPENAI_CONTINUATION_IDENTITY]:token});
    assert.equal(bodies[1].previous_response_id,"resp-gate-incomplete");
    assert.equal(bodies[1].max_output_tokens,32768);
    assert.equal(bodies[1].input.length,1);assert.equal(bodies[1].input[0].role,"developer");
    assert.deepEqual(bodies[1].text,{format:{type:"json_schema",name:"trebell_gate",strict:true,schema}});
    assert.deepEqual(bodies[1].reasoning,{effort:"max",context:"current_turn"});
    assert.equal(bodies[1].service_tier,"fast");
    assert.deepEqual(bodies[1].prompt_cache_options,{mode:"implicit",comparison_response_id:"resp-candidate"});
    assert.equal(second.telemetry.responseContinuation.used,true);assert.equal(second.telemetry.responseContinuation.parentId,"resp-gate-incomplete");
  }finally{rmSync(root,{recursive:true,force:true})}
});

test("official OpenAI skips an aged continuation parent before it can fail on the wire",async()=>{
  const root=mkdtempSync(join(tmpdir(),"trebell-provider-aged-continuation-")),bodies=[];let calls=0;
  try{
    const manager=new ProviderManager({env:{TREBELL_HOME:root},fetchFn:async(_url,init={})=>{
      const body=JSON.parse(init.body||"{}");bodies.push(body);calls++;
      return Response.json({id:calls===1?"resp-aged-parent":"resp-fresh-child",model:body.model,status:"completed",output:[{type:"message",role:"assistant",content:[{type:"output_text",text:calls===1?"first":"second"}]}],usage:{input_tokens:4,output_tokens:1,total_tokens:5}});
    }});
    manager.setKey("openai","oa-key");const token={},user={role:"user",content:"first"};
    await manager.turn("openai",{model:"gpt-5.6",messages:[user],tools:[],[NATIVE_OPENAI_CONTINUATION_IDENTITY]:token});
    const entry=manager.openAiResponseContinuations.entries.get("resp-aged-parent");assert.ok(entry);entry.recordedAtMs=Date.now()-300_000;
    const result=await manager.turn("openai",{model:"gpt-5.6",messages:[user,{role:"assistant",content:"first"},{role:"user",content:"second"}],tools:[],promptCacheComparisonResponseId:"resp-aged-parent",[NATIVE_OPENAI_CONTINUATION_IDENTITY]:token});
    assert.equal(Object.prototype.hasOwnProperty.call(bodies[1],"previous_response_id"),false);assert.equal(bodies[1].input.length,3);
    assert.deepEqual(bodies[1].prompt_cache_options,{mode:"implicit",comparison_response_id:"resp-aged-parent"});
    assert.equal(result.telemetry.responseContinuation.used,false);assert.equal(result.telemetry.responseContinuation.attempted,false);assert.equal(result.telemetry.responseContinuation.fallback,false);assert.equal(result.telemetry.responseContinuation.parentExpired,true);
  }finally{rmSync(root,{recursive:true,force:true})}
});

test("official OpenAI continuation falls back to full input after history rewrite or manager restart",async()=>{
  const root=mkdtempSync(join(tmpdir(),"trebell-provider-continuation-fallback-")),bodies=[];
  try{
    const response=body=>Response.json({id:"resp-base",model:body.model,status:"completed",output:[{type:"message",role:"assistant",content:[{type:"output_text",text:"ok"}]}],usage:{input_tokens:1,output_tokens:1,total_tokens:2}}),manager=new ProviderManager({env:{TREBELL_HOME:root},fetchFn:async(_url,init={})=>{const body=JSON.parse(init.body||"{}");bodies.push(body);return response(body)}});
    manager.setKey("openai","oa-key");const original={role:"user",content:"Original task"};await manager.turn("openai",{model:"gpt-5.6",messages:[original],tools:[]});
    await manager.turn("openai",{model:"gpt-5.6",messages:[{role:"user",content:"Rewritten task"},{role:"assistant",content:"ok"},{role:"user",content:"continue"}],tools:[],promptCacheComparisonResponseId:"resp-base"});
    assert.equal(Object.prototype.hasOwnProperty.call(bodies[1],"previous_response_id"),false);assert.equal(bodies[1].input.length,3);
    const restartedBodies=[],restarted=new ProviderManager({env:{TREBELL_HOME:root},fetchFn:async(_url,init={})=>{const body=JSON.parse(init.body||"{}");restartedBodies.push(body);return response(body)}});
    await restarted.turn("openai",{model:"gpt-5.6",messages:[original,{role:"assistant",content:"ok"},{role:"user",content:"continue"}],tools:[],promptCacheComparisonResponseId:"resp-base"});
    assert.equal(Object.prototype.hasOwnProperty.call(restartedBodies[0],"previous_response_id"),false);assert.equal(restartedBodies[0].input.length,3);
  }finally{rmSync(root,{recursive:true,force:true})}
});

test("official OpenAI continuation retries once with full local context when the parent response is unavailable",async()=>{
  const root=mkdtempSync(join(tmpdir(),"trebell-provider-continuation-retry-")),bodies=[];let calls=0;
  try{
    const manager=new ProviderManager({env:{TREBELL_HOME:root},fetchFn:async(_url,init={})=>{
      const body=JSON.parse(init.body||"{}");bodies.push(body);calls++;
      if(calls===1)return Response.json({id:"resp-1",model:body.model,status:"completed",output:[{type:"message",role:"assistant",content:[{type:"output_text",text:"first"}]}],usage:{input_tokens:1,output_tokens:1,total_tokens:2}});
      if(calls===2)return new Response(JSON.stringify({error:{message:"Previous response is unavailable"}}),{status:404,headers:{"content-type":"application/json"}});
      return Response.json({id:"resp-2",model:body.model,status:"completed",output:[{type:"message",role:"assistant",content:[{type:"output_text",text:"second"}]}],usage:{input_tokens:2,output_tokens:1,total_tokens:3}});
    }});
    manager.setKey("openai","oa-key");const token={},firstUser={role:"user",content:"first"};await manager.turn("openai",{model:"gpt-5.6",messages:[firstUser],tools:[],[NATIVE_OPENAI_CONTINUATION_IDENTITY]:token});
    const result=await manager.turn("openai",{model:"gpt-5.6",messages:[firstUser,{role:"assistant",content:"first"},{role:"user",content:"second"}],tools:[],promptCacheComparisonResponseId:"resp-1",[NATIVE_OPENAI_CONTINUATION_IDENTITY]:token});
    assert.equal(bodies.length,3);assert.equal(bodies[1].previous_response_id,"resp-1");assert.equal(bodies[1].input.length,1);
    assert.equal(Object.prototype.hasOwnProperty.call(bodies[2],"previous_response_id"),false);assert.equal(bodies[2].input.length,3);
    assert.equal(result.text,"second");assert.equal(result.telemetry.responseContinuation.attempted,true);assert.equal(result.telemetry.responseContinuation.used,false);assert.equal(result.telemetry.responseContinuation.fallback,true);assert.equal(result.telemetry.responseContinuation.savedRequestBytes,0);assert.equal(result.telemetry.responseContinuation.inputBuildReused,false);assert.equal(result.telemetry.responseContinuation.wireAttempts,2);
  }finally{rmSync(root,{recursive:true,force:true})}
});

test("official OpenAI Native uses exact call_id for incremental tool-result continuation on one WebSocket lane",async()=>{
  const root=mkdtempSync(join(tmpdir(),"trebell-provider-ws-")),requests=[];let fetchCalls=0,factoryCalls=0;
  try{
    const manager=new ProviderManager({
      env:{TREBELL_HOME:root},fetchFn:async()=>{fetchCalls++;throw new Error("HTTP should not run when the WebSocket succeeds")},
      openAiResponsesWebSocketFactory:options=>{factoryCalls++;assert.equal(options.apiKey,"oa-key");return {request:async(body,{streamId})=>{requests.push({body:structuredClone(body),streamId});const index=requests.length;return {requestBytes:321,response:{id:"resp-ws-"+index,model:body.model,status:"completed",output:index===1?[{type:"function_call",id:"fc-item-1",call_id:"call-1",name:"trebell_terminal__run",arguments:'{"command":"node","args":["verify.mjs"]}'}]:[{type:"message",role:"assistant",content:[{type:"output_text",text:"done"}]}]},telemetry:{responseBytes:123,timeToFirstTokenMs:index===1?null:4,totalLatencyMs:8}}}}},
    });
    manager.setKey("openai","oa-key");const token={},tools=[{type:"namespace",name:"trebell_terminal",tools:[{name:"run",inputSchema:{type:"object",properties:{command:{type:"string"},args:{type:"array",items:{type:"string"}}}}}]}],user={role:"user",content:"Run verifier"};
    const first=await manager.turn("openai",{model:"gpt-5.6",messages:[user],tools,metadata:{sessionId:"native_abc"},[NATIVE_OPENAI_CONTINUATION_IDENTITY]:token},{streamResponses:true});
    const second=await manager.turn("openai",{model:"gpt-5.6",messages:[user,{role:"assistant",content:first.text,toolCalls:first.toolCalls},{role:"tool",toolCallId:"call-1",content:"exit 1"}],tools,metadata:{sessionId:"native_abc"},promptCacheComparisonResponseId:"resp-ws-1",[NATIVE_OPENAI_CONTINUATION_IDENTITY]:token},{streamResponses:true});
    assert.equal(first.toolCalls[0].id,"call-1");assert.equal(fetchCalls,0);assert.equal(factoryCalls,1);assert.deepEqual(requests.map(item=>item.streamId),["native_abc","native_abc"]);assert.equal(requests[0].body.input.length,1);assert.equal(requests[1].body.previous_response_id,"resp-ws-1");assert.equal(requests[1].body.input.length,1);assert.equal(requests[1].body.input[0].type,"function_call_output");assert.equal(requests[1].body.input[0].call_id,"call-1");
    assert.equal(first.telemetry.wireApi,"openai-responses-websocket");assert.equal(first.telemetry.persistentConnection,true);assert.equal(second.telemetry.responseContinuation.used,true);assert.equal(second.telemetry.responseContinuation.inputBuildReused,true);assert.equal(second.text,"done");
  }finally{rmSync(root,{recursive:true,force:true})}
});

test("official OpenAI replays full local context before using a parent from a replaced WebSocket connection",async()=>{
  const root=mkdtempSync(join(tmpdir(),"trebell-provider-ws-reconnect-parent-")),requests=[];let factoryCalls=0,fetchCalls=0,resetFirst=null;
  try{
    const manager=new ProviderManager({
      env:{TREBELL_HOME:root},openAiResponsesWebSocketRetryMs:0,
      fetchFn:async()=>{fetchCalls++;throw new Error("HTTP should not be needed for proactive WebSocket recovery")},
      openAiResponsesWebSocketFactory:options=>{
        factoryCalls++;const instance=factoryCalls;let open=true,generation=1;
        const transport={
          connectionState:()=>({open,generation}),
          close:()=>{open=false;generation++},
          request:async body=>{requests.push({instance,body:structuredClone(body)});return {requestBytes:50,response:{id:instance===1?"resp-old-socket":"resp-new-socket",model:body.model,status:"completed",output:[{type:"message",role:"assistant",content:[{type:"output_text",text:instance===1?"first":"second"}]}]},telemetry:{responseBytes:40,totalLatencyMs:1,timeToFirstTokenMs:1}}},
        };
        if(instance===1)resetFirst=()=>options.onReset?.({reason:"transport_failure"});
        return transport;
      },
    });
    manager.setKey("openai","oa-key");const token={},user={role:"user",content:"First"};
    const first=await manager.turn("openai",{model:"gpt-5.6",messages:[user],tools:[],metadata:{sessionId:"native_ws_reconnect_parent"},[NATIVE_OPENAI_CONTINUATION_IDENTITY]:token},{streamResponses:true});
    resetFirst();
    const second=await manager.turn("openai",{model:"gpt-5.6",messages:[user,{role:"assistant",content:first.text,toolCalls:[]},{role:"user",content:"Second"}],tools:[],metadata:{sessionId:"native_ws_reconnect_parent"},promptCacheComparisonResponseId:"resp-old-socket",[NATIVE_OPENAI_CONTINUATION_IDENTITY]:token},{streamResponses:true});
    assert.equal(factoryCalls,2);assert.equal(fetchCalls,0);assert.equal(requests.length,2);assert.equal(requests[1].instance,2);assert.equal(Object.prototype.hasOwnProperty.call(requests[1].body,"previous_response_id"),false);assert.equal(requests[1].body.input.length,3);
    assert.equal(second.text,"second");assert.equal(second.telemetry.responseContinuation.attempted,true);assert.equal(second.telemetry.responseContinuation.used,false);assert.equal(second.telemetry.responseContinuation.fallback,true);assert.equal(second.telemetry.responseContinuation.fallbackReason,"websocket_connection_replaced");assert.equal(second.telemetry.responseContinuation.savedRequestBytes,0);assert.equal(second.telemetry.responseContinuation.inputBuildReused,false);assert.equal(second.telemetry.responseContinuation.wireAttempts,1);
  }finally{rmSync(root,{recursive:true,force:true})}
});

test("official OpenAI can force a control turn onto HTTPS without disturbing the Native WebSocket lane",async()=>{
  const root=mkdtempSync(join(tmpdir(),"trebell-provider-ws-control-http-")),bodies=[];let factoryCalls=0;
  try{
    const manager=new ProviderManager({
      env:{TREBELL_HOME:root},
      openAiResponsesWebSocketFactory:()=>{factoryCalls++;throw new Error("completion control turn must not open the persistent WebSocket")},
      fetchFn:async(_url,init={})=>{
        const body=JSON.parse(init.body||"{}");bodies.push(body);
        return Response.json({id:"resp-http-control",model:body.model,status:"completed",output:[{type:"message",role:"assistant",content:[{type:"output_text",text:'{"status":"complete"}'}]}],usage:{input_tokens:10,output_tokens:2,total_tokens:12}});
      },
    });
    manager.setKey("openai","oa-key");
    const result=await manager.turn("openai",{
      model:"gpt-5.6",
      messages:[{role:"user",content:"task"},{role:"assistant",content:"candidate"},{role:"developer",content:"judge"}],
      tools:[],
      metadata:{sessionId:"native_control_http"},
      promptCacheComparisonResponseId:"resp-main-candidate",
      openAiContinuationResponseId:"",
      openAiDisableWebSocket:true,
    },{streamResponses:true});
    assert.equal(factoryCalls,0);assert.equal(bodies.length,1);
    assert.equal(Object.prototype.hasOwnProperty.call(bodies[0],"previous_response_id"),false);
    assert.deepEqual(bodies[0].prompt_cache_options,{mode:"implicit",comparison_response_id:"resp-main-candidate"});
    assert.equal(result.telemetry.persistentConnection,false);
    assert.equal(result.telemetry.responseContinuation.attempted,false);
  }finally{rmSync(root,{recursive:true,force:true})}
});

test("OpenAI WebSocket continuation validation rejection retries once with full HTTPS context",async()=>{
  const root=mkdtempSync(join(tmpdir(),"trebell-provider-ws-continuation-fallback-")),httpBodies=[];let wsCalls=0;
  try{
    const manager=new ProviderManager({
      env:{TREBELL_HOME:root},
      openAiResponsesWebSocketFactory:()=>({request:async body=>{
        wsCalls++;
        if(wsCalls===1)return {requestBytes:100,response:{id:"resp-ws-parent",model:body.model,status:"completed",output:[{type:"message",role:"assistant",content:[{type:"output_text",text:"first"}]}]},telemetry:{responseBytes:80,totalLatencyMs:1,timeToFirstTokenMs:1}};
        const error=new Error("Previous response is unavailable.");error.webSocketFailureKind="api_error";error.replaySafe=false;error.retryable=false;error.webSocketEvent={type:"error",status:404,error:{type:"invalid_request_error",message:error.message}};error.webSocketTelemetry={requestBytes:75,responseBytes:40,timeToFirstTokenMs:null};throw error;
      }}),
      fetchFn:async(_url,init={})=>{const body=JSON.parse(init.body||"{}");httpBodies.push(body);return new Response([
        'data: '+JSON.stringify({type:"response.completed",response:{id:"resp-http-child",model:body.model,status:"completed",output:[{type:"message",role:"assistant",content:[{type:"output_text",text:"recovered"}]}],usage:{input_tokens:3,output_tokens:1,total_tokens:4}}}),
        "",
        "",
      ].join("\n"),{status:200,headers:{"content-type":"text/event-stream"}})},
    });
    manager.setKey("openai","oa-key");const token={},user={role:"user",content:"First"};
    const first=await manager.turn("openai",{model:"gpt-5.6",messages:[user],tools:[],metadata:{sessionId:"native_ws_continuation_reject"},[NATIVE_OPENAI_CONTINUATION_IDENTITY]:token},{streamResponses:true});
    const second=await manager.turn("openai",{model:"gpt-5.6",messages:[user,{role:"assistant",content:first.text,toolCalls:[]},{role:"user",content:"Second"}],tools:[],metadata:{sessionId:"native_ws_continuation_reject"},promptCacheComparisonResponseId:"resp-ws-parent",[NATIVE_OPENAI_CONTINUATION_IDENTITY]:token},{streamResponses:true});
    assert.equal(second.text,"recovered");assert.equal(wsCalls,2);assert.equal(httpBodies.length,1);assert.equal(Object.prototype.hasOwnProperty.call(httpBodies[0],"previous_response_id"),false);assert.equal(httpBodies[0].input.length,3);
    assert.equal(second.telemetry.webSocketFallback.replaySafe,true);assert.equal(second.telemetry.webSocketFallback.retried,true);assert.equal(second.telemetry.responseContinuation.attempted,true);assert.equal(second.telemetry.responseContinuation.used,false);assert.equal(second.telemetry.responseContinuation.fallback,true);assert.equal(second.telemetry.responseContinuation.wireAttempts,2);
  }finally{rmSync(root,{recursive:true,force:true})}
});

test("OpenAI WebSocket pre-send connection failure trips the circuit breaker and safely retries with full HTTPS context",async()=>{
  const root=mkdtempSync(join(tmpdir(),"trebell-provider-ws-fallback-")),httpBodies=[];let factoryCalls=0;
  try{
    const manager=new ProviderManager({
      env:{TREBELL_HOME:root},
      openAiResponsesWebSocketFactory:options=>{factoryCalls++;return {request:async()=>{options.onReset?.({reason:"connect_failure"});const error=new Error("socket did not connect");error.transportFailure=true;error.webSocketFailureKind="transport";error.replaySafe=true;error.retryable=false;error.webSocketTelemetry={requestBytes:0,responseBytes:0,timeToFirstTokenMs:null};throw error}}},
      fetchFn:async(_url,init={})=>{const body=JSON.parse(init.body||"{}");httpBodies.push(body);return Response.json({id:"resp-http",model:body.model,status:"completed",output:[{type:"message",role:"assistant",content:[{type:"output_text",text:"http fallback"}]}],usage:{input_tokens:2,output_tokens:1,total_tokens:3}})},
    });
    manager.setKey("openai","oa-key");const messages=[{role:"user",content:"hello"}],request={model:"gpt-5.6",messages,tools:[],metadata:{sessionId:"native_ws_fail"}};
    const first=await manager.turn("openai",request,{streamResponses:true});assert.equal(first.text,"http fallback");assert.equal(factoryCalls,1);assert.equal(httpBodies.length,1);assert.equal(Object.prototype.hasOwnProperty.call(httpBodies[0],"previous_response_id"),false);assert.deepEqual(httpBodies[0].prompt_cache_options,{mode:"implicit"});assert.equal(first.telemetry.webSocketFallback.transportFailure,true);assert.equal(first.telemetry.webSocketFallback.replaySafe,true);assert.equal(first.telemetry.webSocketFallback.retried,true);assert.equal(first.telemetry.webSocketFallback.requestBytes,0);
    await manager.turn("openai",request,{streamResponses:true});assert.equal(factoryCalls,1,"circuit breaker should keep later turns on HTTP");assert.equal(httpBodies.length,2);
  }finally{rmSync(root,{recursive:true,force:true})}
});

test("OpenAI WebSocket transient failure preserves a proven continuation for HTTPS fallback",async()=>{
  const root=mkdtempSync(join(tmpdir(),"trebell-provider-ws-continuation-preserve-")),httpBodies=[];let wsCalls=0;
  try{
    const manager=new ProviderManager({
      env:{TREBELL_HOME:root},
      openAiResponsesWebSocketFactory:options=>({close:()=>{},request:async body=>{
        wsCalls++;
        if(wsCalls===1)return {requestBytes:20,response:{id:"resp-parent",model:body.model,status:"completed",output:[{type:"message",role:"assistant",content:[{type:"output_text",text:"first"}]}]},telemetry:{responseBytes:20,totalLatencyMs:1,timeToFirstTokenMs:1}};
        options.onReset?.({reason:"connect_failure"});const error=new Error("socket did not connect");error.transportFailure=true;error.webSocketFailureKind="transport";error.replaySafe=true;error.retryable=false;error.webSocketTelemetry={requestBytes:0,responseBytes:0,timeToFirstTokenMs:null};throw error;
      }}),
      fetchFn:async(_url,init={})=>{const body=JSON.parse(init.body||"{}");httpBodies.push(body);return Response.json({id:"resp-http-child",model:body.model,status:"completed",output:[{type:"message",role:"assistant",content:[{type:"output_text",text:"fallback"}]}],usage:{}})},
    });
    manager.setKey("openai","oa-key");const token={},user={role:"user",content:"First"};
    const first=await manager.turn("openai",{model:"gpt-5.6",messages:[user],tools:[],metadata:{sessionId:"native_ws_preserve"},[NATIVE_OPENAI_CONTINUATION_IDENTITY]:token},{streamResponses:true});
    const second=await manager.turn("openai",{model:"gpt-5.6",messages:[user,{role:"assistant",content:first.text,toolCalls:[]},{role:"user",content:"Second"}],tools:[],metadata:{sessionId:"native_ws_preserve"},promptCacheComparisonResponseId:"resp-parent",[NATIVE_OPENAI_CONTINUATION_IDENTITY]:token},{streamResponses:true});
    assert.equal(second.text,"fallback");assert.equal(httpBodies.length,1);assert.equal(httpBodies[0].previous_response_id,"resp-parent");assert.equal(httpBodies[0].input.length,1);
    assert.equal(second.telemetry.webSocketFallback.retried,true);assert.equal(second.telemetry.responseContinuation.used,true);assert.equal(second.telemetry.responseContinuation.parentId,"resp-parent");
  }finally{rmSync(root,{recursive:true,force:true})}
});

test("OpenAI WebSocket transient circuit breaker backs off repeated failures exponentially",async()=>{
  const root=mkdtempSync(join(tmpdir(),"trebell-provider-ws-backoff-"));let now=1_000,factoryCalls=0,fetchCalls=0;
  try{
    const manager=new ProviderManager({env:{TREBELL_HOME:root},nowFn:()=>now,openAiResponsesWebSocketRetryMs:50,openAiResponsesWebSocketFactory:options=>{factoryCalls++;return {close:()=>{},request:async()=>{options.onReset?.({reason:"connect_failure"});const error=new Error("connect failed");error.transportFailure=true;error.webSocketFailureKind="transport";error.replaySafe=true;error.webSocketTelemetry={requestBytes:0,responseBytes:0,timeToFirstTokenMs:null};throw error}}},fetchFn:async(_url,init={})=>{fetchCalls++;const body=JSON.parse(init.body||"{}");return Response.json({id:"resp-http-"+fetchCalls,model:body.model,status:"completed",output:[{type:"message",role:"assistant",content:[{type:"output_text",text:"http"}]}],usage:{}})}});manager.setKey("openai","oa-key");const request={model:"gpt-5.6",messages:[{role:"user",content:"hello"}],tools:[],metadata:{sessionId:"native_backoff"}};
    await manager.turn("openai",request,{streamResponses:true});assert.equal(factoryCalls,1);
    now+=51;await manager.turn("openai",request,{streamResponses:true});assert.equal(factoryCalls,2);
    now+=51;await manager.turn("openai",request,{streamResponses:true});assert.equal(factoryCalls,2,"second failure should double the cooldown");
    now+=50;await manager.turn("openai",request,{streamResponses:true});assert.equal(factoryCalls,3);assert.equal(fetchCalls,4);
  }finally{rmSync(root,{recursive:true,force:true})}
});

test("OpenAI WebSocket safe HTTPS fallback uses only the remaining response-header timeout budget",async()=>{
  const root=mkdtempSync(join(tmpdir(),"trebell-provider-ws-deadline-"));let httpStarted=0;
  try{
    const manager=new ProviderManager({requestTimeoutMs:200,env:{TREBELL_HOME:root},openAiResponsesWebSocketFactory:()=>({request:async()=>{await new Promise(resolve=>setTimeout(resolve,120));const error=new Error("connect failed late");error.transportFailure=true;error.webSocketFailureKind="transport";error.replaySafe=true;error.retryable=false;throw error}}),fetchFn:async(_url,init={})=>{httpStarted=Date.now();await new Promise((resolve,reject)=>{const abort=()=>reject(init.signal.reason);if(init.signal.aborted)return abort();init.signal.addEventListener("abort",abort,{once:true})});throw new Error("unreachable")}});manager.setKey("openai","oa-key");
    await assert.rejects(manager.turn("openai",{model:"gpt-5.6",messages:[{role:"user",content:"hello"}],tools:[],metadata:{sessionId:"native_deadline"}},{streamResponses:true}),error=>error?.name==="TimeoutError");assert.ok(Date.now()-httpStarted<185,"fallback received a fresh header timeout instead of the remaining request budget");
  }finally{rmSync(root,{recursive:true,force:true})}
});

test("OpenAI HTTPS streaming treats the provider timeout as inactivity after response headers",async()=>{
  const root=mkdtempSync(join(tmpdir(),"trebell-provider-stream-progress-"));const encoder=new TextEncoder();let fetchSignal=null;
  try{
    const manager=new ProviderManager({requestTimeoutMs:40,env:{TREBELL_HOME:root},fetchFn:async(_url,init={})=>{
      fetchSignal=init.signal;let controller=null;
      const stream=new ReadableStream({start(value){controller=value;setTimeout(()=>controller.enqueue(encoder.encode('data: {"type":"response.output_text.delta","delta":"working"}\n\n')),25);setTimeout(()=>{controller.enqueue(encoder.encode('data: {"type":"response.completed","response":{"id":"resp-long","model":"gpt-5.6","status":"completed","output":[{"type":"message","role":"assistant","content":[{"type":"output_text","text":"done"}]}],"usage":{}}}\n\n'));controller.close()},55)}});
      init.signal?.addEventListener?.("abort",()=>{try{controller.error(init.signal.reason)}catch{}},{once:true});
      return new Response(stream,{status:200,headers:{"content-type":"text/event-stream"}});
    }});manager.setKey("openai","oa-key");const started=Date.now();
    const result=await manager.turn("openai",{model:"gpt-5.6",messages:[{role:"user",content:"hello"}],tools:[]},{streamResponses:true});assert.equal(result.text,"done");assert.ok(Date.now()-started>40,"stream should outlive the original absolute timeout when progress continues");assert.equal(fetchSignal.aborted,false);
  }finally{rmSync(root,{recursive:true,force:true})}
});

test("OpenAI HTTPS streaming still times out when the response body makes no progress",async()=>{
  const root=mkdtempSync(join(tmpdir(),"trebell-provider-stream-idle-"));
  try{
    const manager=new ProviderManager({requestTimeoutMs:25,env:{TREBELL_HOME:root},fetchFn:async()=>new Response(new ReadableStream({start(){}}),{status:200,headers:{"content-type":"text/event-stream"}})});manager.setKey("openai","oa-key");
    await assert.rejects(manager.turn("openai",{model:"gpt-5.6",messages:[{role:"user",content:"hello"}],tools:[]},{streamResponses:true}),error=>error?.name==="TimeoutError"&&error?.telemetry?.streaming===true);
  }finally{rmSync(root,{recursive:true,force:true})}
});

test("OpenAI WebSocket post-send transport failure is caller-retryable and later attempts use HTTPS",async()=>{
  const root=mkdtempSync(join(tmpdir(),"trebell-provider-ws-uncertain-"));let factoryCalls=0,fetchCalls=0;
  try{
    const manager=new ProviderManager({env:{TREBELL_HOME:root},openAiResponsesWebSocketFactory:options=>{factoryCalls++;return {request:async()=>{options.onReset?.({reason:"transport_failure"});const error=new Error("socket broke after send");error.transportFailure=true;error.webSocketFailureKind="transport";error.replaySafe=false;error.retryable=false;error.webSocketTelemetry={requestBytes:91,responseBytes:4,timeToFirstTokenMs:null};throw error}}},fetchFn:async(_url,init={})=>{fetchCalls++;const body=JSON.parse(init.body||"{}");return Response.json({id:"resp-http",model:body.model,status:"completed",output:[{type:"message",role:"assistant",content:[{type:"output_text",text:"later http"}]}],usage:{}})}});manager.setKey("openai","oa-key");
    const request={model:"gpt-5.6",messages:[{role:"user",content:"hello"}],tools:[],metadata:{sessionId:"native_uncertain"}};await assert.rejects(manager.turn("openai",request,{streamResponses:true}),error=>error?.retryable===true&&error?.transportFailure===true&&error?.telemetry?.webSocketFallback?.retried===false);assert.equal(fetchCalls,0);
    const second=await manager.turn("openai",request,{streamResponses:true});assert.equal(second.text,"later http");assert.equal(factoryCalls,1);assert.equal(fetchCalls,1);
  }finally{rmSync(root,{recursive:true,force:true})}
});

test("OpenAI WebSocket server_error remains caller-retryable through ProviderManager",async()=>{
  const root=mkdtempSync(join(tmpdir(),"trebell-provider-ws-server-error-"));
  try{
    const manager=new ProviderManager({env:{TREBELL_HOME:root},openAiResponsesWebSocketFactory:()=>({request:async()=>{const error=new Error("Sorry, something went wrong.");error.webSocketFailureKind="api_error";error.replaySafe=false;error.retryable=true;error.webSocketEvent={type:"error",error:{type:"server_error",code:null,message:error.message}};error.webSocketTelemetry={requestBytes:42,responseBytes:17,timeToFirstTokenMs:5};throw error}}),fetchFn:async()=>{throw new Error("HTTP should not run for a post-send server_error retry handoff")}});
    manager.setKey("openai","oa-key");const request={model:"gpt-5.6",messages:[{role:"user",content:"hello"}],tools:[],metadata:{sessionId:"native_server_error"}};
    await assert.rejects(manager.turn("openai",request,{streamResponses:true}),error=>error?.retryable===true&&error?.telemetry?.webSocketFallback?.failureKind==="api_error");
  }finally{rmSync(root,{recursive:true,force:true})}
});

test("OpenAI WebSocket rate limit is caller-retryable without cooling the healthy socket",async()=>{
  const root=mkdtempSync(join(tmpdir(),"trebell-provider-ws-rate-limit-"));let factoryCalls=0,requests=0,closed=0,fetchCalls=0;
  try{
    const manager=new ProviderManager({
      env:{TREBELL_HOME:root},
      openAiResponsesWebSocketFactory:()=>{factoryCalls++;return {
        close:()=>{closed++},
        request:async body=>{
          requests++;
          if(requests===1){const error=new Error("Rate limit reached. Please try again in 2.434s.");error.code="rate_limit_exceeded";error.webSocketFailureKind="api_error";error.replaySafe=false;error.retryable=true;error.rateLimited=true;error.retryAfterMs=2434;error.webSocketTelemetry={requestBytes:40,responseBytes:20,timeToFirstTokenMs:null};throw error}
          return {requestBytes:11,response:{id:"resp-after-limit",model:body.model,status:"completed",output:[{type:"message",role:"assistant",content:[{type:"output_text",text:"after limit"}]}]},telemetry:{responseBytes:12,totalLatencyMs:1,timeToFirstTokenMs:1}};
        },
      }},
      fetchFn:async()=>{fetchCalls++;throw new Error("HTTP should not run while the socket is healthy")},
    });
    manager.setKey("openai","oa-key");const request={model:"gpt-5.6",messages:[{role:"user",content:"hello"}],tools:[],metadata:{sessionId:"native_rate_limit"}};
    await assert.rejects(manager.turn("openai",request,{streamResponses:true}),error=>error?.retryable===true&&error?.rateLimited===true&&error?.retryAfterMs===2434);
    assert.equal(closed,0);
    const recovered=await manager.turn("openai",request,{streamResponses:true});
    assert.equal(recovered.text,"after limit");assert.equal(recovered.telemetry.persistentConnection,true);assert.equal(factoryCalls,1);assert.equal(fetchCalls,0);
  }finally{rmSync(root,{recursive:true,force:true})}
});

test("HTTP 429 rate limits carry the server wait while exhausted quota stays terminal",async()=>{
  const root=mkdtempSync(join(tmpdir(),"trebell-provider-http-429-"));let mode="rate";
  try{
    const manager=new ProviderManager({env:{TREBELL_HOME:root},fetchFn:async()=>mode==="rate"
      ?new Response(JSON.stringify({error:{type:"tokens",code:"rate_limit_exceeded",message:"Rate limit reached. Please try again in 2.434s."}}),{status:429,headers:{"content-type":"application/json","retry-after-ms":"2434"}})
      :new Response(JSON.stringify({error:{type:"insufficient_quota",code:"insufficient_quota",message:"You exceeded your current quota."}}),{status:429,headers:{"content-type":"application/json"}})});
    manager.setKey("openai","oa-key");const request={model:"gpt-5.6",messages:[{role:"user",content:"hello"}],tools:[],metadata:{sessionId:"native_http_429"}};
    await assert.rejects(manager.turn("openai",request),error=>error?.status===429&&error?.retryable===true&&error?.rateLimited===true&&error?.retryAfterMs===2434);
    mode="quota";
    await assert.rejects(manager.turn("openai",request),error=>error?.status===429&&error?.retryable===false&&error?.rateLimited===undefined);
  }finally{rmSync(root,{recursive:true,force:true})}
});

test("OpenAI WebSocket retryable response failure cools the lane so the caller retry uses HTTPS",async()=>{
  const root=mkdtempSync(join(tmpdir(),"trebell-provider-ws-response-retry-"));let factoryCalls=0,fetchCalls=0,closed=0;
  try{
    const manager=new ProviderManager({
      env:{TREBELL_HOME:root},
      openAiResponsesWebSocketFactory:()=>{factoryCalls++;return {
        close:()=>{closed++},
        request:async()=>{
          const error=new Error("An error occurred while processing your request. You can retry your request.");
          error.webSocketFailureKind="response_failed";error.replaySafe=false;error.retryable=true;
          error.webSocketTelemetry={requestBytes:43,responseBytes:19,timeToFirstTokenMs:3};
          throw error;
        },
      }},
      fetchFn:async(_url,init={})=>{fetchCalls++;const body=JSON.parse(init.body||"{}");return Response.json({id:"resp-http-retry",model:body.model,status:"completed",output:[{type:"message",role:"assistant",content:[{type:"output_text",text:"recovered over http"}]}],usage:{}})},
    });
    manager.setKey("openai","oa-key");const request={model:"gpt-5.6",messages:[{role:"user",content:"hello"}],tools:[],metadata:{sessionId:"native_response_retry"}};
    await assert.rejects(manager.turn("openai",request,{streamResponses:true}),error=>error?.retryable===true&&error?.telemetry?.webSocketFallback?.failureKind==="response_failed");
    assert.equal(closed,1);
    const recovered=await manager.turn("openai",request,{streamResponses:true});
    assert.equal(recovered.text,"recovered over http");assert.equal(recovered.telemetry.persistentConnection,false);assert.equal(factoryCalls,1);assert.equal(fetchCalls,1);
  }finally{rmSync(root,{recursive:true,force:true})}
});

test("OpenAI WebSocket transient circuit breaker probes a fresh socket on a later turn after cooldown",async()=>{
  const root=mkdtempSync(join(tmpdir(),"trebell-provider-ws-cooldown-"));let now=1_000,factoryCalls=0,fetchCalls=0;
  try{
    const manager=new ProviderManager({env:{TREBELL_HOME:root},nowFn:()=>now,openAiResponsesWebSocketRetryMs:50,openAiResponsesWebSocketFactory:options=>{factoryCalls++;if(factoryCalls===1)return {close:()=>{},request:async()=>{options.onReset?.({reason:"connect_failure"});const error=new Error("temporary connect failure");error.transportFailure=true;error.webSocketFailureKind="transport";error.replaySafe=true;error.retryable=false;error.webSocketTelemetry={requestBytes:0,responseBytes:0,timeToFirstTokenMs:null};throw error}};return {close:()=>{},request:async body=>({requestBytes:11,response:{id:"resp-ws-recovered",model:body.model,status:"completed",output:[{type:"message",role:"assistant",content:[{type:"output_text",text:"websocket recovered"}]}]},telemetry:{responseBytes:12,totalLatencyMs:1,timeToFirstTokenMs:1}})}},fetchFn:async(_url,init={})=>{fetchCalls++;const body=JSON.parse(init.body||"{}");return Response.json({id:`resp-http-${fetchCalls}`,model:body.model,status:"completed",output:[{type:"message",role:"assistant",content:[{type:"output_text",text:"http"}]}],usage:{}})}});manager.setKey("openai","oa-key");const request={model:"gpt-5.6",messages:[{role:"user",content:"hello"}],tools:[],metadata:{sessionId:"native_cooldown"}};
    const first=await manager.turn("openai",request,{streamResponses:true});assert.equal(first.text,"http");assert.equal(factoryCalls,1);assert.equal(fetchCalls,1);
    const duringCooldown=await manager.turn("openai",request,{streamResponses:true});assert.equal(duringCooldown.text,"http");assert.equal(factoryCalls,1);assert.equal(fetchCalls,2);
    now+=51;const recovered=await manager.turn("openai",request,{streamResponses:true});assert.equal(recovered.text,"websocket recovered");assert.equal(recovered.telemetry.persistentConnection,true);assert.equal(factoryCalls,2);assert.equal(fetchCalls,2);
  }finally{rmSync(root,{recursive:true,force:true})}
});

test("OpenAI WebSocket protocol circuit breaker stays closed for the process even after transient cooldown passes",async()=>{
  const root=mkdtempSync(join(tmpdir(),"trebell-provider-ws-protocol-breaker-"));let now=1_000,factoryCalls=0,fetchCalls=0;
  try{
    const manager=new ProviderManager({env:{TREBELL_HOME:root},nowFn:()=>now,openAiResponsesWebSocketRetryMs:10,openAiResponsesWebSocketFactory:options=>{factoryCalls++;return {close:()=>{},request:async()=>{options.onReset?.({reason:"protocol_failure"});const error=new Error("bad protocol event");error.protocolFailure=true;error.webSocketFailureKind="protocol";error.replaySafe=false;error.retryable=false;error.webSocketTelemetry={requestBytes:44,responseBytes:9,timeToFirstTokenMs:null};throw error}}},fetchFn:async(_url,init={})=>{fetchCalls++;const body=JSON.parse(init.body||"{}");return Response.json({id:"resp-http",model:body.model,status:"completed",output:[{type:"message",role:"assistant",content:[{type:"output_text",text:"http after protocol failure"}]}],usage:{}})}});manager.setKey("openai","oa-key");const request={model:"gpt-5.6",messages:[{role:"user",content:"hello"}],tools:[],metadata:{sessionId:"native_protocol_breaker"}};
    await assert.rejects(manager.turn("openai",request,{streamResponses:true}),error=>error?.protocolFailure===true&&error?.retryable===false);assert.equal(fetchCalls,0);now+=10_000;
    const second=await manager.turn("openai",request,{streamResponses:true});assert.equal(second.text,"http after protocol failure");assert.equal(factoryCalls,1);assert.equal(fetchCalls,1);
  }finally{rmSync(root,{recursive:true,force:true})}
});

test("OpenAI WebSocket response failure is not replayed and does not trip the socket circuit breaker",async()=>{
  const root=mkdtempSync(join(tmpdir(),"trebell-provider-ws-api-fail-"));let factoryCalls=0,fetchCalls=0,requests=0;
  try{
    const manager=new ProviderManager({env:{TREBELL_HOME:root},openAiResponsesWebSocketFactory:()=>{factoryCalls++;return {request:async body=>{requests++;if(requests===1){const error=new Error("model rejected request");error.code="model_error";error.webSocketFailureKind="response_failed";error.replaySafe=false;error.retryable=false;error.webSocketTelemetry={requestBytes:50,responseBytes:25,timeToFirstTokenMs:null};throw error}return {requestBytes:40,response:{id:"resp-ok",model:body.model,status:"completed",output:[{type:"message",role:"assistant",content:[{type:"output_text",text:"socket still healthy"}]}]},telemetry:{responseBytes:20,totalLatencyMs:1,timeToFirstTokenMs:1}}}}},fetchFn:async()=>{fetchCalls++;throw new Error("HTTP should not run")}});manager.setKey("openai","oa-key");const request={model:"gpt-5.6",messages:[{role:"user",content:"hello"}],tools:[],metadata:{sessionId:"native_api_fail"}};
    await assert.rejects(manager.turn("openai",request,{streamResponses:true}),error=>error?.retryable===false&&error?.telemetry?.webSocketFallback?.failureKind==="response_failed");const second=await manager.turn("openai",request,{streamResponses:true});assert.equal(second.text,"socket still healthy");assert.equal(factoryCalls,1);assert.equal(fetchCalls,0);
  }finally{rmSync(root,{recursive:true,force:true})}
});

test("OpenAI WebSocket invalid tool-output state retries once over HTTPS with full local context",async()=>{
  const root=mkdtempSync(join(tmpdir(),"trebell-provider-ws-tool-output-fallback-")),httpBodies=[];let socketCalls=0;
  try{
    const manager=new ProviderManager({
      env:{TREBELL_HOME:root},
      openAiResponsesWebSocketFactory:()=>({request:async()=>{
        socketCalls++;
        const error=new Error("No tool output found for function call call-1.");
        error.webSocketFailureKind="api_error";error.replaySafe=false;error.retryable=false;
        error.webSocketEvent={status:400,error:{message:error.message}};
        error.webSocketTelemetry={requestBytes:99,responseBytes:20,timeToFirstTokenMs:null};
        throw error;
      }}),
      fetchFn:async(_url,init={})=>{
        const body=JSON.parse(init.body||"{}");httpBodies.push(body);
        return new Response(JSON.stringify({id:"resp-http",model:body.model,status:"completed",output:[{type:"message",role:"assistant",content:[{type:"output_text",text:"recovered"}]}],usage:{input_tokens:4,output_tokens:1,total_tokens:5}}),{status:200,headers:{"content-type":"application/json"}});
      },
    });
    manager.setKey("openai","oa-key");
    const result=await manager.turn("openai",{model:"gpt-6-luna",messages:[{role:"user",content:"task"}],tools:[],metadata:{sessionId:"native-tool-output-fallback"}},{streamResponses:true});
    assert.equal(socketCalls,1);assert.equal(httpBodies.length,1);assert.equal(Object.prototype.hasOwnProperty.call(httpBodies[0],"previous_response_id"),false);
    assert.equal(result.text,"recovered");assert.equal(result.telemetry.webSocketFallback.retried,true);
  }finally{rmSync(root,{recursive:true,force:true})}
});

test("OpenAI WebSocket timeout is caller-retryable without blind in-turn replay and disables later socket attempts",async()=>{
  const root=mkdtempSync(join(tmpdir(),"trebell-provider-ws-timeout-"));let factoryCalls=0,fetchCalls=0,closeCalls=0;
  try{
    const manager=new ProviderManager({requestTimeoutMs:25,env:{TREBELL_HOME:root},openAiResponsesWebSocketFactory:()=>{factoryCalls++;return {close:()=>{closeCalls++},request:async(_body,{idleTimeoutMs})=>{await new Promise(resolve=>setTimeout(resolve,idleTimeoutMs));const error=new DOMException("idle","TimeoutError");error.replaySafe=false;error.retryable=false;error.webSocketFailureKind="timeout";error.webSocketTelemetry={requestBytes:50,responseBytes:10,timeToFirstTokenMs:null};throw error}}},fetchFn:async(_url,init={})=>{fetchCalls++;const body=JSON.parse(init.body||"{}");return Response.json({id:"resp-http",model:body.model,status:"completed",output:[{type:"message",role:"assistant",content:[{type:"output_text",text:"fallback"}]}],usage:{}})}});manager.setKey("openai","oa-key");
    const request={model:"gpt-5.6",messages:[{role:"user",content:"hello"}],tools:[],metadata:{sessionId:"native_timeout"}};
    await assert.rejects(manager.turn("openai",request,{streamResponses:true}),error=>error?.name==="TimeoutError"&&error?.retryable===true&&error?.telemetry?.webSocketFallback?.retried===false);assert.equal(factoryCalls,1);assert.equal(fetchCalls,0);assert.equal(closeCalls,1);
    const second=await manager.turn("openai",request,{streamResponses:true});assert.equal(second.text,"fallback");assert.equal(factoryCalls,1);assert.equal(fetchCalls,1);
  }finally{rmSync(root,{recursive:true,force:true})}
});

test("OpenAI WebSocket streaming can outlive the provider timeout while the socket remains healthy",async()=>{
  const root=mkdtempSync(join(tmpdir(),"trebell-provider-ws-progress-"));
  try{
    let closeCalls=0,seenIdleTimeoutMs=null,seenSignal=null;
    const manager=new ProviderManager({
      requestTimeoutMs:35,
      env:{TREBELL_HOME:root},
      openAiResponsesWebSocketFactory:()=>({
        close:()=>{closeCalls++},
        request:async(_body,{signal,idleTimeoutMs})=>{
          seenIdleTimeoutMs=idleTimeoutMs;seenSignal=signal;
          await new Promise(resolve=>setTimeout(resolve,55));
          return {requestBytes:10,response:{id:"resp-long-ws",model:"gpt-5.6",status:"completed",output:[{type:"message",role:"assistant",content:[{type:"output_text",text:"done"}]}],usage:{}},telemetry:{responseBytes:20,totalLatencyMs:55,timeToFirstTokenMs:5}};
        },
      }),
      fetchFn:async()=>{throw new Error("HTTP should not run for a healthy WebSocket")},
    });
    manager.setKey("openai","oa-key");
    const started=Date.now();
    const result=await manager.turn("openai",{model:"gpt-5.6",messages:[{role:"user",content:"hello"}],tools:[],metadata:{sessionId:"native_ws_progress"}},{streamResponses:true});
    assert.equal(result.text,"done");
    assert.ok(Date.now()-started>35,"healthy WebSocket streaming should outlive the original wall-clock timeout");
    assert.equal(seenIdleTimeoutMs,35);
    assert.equal(seenSignal,undefined);
    assert.equal(closeCalls,0);
  }finally{rmSync(root,{recursive:true,force:true})}
});

test("official OpenAI one-shot turns without Native session metadata stay on HTTPS",async()=>{
  const root=mkdtempSync(join(tmpdir(),"trebell-provider-ws-no-session-"));let factoryCalls=0,fetchCalls=0;
  try{
    const manager=new ProviderManager({env:{TREBELL_HOME:root},openAiResponsesWebSocketFactory:()=>{factoryCalls++;throw new Error("not expected")},fetchFn:async(_url,init={})=>{fetchCalls++;const body=JSON.parse(init.body||"{}");return Response.json({id:"resp-http",model:body.model,status:"completed",output:[{type:"message",role:"assistant",content:[{type:"output_text",text:"http"}]}],usage:{}})}});manager.setKey("openai","oa-key");
    const result=await manager.turn("openai",{model:"gpt-5.6",messages:[{role:"user",content:"hello"}],tools:[]},{streamResponses:true});assert.equal(result.text,"http");assert.equal(factoryCalls,0);assert.equal(fetchCalls,1);
  }finally{rmSync(root,{recursive:true,force:true})}
});

test("OpenAI completion-gate transport bypasses the persistent WebSocket without disabling later socket turns",async()=>{
  const root=mkdtempSync(join(tmpdir(),"trebell-provider-gate-http-isolation-")),socketBodies=[],httpBodies=[];let factoryCalls=0,socketCalls=0;
  try{
    const manager=new ProviderManager({
      env:{TREBELL_HOME:root},
      openAiResponsesWebSocketFactory:()=>{factoryCalls++;return {
        request:async body=>{
          socketBodies.push(body);socketCalls++;
          return {requestBytes:10,response:{id:"resp-socket-"+socketCalls,model:body.model,status:"completed",output:[{type:"message",role:"assistant",content:[{type:"output_text",text:"socket-"+socketCalls}]}],usage:{input_tokens:4,output_tokens:1,total_tokens:5}},telemetry:{responseBytes:10,totalLatencyMs:1,timeToFirstTokenMs:1}};
        },
      }},
      fetchFn:async(_url,init={})=>{
        const body=JSON.parse(init.body||"{}");httpBodies.push(body);
        return Response.json({id:"resp-gate-http",model:body.model,status:"completed",output:[{type:"message",role:"assistant",content:[{type:"output_text",text:"gate-http"}]}],usage:{input_tokens:4,output_tokens:1,total_tokens:5}});
      },
    });
    manager.setKey("openai","oa-key");
    const token={},metadata={sessionId:"gate-http-isolation"},first={role:"user",content:"Implement the change"};
    const a=await manager.turn("openai",{model:"gpt-5.6",messages:[first],tools:[],metadata,[NATIVE_OPENAI_CONTINUATION_IDENTITY]:token},{streamResponses:true});
    const gate=await manager.turn("openai",{model:"gpt-5.6",messages:[first,{role:"assistant",content:a.text},{role:"developer",content:"Judge completion"}],tools:[],metadata,openAiDisableWebSocket:true,openAiContinuationResponseId:"",promptCacheComparisonResponseId:a.id,[NATIVE_OPENAI_CONTINUATION_IDENTITY]:token},{streamResponses:true});
    const c=await manager.turn("openai",{model:"gpt-5.6",messages:[{role:"user",content:"Continue implementation"}],tools:[],metadata,[NATIVE_OPENAI_CONTINUATION_IDENTITY]:token},{streamResponses:true});
    assert.equal(a.text,"socket-1");assert.equal(gate.text,"gate-http");assert.equal(c.text,"socket-2");
    assert.equal(factoryCalls,1);assert.equal(socketCalls,2);assert.equal(socketBodies.length,2);assert.equal(httpBodies.length,1);
    assert.equal(Object.prototype.hasOwnProperty.call(httpBodies[0],"previous_response_id"),false);
  }finally{rmSync(root,{recursive:true,force:true})}
});

test("changing the OpenAI key closes the old persistent Responses socket and allows a fresh connection",async()=>{
  const root=mkdtempSync(join(tmpdir(),"trebell-provider-ws-key-"));let factoryCalls=0,closeCalls=0;
  try{
    const manager=new ProviderManager({env:{TREBELL_HOME:root},fetchFn:async()=>{throw new Error("HTTP not expected")},openAiResponsesWebSocketFactory:()=>{factoryCalls++;return {close:()=>{closeCalls++},request:async body=>({requestBytes:1,response:{id:"resp-key",model:body.model,status:"completed",output:[{type:"message",role:"assistant",content:[{type:"output_text",text:"ok"}]}]},telemetry:{responseBytes:1,totalLatencyMs:1,timeToFirstTokenMs:1}})}}});
    manager.setKey("openai","key-one");await manager.turn("openai",{model:"gpt-5.6",messages:[{role:"user",content:"hello"}],tools:[],metadata:{sessionId:"native_key"}},{streamResponses:true});assert.equal(factoryCalls,1);
    manager.setKey("openai","key-two");assert.equal(closeCalls,1);
    await manager.turn("openai",{model:"gpt-5.6",messages:[{role:"user",content:"hello again"}],tools:[],metadata:{sessionId:"native_key"}},{streamResponses:true});assert.equal(factoryCalls,2);
  }finally{rmSync(root,{recursive:true,force:true})}
});

test("ProviderManager close releases the persistent OpenAI Responses socket",async()=>{
  const root=mkdtempSync(join(tmpdir(),"trebell-provider-close-"));let closeCalls=0;
  try{
    const manager=new ProviderManager({env:{TREBELL_HOME:root},fetchFn:async()=>{throw new Error("HTTP not expected")},openAiResponsesWebSocketFactory:()=>({close:()=>{closeCalls++},request:async body=>({requestBytes:1,response:{id:"resp-close",model:body.model,status:"completed",output:[{type:"message",role:"assistant",content:[{type:"output_text",text:"ok"}]}]},telemetry:{responseBytes:1,totalLatencyMs:1,timeToFirstTokenMs:1}})})});
    manager.setKey("openai","key-one");
    await manager.turn("openai",{model:"gpt-5.6",messages:[{role:"user",content:"hello"}],tools:[],metadata:{sessionId:"native_close"}},{streamResponses:true});
    manager.close();assert.equal(closeCalls,1);
    manager.close();assert.equal(closeCalls,1,"close should be idempotent once the socket is released");
  }finally{rmSync(root,{recursive:true,force:true})}
});

test("official OpenAI prompt cache key tracks the reusable instruction and tool prefix instead of the user task",async()=>{
  const root=mkdtempSync(join(tmpdir(),"trebell-provider-")),bodies=[];
  const manager=new ProviderManager({env:{TREBELL_HOME:root},fetchFn:async(_url,init={})=>{
    const body=JSON.parse(init.body||"{}");bodies.push(body);
    return Response.json({id:"resp-cache",model:body.model,status:"completed",output:[{type:"message",role:"assistant",content:[{type:"output_text",text:"ok"}]}],usage:{input_tokens:1,output_tokens:1,total_tokens:2}});
  }});
  manager.setKey("openai","oa-key");
  const tools=[{type:"namespace",name:"trebell_workspace",tools:[{type:"function",name:"read_file",description:"Read file",inputSchema:{type:"object",properties:{path:{type:"string"}},required:["path"]}}]}];
  const base=[{role:"system",content:"Stable coding instructions"},{role:"user",content:"Fix the parser"}];
  await manager.turn("openai",{model:"gpt-5.6",messages:base,tools});
  await manager.turn("openai",{model:"gpt-5.6",messages:[...base,{role:"assistant",content:"working"},{role:"user",content:"continue"}],tools});
  await manager.turn("openai",{model:"gpt-5.6",messages:[{role:"system",content:"Stable coding instructions"},{role:"user",content:"Fix the renderer"}],tools});
  await manager.turn("openai",{model:"gpt-5.6",messages:base,tools:[{...tools[0],tools:[{...tools[0].tools[0],description:"Read one file"}]}]});
  await manager.turn("openai",{model:"gpt-5.6",messages:[{role:"system",content:"Different coding instructions"},{role:"user",content:"Fix the parser"}],tools});
  await manager.turn("openai",{model:"gpt-5.6",messages:base,tools,parallelToolCalls:false});
  assert.equal(bodies[0].prompt_cache_key,bodies[1].prompt_cache_key);
  assert.equal(bodies[0].prompt_cache_key,bodies[2].prompt_cache_key);
  assert.notEqual(bodies[0].prompt_cache_key,bodies[3].prompt_cache_key);
  assert.notEqual(bodies[0].prompt_cache_key,bodies[4].prompt_cache_key);
  assert.notEqual(bodies[0].prompt_cache_key,bodies[5].prompt_cache_key);
});

test("official OpenAI Native tool-manifest cache preserves exact wire JSON and invalidates on schema changes",async()=>{
  const tools=[{type:"namespace",name:"trebell_workspace",description:"Workspace tools",tools:[
    {name:"read_file",description:"Read one file",inputSchema:{type:"object",properties:{path:{type:"string"}},required:["path"],additionalProperties:false}},
    {name:"replace_text",description:"Replace exact text",inputSchema:{type:"object",properties:{path:{type:"string"},old_text:{type:"string"},new_text:{type:"string"}},required:["path","old_text","new_text"],additionalProperties:false}},
  ]}],messages=[{role:"system",content:"stable"},{role:"user",content:"task"}];
  const run=async cacheSize=>{
    const root=mkdtempSync(join(tmpdir(),"trebell-provider-tool-cache-")),bodies=[],runTools=structuredClone(tools),fingerprint=nativeRequestMetrics(messages,runTools)[NATIVE_TOOL_SCHEMA_FINGERPRINT];
    try{
      const manager=new ProviderManager({env:{TREBELL_HOME:root},openAiToolManifestCacheSize:cacheSize,fetchFn:async(_url,init={})=>{bodies.push(String(init.body||""));const body=JSON.parse(init.body||"{}");return Response.json({id:"resp-"+bodies.length,model:body.model,status:"completed",output:[{type:"message",role:"assistant",content:[{type:"output_text",text:"ok"}]}],usage:{}})}});manager.setKey("openai","oa-key");
      const request={model:"gpt-5.6",messages,tools:runTools,[NATIVE_TOOL_SCHEMA_FINGERPRINT]:fingerprint};await manager.turn("openai",request);await manager.turn("openai",request);
      runTools[0].tools[0].description="Read one file exactly";const mutatedFingerprint=nativeRequestMetrics(messages,runTools)[NATIVE_TOOL_SCHEMA_FINGERPRINT];await manager.turn("openai",{...request,[NATIVE_TOOL_SCHEMA_FINGERPRINT]:mutatedFingerprint});
      return bodies;
    }finally{rmSync(root,{recursive:true,force:true})}
  };
  const uncached=await run(0),cached=await run(8);assert.deepEqual(cached,uncached);assert.equal(cached[0],cached[1]);
  const first=JSON.parse(cached[0]),mutated=JSON.parse(cached[2]);assert.notEqual(mutated.prompt_cache_key,first.prompt_cache_key);assert.equal(mutated.tools[0].description,"Read one file exactly");
});

test("pre-serialized OpenAI tools preserve exact wire JSON through Responses continuation",async()=>{
  const tools=[{type:"namespace",name:"trebell_workspace",tools:[{name:"read_file",description:"Read one file",inputSchema:{type:"object",properties:{path:{type:"string"}},required:["path"]}}]}],firstMessages=[{role:"user",content:"start"}],fingerprint=nativeRequestMetrics(firstMessages,tools)[NATIVE_TOOL_SCHEMA_FINGERPRINT];
  const run=async reusePreSerializedToolJson=>{
    const root=mkdtempSync(join(tmpdir(),"trebell-provider-tool-wire-continuation-")),bodies=[];let calls=0;
    try{
      const manager=new ProviderManager({env:{TREBELL_HOME:root},reusePreSerializedToolJson,fetchFn:async(_url,init={})=>{const body=String(init.body||"");bodies.push(body);calls++;return Response.json({id:calls===1?"resp-parent":"resp-child",model:"gpt-5.6",status:"completed",output:[{type:"message",role:"assistant",content:[{type:"output_text",text:calls===1?"done":"next-done"}]}],usage:{}})}});manager.setKey("openai","oa-key");
      const base={model:"gpt-5.6",tools,[NATIVE_TOOL_SCHEMA_FINGERPRINT]:fingerprint};await manager.turn("openai",{...base,messages:firstMessages});
      await manager.turn("openai",{...base,messages:[...firstMessages,{role:"assistant",content:"done"},{role:"user",content:"next"}],promptCacheComparisonResponseId:"resp-parent"});
      return bodies;
    }finally{rmSync(root,{recursive:true,force:true})}
  };
  const baseline=await run(false),candidate=await run(true);assert.deepEqual(candidate,baseline);const second=JSON.parse(candidate[1]);assert.equal(second.previous_response_id,"resp-parent");assert.equal(second.tools[0].name,"trebell_workspace__read_file");
});

test("official Anthropic Native tool-manifest cache preserves exact wire JSON and invalidates on schema changes",async()=>{
  const tools=[{type:"namespace",name:"trebell_workspace",description:"Workspace tools",tools:[
    {name:"read_file",description:"Read one file",inputSchema:{type:"object",properties:{path:{type:"string"}},required:["path"],additionalProperties:false}},
    {name:"replace_text",description:"Replace exact text",inputSchema:{type:"object",properties:{path:{type:"string"},old_text:{type:"string"},new_text:{type:"string"}},required:["path","old_text","new_text"],additionalProperties:false}},
  ]}],messages=[{role:"system",content:"stable"},{role:"user",content:"task"}];
  const run=async cacheSize=>{
    const root=mkdtempSync(join(tmpdir(),"trebell-anthropic-tool-cache-")),bodies=[],runTools=structuredClone(tools),fingerprint=nativeRequestMetrics(messages,runTools)[NATIVE_TOOL_SCHEMA_FINGERPRINT];
    try{
      const manager=new ProviderManager({env:{TREBELL_HOME:root},anthropicToolManifestCacheSize:cacheSize,fetchFn:async(_url,init={})=>{bodies.push(String(init.body||""));const body=JSON.parse(init.body||"{}");return Response.json({id:"msg-"+bodies.length,type:"message",role:"assistant",model:body.model,content:[{type:"text",text:"ok"}],stop_reason:"end_turn",usage:{}})}});manager.setKey("anthropic","an-key");
      const request={model:"claude-opus-4-8",messages,tools:runTools,[NATIVE_TOOL_SCHEMA_FINGERPRINT]:fingerprint};await manager.turn("anthropic",request,{promptCaching:true});await manager.turn("anthropic",request,{promptCaching:true});
      runTools[0].tools[0].description="Read one file exactly";const mutatedFingerprint=nativeRequestMetrics(messages,runTools)[NATIVE_TOOL_SCHEMA_FINGERPRINT];await manager.turn("anthropic",{...request,[NATIVE_TOOL_SCHEMA_FINGERPRINT]:mutatedFingerprint},{promptCaching:true});
      return bodies;
    }finally{rmSync(root,{recursive:true,force:true})}
  };
  const uncached=await run(0),cached=await run(8);assert.deepEqual(cached,uncached);assert.equal(cached[0],cached[1]);
  const first=JSON.parse(cached[0]),mutated=JSON.parse(cached[2]);assert.equal(first.tools[0].description,"Read one file");assert.deepEqual(first.cache_control,{type:"ephemeral"});assert.equal(mutated.tools[0].description,"Read one file exactly");
});

test("official OpenAI prompt-cache key memoization preserves exact wire JSON and invalidates with exact cache-key inputs",async()=>{
  const tools=[{type:"namespace",name:"trebell_workspace",tools:[{name:"read_file",description:"Read file",inputSchema:{type:"object",properties:{path:{type:"string"}},required:["path"]}}]}],baseMessages=[{role:"system",content:"Stable coding instructions"},{role:"developer",content:"Stable project instructions"},{role:"user",content:"Fix the parser"}],changedMessages=[{role:"system",content:"Different coding instructions"},{role:"developer",content:"Stable project instructions"},{role:"user",content:"Fix the parser"}];
  const requestFor=(messages,parallelToolCalls=true)=>{const metrics=nativeRequestMetrics(messages,tools);return {model:"gpt-5.6",messages,tools,parallelToolCalls,[NATIVE_TOOL_SCHEMA_FINGERPRINT]:metrics[NATIVE_TOOL_SCHEMA_FINGERPRINT]}};
  const requests=[requestFor(baseMessages),requestFor([...baseMessages,{role:"assistant",content:"working"},{role:"user",content:"continue"}]),requestFor(changedMessages),requestFor(baseMessages,false)];
  const run=async cacheSize=>{
    const root=mkdtempSync(join(tmpdir(),"trebell-provider-cache-key-")),bodies=[];
    try{
      const manager=new ProviderManager({env:{TREBELL_HOME:root},openAiPromptCacheKeyCacheSize:cacheSize,fetchFn:async(_url,init={})=>{bodies.push(String(init.body||""));const body=JSON.parse(init.body||"{}");return Response.json({id:"resp-"+bodies.length,model:body.model,status:"completed",output:[],usage:{}})}});manager.setKey("openai","oa-key");
      for(const request of requests)await manager.turn("openai",request);
      return bodies;
    }finally{rmSync(root,{recursive:true,force:true})}
  };
  const uncached=await run(0),cached=await run(16);assert.deepEqual(cached,uncached);
  const parsed=cached.map(body=>JSON.parse(body));assert.equal(parsed[0].prompt_cache_key,parsed[1].prompt_cache_key);assert.notEqual(parsed[0].prompt_cache_key,parsed[2].prompt_cache_key);assert.notEqual(parsed[0].prompt_cache_key,parsed[3].prompt_cache_key);
});

test("Native Chat tool-manifest cache preserves exact wire JSON and invalidates on schema changes",async()=>{
  const tools=[{type:"namespace",name:"trebell_workspace",description:"Workspace tools",tools:[
    {name:"read_file",description:"Read one file",inputSchema:{type:"object",properties:{path:{type:"string"}},required:["path"],additionalProperties:false}},
    {name:"replace_text",description:"Replace exact text",inputSchema:{type:"object",properties:{path:{type:"string"},old_text:{type:"string"},new_text:{type:"string"}},required:["path","old_text","new_text"],additionalProperties:false}},
  ]}],messages=[{role:"system",content:"stable"},{role:"user",content:"task"}];
  const run=async cacheSize=>{
    const root=mkdtempSync(join(tmpdir(),"trebell-provider-chat-tool-cache-")),bodies=[],runTools=structuredClone(tools),fingerprint=nativeRequestMetrics(messages,runTools)[NATIVE_TOOL_SCHEMA_FINGERPRINT];
    try{
      const manager=new ProviderManager({env:{TREBELL_HOME:root},chatToolManifestCacheSize:cacheSize,fetchFn:async(_url,init={})=>{bodies.push(String(init.body||""));const body=JSON.parse(init.body||"{}");return Response.json({id:"chat-"+bodies.length,model:body.model,choices:[{finish_reason:"stop",message:{role:"assistant",content:"ok"}}],usage:{}})}});manager.setKey("hcnsec","hc-key");
      const request={model:"glm-5.3",messages,tools:runTools,[NATIVE_TOOL_SCHEMA_FINGERPRINT]:fingerprint};await manager.turn("hcnsec",request);await manager.turn("hcnsec",request);
      runTools[0].tools[0].description="Read one file exactly";const mutatedFingerprint=nativeRequestMetrics(messages,runTools)[NATIVE_TOOL_SCHEMA_FINGERPRINT];await manager.turn("hcnsec",{...request,[NATIVE_TOOL_SCHEMA_FINGERPRINT]:mutatedFingerprint});
      return bodies;
    }finally{rmSync(root,{recursive:true,force:true})}
  };
  const uncached=await run(0),cached=await run(8);assert.deepEqual(cached,uncached);assert.equal(cached[0],cached[1]);assert.notEqual(cached[2],cached[1]);
});

test("Native Chat message conversion cache preserves exact wire JSON across append-only requests",async()=>{
  const root=mkdtempSync(join(tmpdir(),"trebell-provider-chat-message-cache-")),candidateBodies=[],baselineBodies=[];
  try{
    const response=()=>Response.json({id:"chat-1",model:"deepseek-v4.1",choices:[{message:{role:"assistant",content:"ok"},finish_reason:"stop"}],usage:{}});
    const manager=new ProviderManager({env:{TREBELL_HOME:root},fetchFn:async(_url,init={})=>{candidateBodies.push(String(init.body));return response()}});manager.setKey("vyceai","vyce-key");
    const identity={},messages=[{role:"system",content:"stable"},{role:"user",content:"hello"}],request={model:"deepseek-v4.1",messages,tools:[],[NATIVE_CHAT_MESSAGE_CACHE_IDENTITY]:identity};
    await manager.turn("vyceai",request);messages.push({role:"assistant",content:"ok"},{role:"user",content:"next"});await manager.turn("vyceai",request);
    const baselineManager=new ProviderManager({env:{TREBELL_HOME:root},reuseChatMessageConversion:false,fetchFn:async(_url,init={})=>{baselineBodies.push(String(init.body));return response()}});baselineManager.setKey("vyceai","vyce-key");
    const baselineMessages=[{role:"system",content:"stable"},{role:"user",content:"hello"}],baselineRequest={model:"deepseek-v4.1",messages:baselineMessages,tools:[]};
    await baselineManager.turn("vyceai",baselineRequest);baselineMessages.push({role:"assistant",content:"ok"},{role:"user",content:"next"});await baselineManager.turn("vyceai",baselineRequest);
    assert.deepEqual(candidateBodies,baselineBodies);
  }finally{rmSync(root,{recursive:true,force:true})}
});

test("pre-serialized Native Chat tools preserve exact wire JSON with streaming and forced tool choice",async()=>{
  const tools=[{type:"namespace",name:"trebell_workspace",tools:[{name:"read_file",description:"Read one file",inputSchema:{type:"object",properties:{path:{type:"string"}},required:["path"]}}]}],messages=[{role:"system",content:"stable"},{role:"user",content:"read it"}],fingerprint=nativeRequestMetrics(messages,tools)[NATIVE_TOOL_SCHEMA_FINGERPRINT];
  const run=async reusePreSerializedToolJson=>{
    const root=mkdtempSync(join(tmpdir(),"trebell-provider-chat-wire-json-"));let body="";
    try{
      const manager=new ProviderManager({env:{TREBELL_HOME:root},chatToolManifestCacheSize:8,reusePreSerializedToolJson,fetchFn:async(_url,init={})=>{body=String(init.body||"");return Response.json({id:"chat-wire",model:"glm-5.3",choices:[{finish_reason:"stop",message:{role:"assistant",content:"ok"}}],usage:{}})}});manager.setKey("hcnsec","hc-key");
      await manager.turn("hcnsec",{model:"glm-5.3",messages,tools,toolChoice:{namespace:"trebell_workspace",name:"read_file"},[NATIVE_TOOL_SCHEMA_FINGERPRINT]:fingerprint},{streamChat:true});return body;
    }finally{rmSync(root,{recursive:true,force:true})}
  };
  const baseline=await run(false),candidate=await run(true);assert.equal(candidate,baseline);const parsed=JSON.parse(candidate);assert.equal(parsed.tools[0].function.name,"trebell_workspace__read_file");assert.equal(parsed.tool_choice.function.name,"trebell_workspace__read_file");assert.equal(parsed.stream,true);assert.deepEqual(parsed.stream_options,{include_usage:true});
});

test("official OpenAI keeps late developer finalization out of the stable instruction prefix",async()=>{
  const root=mkdtempSync(join(tmpdir(),"trebell-provider-")),bodies=[];
  const manager=new ProviderManager({env:{TREBELL_HOME:root},fetchFn:async(_url,init={})=>{
    const body=JSON.parse(init.body||"{}");bodies.push(body);
    return Response.json({id:"resp-cache-finalize",model:body.model,status:"completed",output:[{type:"message",role:"assistant",content:[{type:"output_text",text:"ok"}]}],usage:{input_tokens:1,output_tokens:1,total_tokens:2}});
  }});
  manager.setKey("openai","oa-key");
  const base=[
    {role:"system",content:"Stable coding instructions"},
    {role:"developer",content:"Stable project instructions"},
    {role:"user",content:"Fix the parser"},
    {role:"assistant",content:"Working"},
  ];
  await manager.turn("openai",{model:"gpt-5.6",messages:base,tools:[]});
  await manager.turn("openai",{model:"gpt-5.6",messages:[...base,{role:"developer",content:"Tools are complete; answer now."}],tools:[]});
  assert.equal(bodies[0].instructions,"Stable coding instructions\n\nStable project instructions");
  assert.equal(bodies[1].instructions,bodies[0].instructions);
  assert.equal(bodies[1].prompt_cache_key,bodies[0].prompt_cache_key);
  assert.equal(bodies[1].input.at(-1).role,"developer");
  assert.equal(bodies[1].input.at(-1).content[0].text,"Tools are complete; answer now.");
});

test("official OpenAI adds tool-result cache breakpoints only for GPT-5.6 and later",async()=>{
  const root=mkdtempSync(join(tmpdir(),"trebell-provider-")),bodies=[];
  const manager=new ProviderManager({env:{TREBELL_HOME:root},fetchFn:async(_url,init={})=>{
    const body=JSON.parse(init.body||"{}");bodies.push(body);
    return Response.json({id:"resp-cache-tool",model:body.model,status:"completed",output:[{type:"message",role:"assistant",content:[{type:"output_text",text:"ok"}]}],usage:{input_tokens:1,output_tokens:1,total_tokens:2}});
  }});
  manager.setKey("openai","oa-key");
  const tools=[{type:"namespace",name:"trebell_workspace",tools:[{type:"function",name:"read_file",description:"Read file",inputSchema:{type:"object",properties:{path:{type:"string"}},required:["path"]}}]}];
  const messages=[
    {role:"system",content:"Stable coding instructions"},
    {role:"user",content:"Read src/a.mjs"},
    {role:"assistant",content:"",toolCalls:[{id:"call-1",namespace:"trebell_workspace",name:"read_file",arguments:'{"path":"src/a.mjs"}'}]},
    {role:"tool",toolCallId:"call-1",content:"export const value = 1;"},
  ];
  await manager.turn("openai",{model:"gpt-5.6",messages,tools});
  await manager.turn("openai",{model:"gpt-5.5",messages,tools});
  const modernOutput=bodies[0].input.find(item=>item.type==="function_call_output"),legacyOutput=bodies[1].input.find(item=>item.type==="function_call_output");
  assert.deepEqual(bodies[0].prompt_cache_options,{mode:"implicit"});
  assert.ok(Array.isArray(modernOutput.output));
  assert.deepEqual(modernOutput.output.at(-1).prompt_cache_breakpoint,{mode:"explicit"});
  assert.equal(modernOutput.output.at(-1).text,"export const value = 1;");
  assert.equal(Object.prototype.hasOwnProperty.call(bodies[1],"prompt_cache_options"),false);
  assert.equal(legacyOutput.output,"export const value = 1;");
});

test("official OpenAI requests same-session cache diagnostics and normalizes the result",async()=>{
  const root=mkdtempSync(join(tmpdir(),"trebell-provider-"));let seen=null;
  const manager=new ProviderManager({env:{TREBELL_HOME:root},fetchFn:async(_url,init={})=>{
    seen=JSON.parse(init.body||"{}");
    return Response.json({
      id:"resp-cache-current",model:seen.model,status:"completed",
      output:[{type:"message",role:"assistant",content:[{type:"output_text",text:"ok"}]}],
      usage:{input_tokens:2000,input_tokens_details:{cached_tokens:1024},output_tokens:1,total_tokens:2001},
      reasoning:{context:"all_turns"},
      prompt_cache_diagnostics:{type:"cache_miss",reason:"tools_changed",comparison_reusable_tokens:1536,cache_missed_tokens:512},
    });
  }});
  manager.setKey("openai","oa-key");
  const result=await manager.turn("openai",{
    model:"gpt-5.6",messages:[{role:"system",content:"Stable instructions"},{role:"user",content:"continue"}],tools:[],
    promptCacheComparisonResponseId:"resp-cache-previous",
  });
  assert.deepEqual(seen.prompt_cache_options,{mode:"implicit",comparison_response_id:"resp-cache-previous"});
  assert.equal(result.usage.cachedInputTokens,1024);
  assert.deepEqual(result.telemetry.promptCacheDiagnostics,{
    type:"cache_miss",reason:"tools_changed",comparisonReusableTokens:1536,cacheMissedTokens:512,
  });
  assert.equal(result.telemetry.reasoningContext,"all_turns");
});

test("direct OpenAI Native streaming assembles the completed Responses result and records TTFT",async()=>{
  const root=mkdtempSync(join(tmpdir(),"trebell-provider-openai-stream-"));let seen=null;
  try{
    const encoder=new TextEncoder(),event=value=>`event: ${value.type}\ndata: ${JSON.stringify(value)}\n\n`;
    const completed={id:"resp-stream",model:"gpt-6-luna",service_tier:"fast",status:"completed",output:[{type:"message",role:"assistant",content:[{type:"output_text",text:"hello world"}]}],usage:{input_tokens:8,output_tokens:2,total_tokens:10},reasoning:{context:"current_turn"},prompt_cache_diagnostics:{type:"cache_hit",comparison_reusable_tokens:2048}};
    const manager=new ProviderManager({env:{...process.env,TREBELL_HOME:root},fetchFn:async(url,init={})=>{
      seen={url,headers:init.headers,body:JSON.parse(init.body||"{}")};
      const stream=new ReadableStream({start(controller){
        controller.enqueue(encoder.encode(event({type:"response.created",response:{id:"resp-stream",status:"in_progress"}})));
        controller.enqueue(encoder.encode(event({type:"response.output_text.delta",response_id:"resp-stream",output_index:0,content_index:0,delta:"hello"})));
        controller.enqueue(encoder.encode(event({type:"response.output_text.delta",response_id:"resp-stream",output_index:0,content_index:0,delta:" world"})));
        controller.enqueue(encoder.encode(event({type:"response.completed",response:completed})));controller.close();
      }});
      return new Response(stream,{status:200,headers:{"content-type":"text/event-stream","x-request-id":"req-stream"}});
    }});
    manager.setKey("openai","oa-stream-key");
    const result=await manager.turn("openai",{model:"gpt-6-luna",reasoningEffort:"max",serviceTier:"fast",messages:[{role:"user",content:"hello"}],tools:[]},{streamResponses:true});
    assert.equal(seen.url,"https://api.openai.com/v1/responses");assert.equal(seen.body.stream,true);assert.equal(seen.body.model,"gpt-6-luna");assert.equal(seen.body.service_tier,"fast");assert.equal(seen.body.reasoning.effort,"max");assert.match(seen.headers.Accept,/text\/event-stream/);
    assert.equal(result.text,"hello world");assert.equal(result.usage.inputTokens,8);assert.equal(result.telemetry.streaming,true);assert.equal(result.telemetry.providerRequestId,"req-stream");
    assert.equal(result.serviceTier,"fast");assert.equal(result.telemetry.requestedServiceTier,"fast");assert.equal(result.telemetry.serviceTier,"fast");
    assert.equal(result.telemetry.reasoningContext,"current_turn");
    assert.deepEqual(result.telemetry.promptCacheDiagnostics,{type:"cache_hit",reason:null,comparisonReusableTokens:2048,cacheMissedTokens:null});
    assert.ok(result.telemetry.timeToFirstTokenMs>=0);assert.ok(result.telemetry.responseBytes>0);assert.ok(result.telemetry.totalLatencyMs>=result.telemetry.timeToFirstTokenMs);
  }finally{rmSync(root,{recursive:true,force:true})}
});

test("direct OpenAI streaming reuses a proven previous response with delta-only input",async()=>{
  const root=mkdtempSync(join(tmpdir(),"trebell-provider-openai-stream-continuation-")),bodies=[];let calls=0;
  try{
    const event=value=>`event: ${value.type}\ndata: ${JSON.stringify(value)}\n\n`,manager=new ProviderManager({env:{...process.env,TREBELL_HOME:root},fetchFn:async(_url,init={})=>{
      const body=JSON.parse(init.body||"{}");bodies.push(body);calls++;
      const completed=calls===1
        ?{id:"resp-stream-1",model:"gpt-5.6",status:"completed",output:[{type:"function_call",call_id:"verify",name:"trebell_terminal__run",arguments:'{"command":"node","args":["verify.mjs"]}'}],usage:{input_tokens:8,output_tokens:2,total_tokens:10}}
        :{id:"resp-stream-2",model:"gpt-5.6",status:"completed",output:[{type:"message",role:"assistant",content:[{type:"output_text",text:"failed"}]}],usage:{input_tokens:9,output_tokens:1,total_tokens:10}};
      return new Response(event({type:"response.completed",response:completed}),{status:200,headers:{"content-type":"text/event-stream"}});
    }});
    manager.setKey("openai","oa-stream-key");
    const tools=[{type:"namespace",name:"trebell_terminal",tools:[{name:"run",inputSchema:{type:"object",properties:{command:{type:"string"},args:{type:"array",items:{type:"string"}}}}}]}],user={role:"user",content:"Run verifier"};
    const first=await manager.turn("openai",{model:"gpt-5.6",messages:[user],tools},{streamResponses:true});
    const second=await manager.turn("openai",{model:"gpt-5.6",messages:[user,{role:"assistant",content:first.text,toolCalls:first.toolCalls},{role:"tool",toolCallId:"verify",content:"exit 1"}],tools,promptCacheComparisonResponseId:"resp-stream-1"},{streamResponses:true});
    assert.equal(bodies[0].stream,true);assert.equal(Object.prototype.hasOwnProperty.call(bodies[0],"previous_response_id"),false);
    assert.equal(bodies[1].stream,true);assert.equal(bodies[1].previous_response_id,"resp-stream-1");assert.equal(bodies[1].input.length,1);assert.equal(bodies[1].input[0].type,"function_call_output");
    assert.equal(second.telemetry.responseContinuation.used,true);assert.ok(second.telemetry.responseContinuation.savedRequestBytes>0);
  }finally{rmSync(root,{recursive:true,force:true})}
});

test("direct OpenAI streaming keeps completed function calls intact without inventing text TTFT",async()=>{
  const root=mkdtempSync(join(tmpdir(),"trebell-provider-openai-tool-stream-"));
  try{
    const event=value=>`event: ${value.type}\ndata: ${JSON.stringify(value)}\n\n`,completed={id:"resp-tool-stream",model:"gpt-5.6",status:"completed",output:[{type:"function_call",call_id:"call-stream",name:"trebell_repo__search_symbols",arguments:'{"query":"Session"}'}],usage:{input_tokens:9,output_tokens:3,total_tokens:12}};
    const manager=new ProviderManager({env:{...process.env,TREBELL_HOME:root},fetchFn:async()=>new Response(event({type:"response.output_item.added",response_id:"resp-tool-stream",output_index:0,item:{type:"function_call",call_id:"call-stream",name:"trebell_repo__search_symbols",arguments:""}})+event({type:"response.function_call_arguments.delta",response_id:"resp-tool-stream",output_index:0,item_id:"fc-1",delta:'{"query":"Session"}'})+event({type:"response.completed",response:completed}),{status:200,headers:{"content-type":"text/event-stream"}})});
    manager.setKey("openai","oa-stream-key");
    const result=await manager.turn("openai",{model:"gpt-5.6",messages:[{role:"user",content:"Find Session"}],tools:[{type:"namespace",name:"trebell_repo",tools:[{type:"function",name:"search_symbols",inputSchema:{type:"object",properties:{query:{type:"string"}}}}]}]},{streamResponses:true});
    assert.deepEqual(result.toolCalls,[{id:"call-stream",namespace:"trebell_repo",name:"search_symbols",arguments:'{"query":"Session"}'}]);assert.equal(result.telemetry.streaming,true);assert.equal(result.telemetry.timeToFirstTokenMs,null);
  }finally{rmSync(root,{recursive:true,force:true})}
});

test("direct OpenAI streaming failures retain partial wire telemetry for retry diagnostics",async()=>{
  const root=mkdtempSync(join(tmpdir(),"trebell-provider-openai-stream-failure-"));
  try{
    const event=value=>`event: ${value.type}\ndata: ${JSON.stringify(value)}\n\n`;
    const manager=new ProviderManager({env:{...process.env,TREBELL_HOME:root},fetchFn:async()=>new Response(event({type:"response.output_text.delta",response_id:"resp-fail",output_index:0,content_index:0,delta:"partial"})+event({type:"error",code:"server_error",message:"stream broke"}),{status:200,headers:{"content-type":"text/event-stream","x-request-id":"req-stream-fail"}})});
    manager.setKey("openai","oa-stream-key");
    await assert.rejects(()=>manager.turn("openai",{model:"gpt-5.6",messages:[{role:"user",content:"hello"}],tools:[]},{streamResponses:true}),error=>{
      assert.equal(error.code,"server_error");assert.equal(error.telemetry.streaming,true);assert.equal(error.telemetry.providerRequestId,"req-stream-fail");assert.ok(error.telemetry.responseBytes>0);assert.ok(error.telemetry.timeToFirstTokenMs>=0);return true;
    });
  }finally{rmSync(root,{recursive:true,force:true})}
});

test("Vyce Native streaming assembles Chat Completions text and preserves usage",async()=>{
  const root=mkdtempSync(join(tmpdir(),"trebell-provider-vyce-stream-"));let seen=null;
  try{
    const encoder=new TextEncoder(),event=value=>`data: ${JSON.stringify(value)}\n\n`;
    const manager=new ProviderManager({env:{...process.env,TREBELL_HOME:root,VYCEAI_API_KEY:"vyce-stream-key"},fetchFn:async(url,init={})=>{
      seen={url,body:JSON.parse(init.body||"{}")};
      const stream=new ReadableStream({start(controller){
        controller.enqueue(encoder.encode(event({id:"chat-stream",model:"deepseek-v4.1",choices:[{index:0,delta:{role:"assistant",content:"hello "},finish_reason:null}]})));
        controller.enqueue(encoder.encode(event({id:"chat-stream",model:"deepseek-v4.1",choices:[{index:0,delta:{content:"world"},finish_reason:"stop"}]})));
        controller.enqueue(encoder.encode(event({id:"chat-stream",model:"deepseek-v4.1",choices:[],usage:{prompt_tokens:7,completion_tokens:2,total_tokens:9,prompt_tokens_details:{cached_tokens:1}}})));
        controller.enqueue(encoder.encode("data: [DONE]\n\n"));controller.close();
      }});
      return new Response(stream,{status:200,headers:{"content-type":"text/event-stream","x-request-id":"vyce-stream-req"}});
    }});
    const result=await manager.turn("vyceai",{model:"deepseek-v4.1",messages:[{role:"user",content:"hello"}],tools:[]},{streamChat:true});
    assert.equal(seen.url,"https://vyceai.com/v1/chat/completions");assert.equal(seen.body.stream,true);assert.deepEqual(seen.body.stream_options,{include_usage:true});
    assert.equal(result.text,"hello world");assert.equal(result.usage.inputTokens,7);assert.equal(result.usage.cachedInputTokens,1);assert.equal(result.telemetry.streaming,true);assert.equal(result.telemetry.providerRequestId,"vyce-stream-req");assert.ok(result.telemetry.timeToFirstTokenMs>=0);
  }finally{rmSync(root,{recursive:true,force:true})}
});

test("Vyce Native streaming reassembles fragmented tool calls without inventing text TTFT",async()=>{
  const root=mkdtempSync(join(tmpdir(),"trebell-provider-vyce-tool-stream-"));
  try{
    const event=value=>`data: ${JSON.stringify(value)}\n\n`;
    const manager=new ProviderManager({env:{...process.env,TREBELL_HOME:root,VYCEAI_API_KEY:"vyce-stream-key"},fetchFn:async()=>new Response(
      event({id:"chat-tool",model:"deepseek-v4.1",choices:[{index:0,delta:{role:"assistant",tool_calls:[{index:0,id:"call-1",type:"function",function:{name:"trebell_repo__",arguments:"{\"query\":"}}]},finish_reason:null}]})+
      event({id:"chat-tool",model:"deepseek-v4.1",choices:[{index:0,delta:{tool_calls:[{index:0,function:{name:"search_symbols",arguments:"\"Session\"}"}}]},finish_reason:"tool_calls"}]})+
      event({id:"chat-tool",model:"deepseek-v4.1",choices:[],usage:{prompt_tokens:9,completion_tokens:3,total_tokens:12}})+"data: [DONE]\n\n",
      {status:200,headers:{"content-type":"text/event-stream"}}
    )});
    const result=await manager.turn("vyceai",{model:"deepseek-v4.1",messages:[{role:"user",content:"Find Session"}],tools:[{type:"namespace",name:"trebell_repo",tools:[{name:"search_symbols",inputSchema:{type:"object",properties:{query:{type:"string"}}}}]}]},{streamChat:true});
    assert.deepEqual(result.toolCalls,[{id:"call-1",namespace:"trebell_repo",name:"search_symbols",arguments:'{"query":"Session"}'}]);assert.equal(result.usage.totalTokens,12);assert.equal(result.telemetry.streaming,true);assert.equal(result.telemetry.timeToFirstTokenMs,null);
  }finally{rmSync(root,{recursive:true,force:true})}
});

test("Vyce Native streaming failures retain partial wire telemetry",async()=>{
  const root=mkdtempSync(join(tmpdir(),"trebell-provider-vyce-stream-failure-"));
  try{
    const event=value=>`data: ${JSON.stringify(value)}\n\n`;
    const manager=new ProviderManager({env:{...process.env,TREBELL_HOME:root,VYCEAI_API_KEY:"vyce-stream-key"},fetchFn:async()=>new Response(event({id:"chat-fail",choices:[{index:0,delta:{content:"partial"},finish_reason:null}]})+event({error:{code:"server_error",message:"stream broke"}}),{status:200,headers:{"content-type":"text/event-stream","x-request-id":"vyce-fail"}})});
    await assert.rejects(()=>manager.turn("vyceai",{model:"deepseek-v4.1",messages:[{role:"user",content:"hello"}],tools:[]},{streamChat:true}),error=>{
      assert.equal(error.code,"server_error");assert.equal(error.telemetry.streaming,true);assert.equal(error.telemetry.providerRequestId,"vyce-fail");assert.ok(error.telemetry.responseBytes>0);assert.ok(error.telemetry.timeToFirstTokenMs>=0);return true;
    });
  }finally{rmSync(root,{recursive:true,force:true})}
});


test("JustWorker uses the documented Anthropic-compatible messages endpoint", async () => {
  const root=mkdtempSync(join(tmpdir(),"trebell-provider-"));
  const env={...process.env,TREBELL_HOME:root};
  let seen=null;
  const manager=new ProviderManager({env,fetchFn:async(url,init)=>{
    seen={url,headers:init.headers,body:JSON.parse(init.body)};
    return new Response(JSON.stringify({
      id:"msg_jw",
      type:"message",
      role:"assistant",
      model:"claude-opus-4-8",
      content:[{type:"text",text:"justworker-ok"}],
      stop_reason:"end_turn",
      usage:{input_tokens:4,output_tokens:2},
    }),{status:200,headers:{"content-type":"application/json"}});
  }});
  manager.setKey("justworker","jw-key");
  const response=await manager.forwardChat("justworker",{
    model:"claude-opus-4-8",
    messages:[{role:"user",content:"hello"}],
    stream:false,
  });
  const payload=await response.json();
  assert.equal(seen.url,"https://api.justwoker.icu/v1/messages");
  assert.equal(seen.headers["x-api-key"],"jw-key");
  assert.equal(seen.headers["anthropic-version"],"2023-06-01");
  assert.equal(seen.body.messages[0].content[0].text,"hello");
  assert.equal(payload.choices[0].message.content,"justworker-ok");
});

test("HCNSec chat forwarding explicitly requests SSE when Codex streams", async () => {
  const root=mkdtempSync(join(tmpdir(),"trebell-provider-"));
  const env={...process.env,TREBELL_HOME:root};
  let seen=null;
  const manager=new ProviderManager({env,fetchFn:async(url,init)=>{
    seen={url,headers:init.headers,body:JSON.parse(init.body)};
    return new Response('data: [DONE]\\n\\n',{status:200,headers:{"content-type":"text/event-stream"}});
  }});
  manager.setKey("hcnsec","hc-key");
  const response=await manager.forwardChat("hcnsec",{
    model:"glm-5.3",
    messages:[{role:"user",content:"hello"}],
    stream:true,
  });
  assert.equal(response.status,200);
  assert.equal(seen.url,"https://api.hcnsec.cn/v1/chat/completions");
  assert.equal(seen.headers.Authorization,"Bearer hc-key");
  assert.match(seen.headers.Accept,/text\/event-stream/);
  assert.equal(seen.body.stream,true);
});


test("provider key normalization strips copied Bearer prefix and invisible characters", () => {
  const root=mkdtempSync(join(tmpdir(),"trebell-provider-"));
  const manager=new ProviderManager({env:{...process.env,TREBELL_HOME:root}});
  manager.setKey("agentrouter","\uFEFFBearer  ar-live-key\u200B");
  assert.equal(manager.key("agentrouter"),"ar-live-key");
  assert.equal(manager.keyFor("agentrouter").key,"ar-live-key");
});


test("AgentRouter Responses uses the required Codex fingerprint", async () => {
  const root=mkdtempSync(join(tmpdir(),"trebell-provider-"));
  const env={...process.env,TREBELL_HOME:root,AGENTROUTER_BASE_URL:"https://agentrouter.org/v1/",AGENTROUTER_WIRE_API:"responses",AGENTROUTER_CLIENT_VERSION:"0.149.1"};
  let seen=null;
  const manager=new ProviderManager({env,fetchFn:async(url,init)=>{
    seen={url,headers:init.headers,body:JSON.parse(init.body)};
    return new Response(JSON.stringify({id:"resp_1",object:"response",output:[]}),{status:200,headers:{"content-type":"application/json"}});
  }});
  manager.setKey("agentrouter","ar-key");
  const response=await manager.forwardResponses("agentrouter",{
    model:"deepseek-v4-flash",
    input:"hello",
    stream:false,
  });
  assert.equal(response.status,200);
  assert.equal(seen.url,"https://agentrouter.org/v1/responses");
  assert.equal(seen.headers.Authorization,"Bearer ar-key");
  assert.equal(seen.headers["Content-Type"],"application/json");
  assert.equal(seen.headers["User-Agent"],"codex_cli_rs/0.149.1");
  assert.equal(seen.headers.originator,"codex_cli_rs");
  assert.equal(seen.headers.version,"0.149.1");
  assert.equal(seen.body.model,"deepseek-v4-flash");
});

test("normalized AgentRouter turns use the current Chat transport and preserve namespaced tool calls",async()=>{
  const root=mkdtempSync(join(tmpdir(),"trebell-provider-"));let seen=null;
  const manager=new ProviderManager({env:{...process.env,TREBELL_HOME:root},fetchFn:async(url,init)=>{
    seen={url,headers:init.headers,body:JSON.parse(init.body)};
    return Response.json({
      id:"chat-native",model:"gpt-5.6",
      choices:[{finish_reason:"tool_calls",message:{role:"assistant",content:"",tool_calls:[{id:"call-native",type:"function",function:{name:"trebell_repo__search_symbols",arguments:'{"query":"Session"}'}}]}}],
      usage:{prompt_tokens:11,completion_tokens:2,total_tokens:13},
    });
  }});
  manager.setKey("agentrouter","ar-native-key");
  const result=await manager.turn("agentrouter",{
    model:"gpt-5.6",messages:[{role:"user",content:"Find Session"}],
    tools:[{type:"namespace",name:"trebell_repo",tools:[{type:"function",name:"search_symbols",description:"Search",inputSchema:{type:"object",properties:{query:{type:"string"}},required:["query"]}}]}],
  });
  assert.equal(seen.url,"https://co.agentrouter.org/v1/chat/completions");assert.equal(seen.headers.originator,"codex_cli_rs");assert.equal(seen.body.tools[0].function.name,"trebell_repo__search_symbols");
  assert.deepEqual(result.toolCalls,[{id:"call-native",namespace:"trebell_repo",name:"search_symbols",arguments:'{"query":"Session"}'}]);
  assert.equal(result.usage.totalTokens,13);
  assert.equal(result.telemetry.endpoint,"https://co.agentrouter.org/v1/chat/completions");assert.equal(result.telemetry.wireApi,"openai-chat-completions");
  assert.ok(result.telemetry.requestBytes>0);assert.ok(result.telemetry.responseBytes>0);assert.equal(result.telemetry.streaming,false);assert.equal(result.telemetry.timeToFirstTokenMs,null);
});

test("AgentRouter transport and client fingerprint remain explicitly overrideable",()=>{
  const root=mkdtempSync(join(tmpdir(),"trebell-provider-"));
  const manager=new ProviderManager({env:{
    ...process.env,TREBELL_HOME:root,
    AGENTROUTER_BASE_URL:"https://legacy.agentrouter.example/v1/",
    AGENTROUTER_WIRE_API:"responses",
    AGENTROUTER_CLIENT_VERSION:"0.200.7-custom",
  }});
  const status=manager.status("agentrouter");
  assert.equal(status.baseUrl,"https://legacy.agentrouter.example/v1");
  assert.equal(status.wireApi,"responses");
  assert.deepEqual(status.protocolCompatibility,["openai-responses"]);
  const definition=manager.definitions().find(item=>item.id==="agentrouter");
  assert.equal(definition.baseUrl,status.baseUrl);
  assert.equal(definition.wireApi,status.wireApi);
});

test("normalized Chat turns flatten namespaces and recover them from tool calls",async()=>{
  const root=mkdtempSync(join(tmpdir(),"trebell-provider-"));let seen=null;
  const manager=new ProviderManager({env:{...process.env,TREBELL_HOME:root},fetchFn:async(url,init)=>{
    seen={url,body:JSON.parse(init.body)};
    return Response.json({id:"chat-native",model:"glm-5.3",choices:[{finish_reason:"tool_calls",message:{role:"assistant",content:"",tool_calls:[{id:"call-chat",type:"function",function:{name:"trebell_repo__search_symbols",arguments:'{"query":"Session"}'}}]}}],usage:{prompt_tokens:9,completion_tokens:2,total_tokens:11}});
  }});
  manager.setKey("hcnsec","hc-native-key");
  const result=await manager.turn("hcnsec",{
    model:"glm-5.3",messages:[{role:"user",content:"Find Session"}],
    tools:[{type:"namespace",name:"trebell_repo",tools:[{type:"function",name:"search_symbols",description:"Search",inputSchema:{type:"object",properties:{query:{type:"string"}},required:["query"]}}]}],
  });
  assert.equal(seen.url,"https://api.hcnsec.cn/v1/chat/completions");assert.equal(seen.body.tools[0].function.name,"trebell_repo__search_symbols");
  assert.deepEqual(result.toolCalls,[{id:"call-chat",namespace:"trebell_repo",name:"search_symbols",arguments:'{"query":"Session"}'}]);assert.equal(result.finishReason,"tool_calls");
  assert.equal(result.telemetry.wireApi,"openai-chat-completions");assert.ok(result.telemetry.requestBytes>0);
});

test("normalized Anthropic-compatible turns reuse the existing tool adapter",async()=>{
  const root=mkdtempSync(join(tmpdir(),"trebell-provider-"));let seen=null;
  const manager=new ProviderManager({env:{...process.env,TREBELL_HOME:root},fetchFn:async(url,init)=>{
    seen={url,body:JSON.parse(init.body)};
    return Response.json({id:"msg-native",type:"message",role:"assistant",model:"claude-opus-4-8",content:[{type:"tool_use",id:"toolu-native",name:"trebell_repo__search_symbols",input:{query:"Session"}}],stop_reason:"tool_use",usage:{input_tokens:7,output_tokens:3}});
  }});
  manager.setKey("justworker","jw-native-key");
  const result=await manager.turn("justworker",{
    model:"claude-opus-4-8",messages:[{role:"user",content:"Find Session"}],
    tools:[{type:"namespace",name:"trebell_repo",tools:[{type:"function",name:"search_symbols",description:"Search",inputSchema:{type:"object",properties:{query:{type:"string"}},required:["query"]}}]}],
  });
  assert.equal(seen.url,"https://api.justwoker.icu/v1/messages");assert.equal(seen.body.tools[0].name,"trebell_repo__search_symbols");
  assert.equal(seen.body.cache_control,undefined,"unverified Anthropic-compatible proxies must not inherit direct-provider cache controls");
  assert.deepEqual(result.toolCalls,[{id:"toolu-native",namespace:"trebell_repo",name:"search_symbols",arguments:'{"query":"Session"}'}]);assert.equal(result.finishReason,"tool_calls");
  assert.equal(result.telemetry.wireApi,"anthropic-messages");assert.ok(result.telemetry.requestBytes>0);
});

test("direct Anthropic turns enable automatic prompt caching on the wire",async()=>{
  const root=mkdtempSync(join(tmpdir(),"trebell-provider-anthropic-cache-"));let seen=null;
  try{
    const manager=new ProviderManager({env:{...process.env,TREBELL_HOME:root},fetchFn:async(url,init)=>{
      seen={url,body:JSON.parse(init.body)};
      return Response.json({id:"msg-cache",type:"message",role:"assistant",model:"claude-opus-4-8",content:[{type:"text",text:"done"}],stop_reason:"end_turn",usage:{input_tokens:11,cache_read_input_tokens:9,cache_creation_input_tokens:4,output_tokens:2}});
    }});
    manager.setKey("anthropic","anthropic-cache-key");
    const result=await manager.turn("anthropic",{model:"claude-opus-4-8",messages:[{role:"user",content:"hello"}],tools:[]},{promptCaching:true});
    assert.equal(seen.url,"https://api.anthropic.com/v1/messages");
    assert.deepEqual(seen.body.cache_control,{type:"ephemeral"});
    assert.equal(result.usage.cachedInputTokens,9);assert.equal(result.usage.cacheWriteInputTokens,4);
  }finally{rmSync(root,{recursive:true,force:true})}
});

test("direct Anthropic one-shot turns do not write prompt caches unless the caller opts in",async()=>{
  const root=mkdtempSync(join(tmpdir(),"trebell-provider-anthropic-no-cache-"));let seen=null;
  try{
    const manager=new ProviderManager({env:{...process.env,TREBELL_HOME:root},fetchFn:async(url,init)=>{
      seen={url,body:JSON.parse(init.body)};
      return Response.json({id:"msg-no-cache",type:"message",role:"assistant",model:"claude-opus-4-8",content:[{type:"text",text:"done"}],stop_reason:"end_turn",usage:{input_tokens:4,output_tokens:1}});
    }});
    manager.setKey("anthropic","anthropic-no-cache-key");
    const result=await manager.turn("anthropic",{model:"claude-opus-4-8",messages:[{role:"user",content:"hello"}],tools:[]});
    assert.equal(result.text,"done");assert.equal(seen.body.cache_control,undefined);
  }finally{rmSync(root,{recursive:true,force:true})}
});

test("normalized provider turns expose retryability for transient HTTP failures only",async()=>{
  const root=mkdtempSync(join(tmpdir(),"trebell-provider-"));let status=429;
  const manager=new ProviderManager({env:{...process.env,TREBELL_HOME:root},fetchFn:async()=>new Response("try later",{status})});manager.setKey("hcnsec","hc-retry-key");
  await assert.rejects(()=>manager.turn("hcnsec",{model:"glm-5.3",messages:[{role:"user",content:"hello"}]}),error=>error?.status===429&&error?.retryable===true);
  status=401;
  await assert.rejects(()=>manager.turn("hcnsec",{model:"glm-5.3",messages:[{role:"user",content:"hello"}]}),error=>error?.status===401&&error?.retryable===false);
});

test("provider turns expose bounded wire telemetry without including provider secrets",async()=>{
  const root=mkdtempSync(join(tmpdir(),"trebell-provider-telemetry-"));
  const secret="hc-telemetry-secret";
  try{
    let capturedBody="";
    const manager=new ProviderManager({env:{...process.env,TREBELL_HOME:root,HCNSEC_API_KEY:secret},fetchFn:async(url,init)=>{
      capturedBody=String(init?.body||"");
      return new Response(JSON.stringify({
        id:"chatcmpl-telemetry",model:"glm-5.3",
        choices:[{message:{role:"assistant",content:"done"},finish_reason:"stop"}],
        usage:{prompt_tokens:12,completion_tokens:3,total_tokens:15},
      }),{status:200,headers:{"content-type":"application/json"}});
    }});
    const result=await manager.turn("hcnsec",{model:"glm-5.3",messages:[{role:"user",content:"hello"}],tools:[]});
    assert.equal(result.text,"done");assert.equal(result.telemetry.wireApi,"openai-chat-completions");
    assert.match(result.telemetry.endpoint,/\/chat\/completions$/);
    assert.ok(result.telemetry.requestBytes>0);assert.ok(result.telemetry.responseBytes>0);
    assert.ok(result.telemetry.totalLatencyMs>=result.telemetry.responseHeadersLatencyMs);
    assert.ok(result.telemetry.responseBodyLatencyMs>=0);
    assert.equal(result.telemetry.streaming,false);
    assert.equal(result.telemetry.providerResponseId,"chatcmpl-telemetry");
    assert.doesNotMatch(JSON.stringify(result.telemetry),new RegExp(secret));
    assert.doesNotMatch(capturedBody,new RegExp(secret));
  }finally{rmSync(root,{recursive:true,force:true})}
});

test("failed provider turns retain bounded wire timing telemetry for retry accounting",async()=>{
  const root=mkdtempSync(join(tmpdir(),"trebell-provider-failed-telemetry-"));
  try{
    const manager=new ProviderManager({env:{...process.env,TREBELL_HOME:root,HCNSEC_API_KEY:"hc-failed"},fetchFn:async()=>new Response("busy",{status:503,headers:{"x-request-id":"req-failed"}})});
    await assert.rejects(()=>manager.turn("hcnsec",{model:"glm-5.3",messages:[{role:"user",content:"hello"}]}),error=>{
      assert.equal(error.status,503);assert.equal(error.retryable,true);
      assert.equal(error.telemetry.providerRequestId,"req-failed");assert.equal(error.telemetry.streaming,false);
      assert.ok(error.telemetry.requestBytes>0);assert.ok(error.telemetry.responseBytes>0);
      assert.ok(error.telemetry.responseHeadersLatencyMs>=0);assert.ok(error.telemetry.responseBodyLatencyMs>=0);
      assert.ok(error.telemetry.totalLatencyMs>=error.telemetry.responseHeadersLatencyMs);
      return true;
    });
  }finally{rmSync(root,{recursive:true,force:true})}
});

test("provider error bodies redact stored keys and parent environment secrets",async()=>{
  const root=mkdtempSync(join(tmpdir(),"trebell-provider-")),providerSecret="ar-provider-secret-value",runtimeSecret="runtime-private-secret-value";
  const manager=new ProviderManager({
    env:{...process.env,TREBELL_HOME:root,RUNTIME_PRIVATE_SECRET:runtimeSecret},
    fetchFn:async()=>new Response(`provider=${providerSecret}; runtime=${runtimeSecret}; upstream failed`,{status:502}),
  });
  manager.setKey("agentrouter",providerSecret);
  const runs=[
    ()=>manager.models("agentrouter"),
    ()=>manager.turn("agentrouter",{model:"gpt-5.6",messages:[{role:"user",content:"hello"}]}),
    ()=>manager.directChat("agentrouter",{model:"gpt-5.6",prompt:"hello"}),
  ];
  for(const run of runs){
    await assert.rejects(run,error=>{
      const message=String(error?.message||error);assert.doesNotMatch(message,new RegExp(providerSecret));assert.doesNotMatch(message,new RegExp(runtimeSecret));assert.match(message,/\[redacted\]/);return true;
    });
  }
});

test("provider inference transports keep their request timeout when a caller signal exists", async () => {
  const root=mkdtempSync(join(tmpdir(),"trebell-provider-"));
  const seen=[];
  const manager=new ProviderManager({
    env:{...process.env,TREBELL_HOME:root,AGENTROUTER_WIRE_API:"responses"},
    fetchFn:abortingFetch(seen),
    requestTimeoutMs:20,
  });
  manager.setKey("hcnsec","hc-timeout-key");
  manager.setKey("agentrouter","ar-timeout-key");
  manager.setKey("justworker","jw-timeout-key");

  const cases=[
    () => manager.forwardChat("hcnsec",{model:"glm-5.3",messages:[{role:"user",content:"hello"}],stream:false},{signal:new AbortController().signal}),
    () => manager.forwardResponses("agentrouter",{model:"gpt-5.6",input:"hello",stream:false},{signal:new AbortController().signal}),
    () => manager.forwardChat("justworker",{model:"claude-opus-4-8",messages:[{role:"user",content:"hello"}],stream:false},{signal:new AbortController().signal}),
  ];

  for (const run of cases) {
    await assert.rejects(run,error=>error?.name==="TimeoutError");
  }
  assert.equal(seen.length,3);
  assert.deepEqual(seen.map(item=>new URL(item.url).pathname),["/v1/chat/completions","/v1/responses","/v1/messages"]);
  assert.ok(seen.every(item=>item.signal?.aborted&&item.signal.reason?.name==="TimeoutError"));
});

test("caller cancellation still wins over the provider request timeout", async () => {
  const root=mkdtempSync(join(tmpdir(),"trebell-provider-"));
  const seen=[];
  const manager=new ProviderManager({
    env:{...process.env,TREBELL_HOME:root},
    fetchFn:abortingFetch(seen),
    requestTimeoutMs:5_000,
  });
  manager.setKey("hcnsec","hc-cancel-key");
  const controller=new AbortController();
  const pending=manager.forwardChat("hcnsec",{model:"glm-5.3",messages:[{role:"user",content:"hello"}],stream:false},{signal:controller.signal});
  const reason=new DOMException("cancelled by caller","AbortError");
  controller.abort(reason);
  await assert.rejects(pending,error=>error===reason);
  assert.equal(seen.length,1);
  assert.notEqual(seen[0].signal,controller.signal);
  assert.equal(seen[0].signal.reason,reason);
});

// Reply streaming hooks (onStream). The real Responses WebSocket runs over a scripted socket, so the hooked lane code is the shipped one.
function scriptedResponsesSocket(script){
  const sockets=[];
  class Socket extends EventEmitter{
    static CONNECTING=0;static OPEN=1;static CLOSING=2;static CLOSED=3;
    constructor(){super();this.readyState=Socket.CONNECTING;this.sent=[];sockets.push(this);queueMicrotask(()=>{this.readyState=Socket.OPEN;this.emit("open")})}
    send(value){
      if(this.readyState!==Socket.OPEN)throw new Error("closed");this.sent.push(String(value));
      const lane=JSON.parse(value).stream_id,events=script.shift()||[];
      void (async()=>{for(const event of events){await new Promise(resolve=>setImmediate(resolve));if(this.readyState!==Socket.OPEN)return;this.emit("message",JSON.stringify({...event,stream_id:lane}))}})();
    }
    terminate(){if(this.readyState===Socket.CLOSED)return;this.readyState=Socket.CLOSED;this.emit("close",1006,"terminated")}
  }
  return {Socket,sockets};
}
const streamTimingKey=/Ms$|Latency|At$|^created$/;
function withoutTiming(value){
  if(Array.isArray(value))return value.map(withoutTiming);if(!value||typeof value!=="object")return value;
  return Object.fromEntries(Object.entries(value).filter(([key])=>!streamTimingKey.test(key)).map(([key,child])=>[key,withoutTiming(child)]));
}
const sseEvent=value=>`event: ${value.type}\ndata: ${JSON.stringify(value)}\n\n`,chatEvent=value=>`data: ${JSON.stringify(value)}\n\n`;
function chunkedResponse(blocks,headers={"content-type":"text/event-stream"}){
  const encoder=new TextEncoder();let index=0;
  return new Response(new ReadableStream({async pull(controller){await new Promise(resolve=>setImmediate(resolve));if(index<blocks.length)controller.enqueue(encoder.encode(blocks[index++]));else controller.close()}}),{status:200,headers});
}
const hookTools=[{type:"namespace",name:"trebell_repo",tools:[{name:"search_files",inputSchema:{type:"object",properties:{query:{type:"string"}}}}]}];
const outputMessage=(id,phase,text)=>({type:"message",id,role:"assistant",status:"completed",...(phase?{phase}:{}),content:[{type:"output_text",text}]});
const replyWithCommentary=[
  {type:"response.output_item.added",output_index:0,item:{type:"reasoning",id:"rs_1",summary:[]}},
  {type:"response.reasoning_summary_text.delta",output_index:0,delta:"thinking about it"},
  {type:"response.output_item.done",output_index:0,item:{type:"reasoning",id:"rs_1",summary:[]}},
  {type:"response.output_item.added",output_index:1,item:{type:"message",id:"msg_c",role:"assistant",status:"in_progress",phase:"commentary",content:[]}},
  {type:"response.output_text.delta",output_index:1,delta:"Checking. "},
  {type:"response.output_item.done",output_index:1,item:outputMessage("msg_c","commentary","Checking. ")},
  {type:"response.output_item.added",output_index:2,item:{type:"message",id:"msg_f",role:"assistant",status:"in_progress",phase:"final_answer",content:[]}},
  {type:"response.output_text.delta",output_index:2,delta:"Hello "},
  {type:"response.refusal.delta",output_index:2,delta:"refused words"},
  {type:"response.output_text.delta",output_index:2,delta:"world"},
  {type:"response.output_item.done",output_index:2,item:outputMessage("msg_f","final_answer","Hello world")},
  {type:"response.completed",response:{id:"resp-hook",model:"gpt-6-luna",status:"completed",usage:{input_tokens:12,output_tokens:4,total_tokens:16}}},
];
async function websocketTurn(script,{onStream=undefined,tools=[]}={}){
  const root=mkdtempSync(join(tmpdir(),"trebell-provider-stream-hook-")),{Socket,sockets}=scriptedResponsesSocket(script);
  try{
    const manager=new ProviderManager({env:{TREBELL_HOME:root},openAiResponsesWebSocketFactory:options=>new OpenAiResponsesWebSocket({...options,WebSocketClass:Socket}),fetchFn:async()=>{throw new Error("unexpected HTTPS request")}});manager.setKey("openai","oa-hook-key");
    const result=await manager.turn("openai",{model:"gpt-6-luna",messages:[{role:"user",content:"Say hello"}],tools,metadata:{sessionId:"hook-lane"}},{streamResponses:true,...(onStream===undefined?{}:{onStream})});
    manager.close();return {result,sent:sockets.flatMap(socket=>socket.sent)};
  }finally{rmSync(root,{recursive:true,force:true})}
}

test("OpenAI WebSocket reply text reaches onStream in order, commentary is held, and the frame and result match a turn without the hook",async()=>{
  const streamed=[],hooked=await websocketTurn([[...replyWithCommentary]],{onStream:event=>streamed.push(event)}),plain=await websocketTurn([[...replyWithCommentary]]);
  assert.deepEqual(streamed,[{type:"text",delta:"Checking. ",hold:true},{type:"text",delta:"Hello "},{type:"text",delta:"world"}]);
  assert.equal(streamed.map(event=>event.delta).join(""),hooked.result.text,"the joined text equals the turn's text, commentary included");
  assert.deepEqual(hooked.sent,plain.sent);assert.deepEqual(withoutTiming(hooked.result),withoutTiming(plain.result));
});

test("each OpenAI function_call event starts a tool once, and text after it is passed on marked past the tool call",async()=>{
  const call={type:"function_call",id:"fc_1",call_id:"call_1",name:"trebell_repo__search_files",arguments:'{"query":"x"}'};
  const completed={type:"response.completed",response:{id:"resp-tool",model:"gpt-6-luna",status:"completed",usage:{input_tokens:3,output_tokens:2,total_tokens:5}}};
  const variants={
    added:[{type:"response.output_item.added",output_index:1,item:{...call,arguments:""}}],
    arguments:[{type:"response.function_call_arguments.delta",output_index:1,item_id:"fc_1",delta:'{"query":"x"}'}],
    done:[{type:"response.output_item.done",output_index:1,item:call}],
    all:[{type:"response.output_item.added",output_index:1,item:{...call,arguments:""}},{type:"response.function_call_arguments.delta",output_index:1,item_id:"fc_1",delta:'{"query":"x"}'},{type:"response.output_item.done",output_index:1,item:call}],
  };
  for(const [name,toolEvents] of Object.entries(variants)){
    const streamed=[],closing=toolEvents.some(event=>event.type==="response.output_item.done")?[]:[{type:"response.output_item.done",output_index:1,item:call}];
    const script=[[
      {type:"response.output_text.delta",output_index:0,delta:"Let me search."},...toolEvents,{type:"response.output_text.delta",output_index:2,delta:"after the call"},
      {type:"response.output_item.done",output_index:0,item:outputMessage("msg_p",null,"Let me search.")},...closing,completed,
    ]];
    const {result}=await websocketTurn(script,{onStream:event=>streamed.push(event),tools:hookTools});
    assert.deepEqual(streamed,[{type:"text",delta:"Let me search."},{type:"tool_call"},{type:"text",delta:"after the call",pastToolCall:true}],name);assert.equal(result.toolCalls.length,1,name);
  }
});

test("OpenAI HTTPS stream text reaches onStream and the request and result match a turn without the hook",async()=>{
  const root=mkdtempSync(join(tmpdir(),"trebell-provider-sse-hook-"));
  try{
    const completed={id:"resp-sse-hook",model:"gpt-6-luna",status:"completed",output:[outputMessage("msg_1",null,"hello world")],usage:{input_tokens:8,output_tokens:2,total_tokens:10}};
    const run=async options=>{
      const seen=[],manager=new ProviderManager({env:{TREBELL_HOME:root,TREBELL_OPENAI_RESPONSES_WEBSOCKET:"0"},fetchFn:async(url,init={})=>{seen.push({url,headers:init.headers,body:init.body});return chunkedResponse([
        sseEvent({type:"response.created",response:{id:"resp-sse-hook",status:"in_progress"}}),
        sseEvent({type:"response.output_text.delta",output_index:0,content_index:0,delta:"hello"}),
        sseEvent({type:"response.output_text.delta",output_index:0,content_index:0,delta:" world"}),
        sseEvent({type:"response.completed",response:completed}),
      ],{"content-type":"text/event-stream","x-request-id":"req-sse-hook"})}});manager.setKey("openai","oa-sse-key");
      const result=await manager.turn("openai",{model:"gpt-6-luna",messages:[{role:"user",content:"hello"}],tools:[],metadata:{sessionId:"sse-hook"}},{streamResponses:true,...options});manager.close();return {result,seen};
    };
    const streamed=[],hooked=await run({onStream:event=>streamed.push(event)}),plain=await run({});
    assert.deepEqual(streamed,[{type:"text",delta:"hello"},{type:"text",delta:" world"}]);
    assert.deepEqual(hooked.seen,plain.seen);assert.deepEqual(withoutTiming(hooked.result),withoutTiming(plain.result));
  }finally{rmSync(root,{recursive:true,force:true})}
});

test("a WebSocket failure the HTTPS fallback replays signals restart before the fallback request is sent",async()=>{
  const root=mkdtempSync(join(tmpdir(),"trebell-provider-stream-restart-")),order=[];
  try{
    const {Socket}=scriptedResponsesSocket([[
      {type:"response.output_text.delta",output_index:0,delta:"partial "},
      {type:"error",status:400,error:{type:"invalid_request_error",message:"No tool output found for function call call_1."}},
    ]]);
    const manager=new ProviderManager({env:{TREBELL_HOME:root},openAiResponsesWebSocketFactory:options=>new OpenAiResponsesWebSocket({...options,WebSocketClass:Socket}),fetchFn:async()=>{order.push("https request");return chunkedResponse([
      sseEvent({type:"response.output_text.delta",output_index:0,delta:"final"}),
      sseEvent({type:"response.completed",response:{id:"resp-fallback",model:"gpt-6-luna",status:"completed",output:[outputMessage("msg_1",null,"final")],usage:{}}}),
    ])}});manager.setKey("openai","oa-restart-key");
    const result=await manager.turn("openai",{model:"gpt-6-luna",messages:[{role:"user",content:"hello"}],tools:[],metadata:{sessionId:"restart-lane"}},{streamResponses:true,onStream:event=>order.push(event.type+(event.delta?":"+event.delta:""))});
    assert.equal(result.text,"final");assert.equal(result.telemetry.webSocketFallback.replaySafe,true);
    assert.deepEqual(order,["text:partial ","restart","https request","text:final"]);
    manager.close();
  }finally{rmSync(root,{recursive:true,force:true})}
});

// A segment holds the call's whole text, so text past the tool call, and a restart that only such text came before, are passed on
// marked; a draft leaves them, so it sees the events the sink sent before it passed on any text past the tool call (the tool call here).
test("a restart after an attempt whose text all came past its tool call is passed on marked, and the events a draft takes are as before",async()=>{
  const root=mkdtempSync(join(tmpdir(),"trebell-provider-stream-past-restart-")),streamed=[];
  try{
    const {Socket}=scriptedResponsesSocket([[
      {type:"response.output_item.added",output_index:0,item:{type:"function_call",id:"fc_1",call_id:"call_1",name:"trebell_repo__search_files",arguments:""}},
      {type:"response.output_text.delta",output_index:1,delta:"after the call"},
      {type:"error",status:400,error:{type:"invalid_request_error",message:"No tool output found for function call call_0."}},
    ]]);
    const manager=new ProviderManager({env:{TREBELL_HOME:root},openAiResponsesWebSocketFactory:options=>new OpenAiResponsesWebSocket({...options,WebSocketClass:Socket}),fetchFn:async()=>chunkedResponse([
      sseEvent({type:"response.output_text.delta",output_index:0,delta:"final"}),
      sseEvent({type:"response.completed",response:{id:"resp-past-fallback",model:"gpt-6-luna",status:"completed",output:[outputMessage("msg_1",null,"final")],usage:{}}}),
    ])});manager.setKey("openai","oa-past-restart-key");
    const result=await manager.turn("openai",{model:"gpt-6-luna",messages:[{role:"user",content:"hello"}],tools:hookTools,metadata:{sessionId:"past-restart-lane"}},{streamResponses:true,onStream:event=>streamed.push(event)});
    assert.equal(result.text,"final");
    assert.deepEqual(streamed,[{type:"tool_call"},{type:"text",delta:"after the call",pastToolCall:true},{type:"restart",pastToolCall:true},{type:"text",delta:"final",pastToolCall:true}]);
    assert.deepEqual(streamed.filter(event=>event.pastToolCall!==true),[{type:"tool_call"}],"a draft takes the tool call alone, as before");
    manager.close();
  }finally{rmSync(root,{recursive:true,force:true})}
});

test("HCNSec chat stream text reaches onStream, a listed tool call starts a tool, tool_calls:[] does not, and later text is marked past the tool call",async()=>{
  const root=mkdtempSync(join(tmpdir(),"trebell-provider-hcnsec-stream-"));
  try{
    const bodies=[],chunks=[
      chatEvent({id:"chat-h",model:"glm-5.3",choices:[{index:0,delta:{role:"assistant",content:"Hel",tool_calls:[]},finish_reason:null}]}),
      chatEvent({id:"chat-h",model:"glm-5.3",choices:[{index:0,delta:{content:"lo",reasoning_content:"hidden thought",tool_calls:[]},finish_reason:null}]}),
      chatEvent({id:"chat-h",model:"glm-5.3",choices:[{index:0,delta:{tool_calls:[{index:0,id:"call-h",type:"function",function:{name:"trebell_repo__",arguments:'{"query":'}}]},finish_reason:null}]}),
      chatEvent({id:"chat-h",model:"glm-5.3",choices:[{index:0,delta:{content:"late",tool_calls:[{index:0,function:{name:"search_files",arguments:'"x"}'}}]},finish_reason:"tool_calls"}]}),
      chatEvent({id:"chat-h",model:"glm-5.3",choices:[],usage:{prompt_tokens:11,completion_tokens:5,total_tokens:16,prompt_tokens_details:{cached_tokens:3}}}),
      "data: [DONE]\n\n",
    ];
    const manager=new ProviderManager({env:{TREBELL_HOME:root},fetchFn:async(_url,init={})=>{const body=JSON.parse(init.body);bodies.push({body,accept:init.headers.Accept});return body.stream?chunkedResponse(chunks):Response.json({id:"chat-json",model:"glm-5.3",choices:[{finish_reason:"stop",message:{role:"assistant",content:"json"}}],usage:{}})}});manager.setKey("hcnsec","hc-key");
    const streamed=[],result=await manager.turn("hcnsec",{model:"glm-5.3",messages:[{role:"user",content:"Find x"}],tools:hookTools},{streamChat:true,onStream:event=>streamed.push(event)});
    assert.deepEqual(streamed,[{type:"text",delta:"Hel"},{type:"text",delta:"lo"},{type:"tool_call"},{type:"text",delta:"late",pastToolCall:true}]);
    assert.deepEqual(result.toolCalls,[{id:"call-h",namespace:"trebell_repo",name:"search_files",arguments:'{"query":"x"}'}]);assert.equal(result.text,"Hellolate");
    assert.equal(streamed.map(event=>event.delta||"").join(""),result.text,"the passed text joined is the call's whole text");
    assert.equal(result.usage.inputTokens,11);assert.equal(result.usage.outputTokens,5);assert.equal(result.usage.cachedInputTokens,3);
    assert.equal(bodies[0].body.stream,true);assert.deepEqual(bodies[0].body.stream_options,{include_usage:true});assert.equal(Object.keys(bodies[0].body).at(-1),"stream_options");assert.match(bodies[0].accept,/text\/event-stream/);
    await manager.turn("hcnsec",{model:"glm-5.3",messages:[{role:"user",content:"Find x"}],tools:hookTools},{onStream:event=>streamed.push(event)});
    assert.equal(bodies[1].body.stream,false);assert.equal("stream_options" in bodies[1].body,false);assert.equal(bodies[1].accept,"application/json");assert.equal(streamed.length,4,"a JSON reply passes nothing on");
  }finally{rmSync(root,{recursive:true,force:true})}
});

test("JustWorker Anthropic stream text and tool_use reach onStream and the body streams without stream_options",async()=>{
  const root=mkdtempSync(join(tmpdir(),"trebell-provider-justworker-stream-"));
  try{
    const seen=[];
    const manager=new ProviderManager({env:{TREBELL_HOME:root},fetchFn:async(url,init={})=>{seen.push({url,body:JSON.parse(init.body),accept:init.headers.Accept});return chunkedResponse([
      sseEvent({type:"message_start",message:{id:"msg_jw",model:"claude-opus-4-8",usage:{input_tokens:20,cache_read_input_tokens:4}}}),
      sseEvent({type:"content_block_start",index:0,content_block:{type:"text",text:""}}),
      sseEvent({type:"content_block_delta",index:0,delta:{type:"text_delta",text:"Looking "}}),
      sseEvent({type:"content_block_delta",index:0,delta:{type:"text_delta",text:"now."}}),
      sseEvent({type:"content_block_stop",index:0}),
      sseEvent({type:"content_block_start",index:1,content_block:{type:"tool_use",id:"toolu_1",name:"trebell_repo__search_files",input:{}}}),
      sseEvent({type:"content_block_delta",index:1,delta:{type:"input_json_delta",partial_json:'{"query":"x"}'}}),
      sseEvent({type:"content_block_stop",index:1}),
      sseEvent({type:"message_delta",delta:{stop_reason:"tool_use"},usage:{output_tokens:9}}),
      sseEvent({type:"message_stop"}),
    ])}});manager.setKey("justworker","jw-key");
    const streamed=[],result=await manager.turn("justworker",{model:"claude-opus-4-8",messages:[{role:"user",content:"Find x"}],tools:hookTools},{streamChat:true,onStream:event=>streamed.push(event)});
    assert.deepEqual(streamed,[{type:"text",delta:"Looking "},{type:"text",delta:"now."},{type:"tool_call"}]);
    assert.equal(result.text,"Looking now.");assert.deepEqual(result.toolCalls,[{id:"toolu_1",namespace:"trebell_repo",name:"search_files",arguments:'{"query":"x"}'}]);
    assert.equal(result.usage.inputTokens,24);assert.equal(result.usage.outputTokens,9);
    assert.equal(seen[0].url,"https://api.justwoker.icu/v1/messages");assert.equal(seen[0].body.stream,true);assert.equal("stream_options" in seen[0].body,false);assert.match(seen[0].accept,/text\/event-stream/);
  }finally{rmSync(root,{recursive:true,force:true})}
});

test("an onStream that throws is turned off and never fails or changes the turn",async()=>{
  let calls=0;const hooked=await websocketTurn([[...replyWithCommentary]],{onStream:()=>{calls++;throw new Error("hook failure")}}),plain=await websocketTurn([[...replyWithCommentary]]);
  assert.equal(calls,1);assert.deepEqual(withoutTiming(hooked.result),withoutTiming(plain.result));assert.deepEqual(hooked.sent,plain.sent);
  const root=mkdtempSync(join(tmpdir(),"trebell-provider-throwing-chat-hook-"));
  try{
    const manager=new ProviderManager({env:{TREBELL_HOME:root},fetchFn:async()=>chunkedResponse([chatEvent({id:"c",model:"glm-5.3",choices:[{index:0,delta:{content:"a"},finish_reason:null}]}),chatEvent({id:"c",model:"glm-5.3",choices:[{index:0,delta:{content:"b"},finish_reason:"stop"}]}),"data: [DONE]\n\n"])});manager.setKey("hcnsec","hc-key");
    let chatCalls=0;const result=await manager.turn("hcnsec",{model:"glm-5.3",messages:[{role:"user",content:"hi"}],tools:[]},{streamChat:true,onStream:()=>{chatCalls++;throw new Error("hook failure")}});
    assert.equal(result.text,"ab");assert.equal(chatCalls,1);
  }finally{rmSync(root,{recursive:true,force:true})}
});

test("an error inside a streamed chat or Anthropic reply retries as the same error does as an HTTP status, without a status",async()=>{
  const root=mkdtempSync(join(tmpdir(),"trebell-provider-stream-errors-"));
  try{
    const chatFailure=async providerError=>{
      const manager=new ProviderManager({env:{TREBELL_HOME:root},fetchFn:async()=>chunkedResponse([chatEvent({id:"c",model:"glm-5.3",choices:[{index:0,delta:{content:"part"},finish_reason:null}]}),chatEvent({error:providerError})])});manager.setKey("hcnsec","hc-key");
      try{await manager.turn("hcnsec",{model:"glm-5.3",messages:[{role:"user",content:"hi"}],tools:[]},{streamChat:true});return null}catch(error){return error}
    };
    const limited=await chatFailure({code:"rate_limit_exceeded",message:"Rate limit reached. Please try again in 2.5s."});
    assert.equal(limited.code,"rate_limit_exceeded");assert.equal(limited.retryable,true);assert.equal(limited.rateLimited,true);assert.equal(limited.retryAfterMs,2500);assert.equal(limited.status,undefined);
    const numeric=await chatFailure({code:429,message:"Too many requests"});assert.equal(numeric.retryable,true);assert.equal(numeric.rateLimited,true);
    for(const providerError of [{type:"server_error",message:"boom"},{status:503,message:"unavailable"},{code:"502",message:"bad gateway"},{type:"overloaded",message:"busy"},{code:"upstream_timeout",message:"slow"}]){
      const error=await chatFailure(providerError);assert.equal(error.retryable,true,JSON.stringify(providerError));assert.equal(error.rateLimited,undefined,JSON.stringify(providerError));assert.equal(error.status,undefined);assert.equal(error.telemetry.streaming,true);
    }
    const invalid=await chatFailure({type:"invalid_request_error",message:"bad input"});assert.equal(invalid.code,"invalid_request_error");assert.equal(invalid.retryable,undefined);
    const anthropicFailure=async type=>{
      const manager=new ProviderManager({env:{TREBELL_HOME:root},fetchFn:async()=>chunkedResponse([
        sseEvent({type:"message_start",message:{id:"msg",model:"claude-opus-4-8",usage:{input_tokens:3}}}),
        sseEvent({type:"content_block_start",index:0,content_block:{type:"text",text:""}}),
        sseEvent({type:"content_block_delta",index:0,delta:{type:"text_delta",text:"part"}}),
        sseEvent({type:"error",error:{type,message:type+" happened"}}),
      ])});manager.setKey("justworker","jw-key");
      try{await manager.turn("justworker",{model:"claude-opus-4-8",messages:[{role:"user",content:"hi"}],tools:[]},{streamChat:true});return null}catch(error){return error}
    };
    const overloaded=await anthropicFailure("overloaded_error");assert.equal(overloaded.code,"overloaded_error");assert.equal(overloaded.retryable,true);assert.equal(overloaded.rateLimited,undefined);assert.equal(overloaded.status,undefined);assert.equal(overloaded.telemetry.streaming,true);
    const rateLimited=await anthropicFailure("rate_limit_error");assert.equal(rateLimited.retryable,true);assert.equal(rateLimited.rateLimited,true);
  }finally{rmSync(root,{recursive:true,force:true})}
});

function compactedChainManager({root,env={},fetchFn,webSocket}){
  const manager=new ProviderManager({env:{TREBELL_HOME:root,...env},fetchFn,openAiResponsesWebSocketFactory:webSocket});manager.setKey("openai","oa-key");return manager;
}
const COMPACTION_ITEM={type:"compaction",id:"cmp_1",encrypted_content:"gAAAA-compacted-state"};
const compactedResponse=(body,id="resp-compacted")=>({requestBytes:50,response:{id,model:body.model,status:"completed",output:[COMPACTION_ITEM,{type:"function_call",id:"fc-1",call_id:"call-1",name:"trebell_terminal__run",arguments:'{"command":"ls"}'}],usage:{input_tokens:250000,output_tokens:5,total_tokens:250005}},telemetry:{responseBytes:40,totalLatencyMs:1,timeToFirstTokenMs:1}});
const httpReply=(body,text="continued")=>Response.json({id:"resp-http",model:body.model,status:"completed",output:[{type:"message",role:"assistant",content:[{type:"output_text",text}]}],usage:{input_tokens:12,output_tokens:1,total_tokens:13}});
function compactedChainRequests({sessionId,token}){
  const user={role:"user",content:"Recover the key from the capture"},meta={sessionId},contextManagement=[{type:"compaction",compactThreshold:245_000}];
  const firstRequest={model:"gpt-6-luna",messages:[user],tools:[],metadata:meta,contextManagement,[NATIVE_OPENAI_CONTINUATION_IDENTITY]:token};
  const next=response=>({model:"gpt-6-luna",messages:[user,{role:"assistant",content:"",toolCalls:response.toolCalls},{role:"tool",toolCallId:"call-1",content:"exit 0"}],tools:[],metadata:meta,contextManagement,promptCacheComparisonResponseId:response.id,[NATIVE_OPENAI_CONTINUATION_IDENTITY]:token});
  return {firstRequest,next};
}
function assertCompactedInput(body){
  assert.equal(Object.hasOwn(body,"previous_response_id"),false);
  assert.deepEqual(body.input[0],{type:"compaction",encrypted_content:"gAAAA-compacted-state"});
  assert.deepEqual(body.input.slice(1).map(item=>item.type),["function_call","function_call_output"]);
  assert.equal(JSON.stringify(body.input).includes("Recover the key"),false,"the compacted-away transcript is not resent");
  assert.deepEqual(body.context_management,[{type:"compaction",compact_threshold:245_000}]);
}
function socketClosedAfterSend(options){
  options.onReset?.({reason:"transport_failure"});
  const error=new Error("OpenAI Responses WebSocket closed (1000: ).");error.transportFailure=true;error.webSocketFailureKind="transport";error.replaySafe=false;error.retryable=false;error.webSocketTelemetry={requestBytes:60,responseBytes:0,timeToFirstTokenMs:null};
  return error;
}
const httpError=(status,message)=>new Response(JSON.stringify({error:{message}}),{status,headers:{"content-type":"application/json"}});

test("an HTTPS fallback after a WebSocket failure resends the server-compacted context, not the whole transcript",async()=>{
  const root=mkdtempSync(join(tmpdir(),"trebell-provider-compacted-resend-")),httpBodies=[];let wsCalls=0;
  try{
    const manager=compactedChainManager({root,
      webSocket:options=>({close:()=>{},request:async body=>{wsCalls++;if(wsCalls===1)return compactedResponse(body);throw socketClosedAfterSend(options)}}),
      fetchFn:async(_url,init={})=>{const body=JSON.parse(init.body||"{}");httpBodies.push(body);return httpBodies.length===1?httpError(404,"Previous response with id 'resp-compacted' not found."):httpReply(body)},
    });
    const {firstRequest,next}=compactedChainRequests({sessionId:"native_compacted_resend",token:{}});
    const first=await manager.turn("openai",firstRequest,{streamResponses:true});assert.deepEqual(first.serverCompaction,{items:1});
    const request=next(first);
    await assert.rejects(manager.turn("openai",request,{streamResponses:true}),error=>error?.retryable===true,"the socket closed after the send");
    const second=await manager.turn("openai",request,{streamResponses:true});
    assert.equal(second.text,"continued");assert.equal(httpBodies.length,2);assert.equal(httpBodies[0].previous_response_id,"resp-compacted");
    assertCompactedInput(httpBodies[1]);
    assert.deepEqual(second.telemetry.responseContinuation.compactedResend,{compactionResponseId:"resp-compacted",omittedInputCount:1,inputCount:3,rejected:false});
    assert.equal(second.telemetry.responseContinuation.fallback,true);assert.equal(second.telemetry.responseContinuation.fallbackReason,"previous_response_unavailable");
  }finally{rmSync(root,{recursive:true,force:true})}
});

test("a compacted resend the API rejects is sent once more as the whole transcript",async()=>{
  const root=mkdtempSync(join(tmpdir(),"trebell-provider-compacted-reject-")),httpBodies=[];let wsCalls=0;
  try{
    const manager=compactedChainManager({root,
      webSocket:options=>({close:()=>{},request:async body=>{wsCalls++;if(wsCalls===1)return compactedResponse(body);throw socketClosedAfterSend(options)}}),
      fetchFn:async(_url,init={})=>{const body=JSON.parse(init.body||"{}");httpBodies.push(body);
        if(httpBodies.length===1)return httpError(404,"Previous response not found.");
        if(httpBodies.length===2)return httpError(400,"Invalid input item.");
        return httpReply(body,"whole");},
    });
    const {firstRequest,next}=compactedChainRequests({sessionId:"native_compacted_reject",token:{}});
    const first=await manager.turn("openai",firstRequest,{streamResponses:true}),request=next(first);
    await assert.rejects(manager.turn("openai",request,{streamResponses:true}));
    const second=await manager.turn("openai",request,{streamResponses:true});
    assert.equal(second.text,"whole");assert.equal(httpBodies.length,3);assertCompactedInput(httpBodies[1]);
    assert.equal(Object.hasOwn(httpBodies[2],"previous_response_id"),false);assert.equal(httpBodies[2].input.length,3);assert.equal(httpBodies[2].input[0].role,"user");
    assert.equal(second.telemetry.responseContinuation.compactedResend.rejected,true);
  }finally{rmSync(root,{recursive:true,force:true})}
});

test("a replaced WebSocket connection resends the server-compacted context on the new socket",async()=>{
  const root=mkdtempSync(join(tmpdir(),"trebell-provider-compacted-replaced-")),requests=[];let factoryCalls=0,resetFirst=null;
  try{
    const manager=compactedChainManager({root,
      fetchFn:async()=>{throw new Error("HTTP should not be needed")},
      webSocket:options=>{
        factoryCalls++;const instance=factoryCalls;let open=true,generation=1;
        if(instance===1)resetFirst=()=>options.onReset?.({reason:"transport_failure"});
        return {connectionState:()=>({open,generation}),close:()=>{open=false;generation++},request:async body=>{
          requests.push({instance,body:structuredClone(body)});
          return instance===1?compactedResponse(body):{requestBytes:30,response:{id:"resp-new-socket",model:body.model,status:"completed",output:[{type:"message",role:"assistant",content:[{type:"output_text",text:"second"}]}]},telemetry:{responseBytes:20,totalLatencyMs:1,timeToFirstTokenMs:1}};
        }};
      },
    });
    manager.openAiResponsesWebSocketRetryMs=0;
    const {firstRequest,next}=compactedChainRequests({sessionId:"native_compacted_replaced",token:{}});
    const first=await manager.turn("openai",firstRequest,{streamResponses:true});resetFirst();
    const second=await manager.turn("openai",next(first),{streamResponses:true});
    assert.equal(second.text,"second");assert.equal(requests.length,2);assert.equal(requests[1].instance,2);assertCompactedInput(requests[1].body);
    assert.equal(second.telemetry.responseContinuation.fallbackReason,"websocket_connection_replaced");assert.equal(second.telemetry.responseContinuation.compactedResend.omittedInputCount,1);
  }finally{rmSync(root,{recursive:true,force:true})}
});

test("a WebSocket continuation rejection resends the server-compacted context over HTTPS",async()=>{
  const root=mkdtempSync(join(tmpdir(),"trebell-provider-compacted-ws-reject-")),httpBodies=[];let wsCalls=0;
  try{
    const manager=compactedChainManager({root,
      webSocket:()=>({request:async body=>{
        wsCalls++;if(wsCalls===1)return compactedResponse(body);
        const error=new Error("Previous response is unavailable.");error.webSocketFailureKind="api_error";error.replaySafe=false;error.retryable=false;error.webSocketEvent={type:"error",status:404,error:{type:"invalid_request_error",message:error.message}};error.webSocketTelemetry={requestBytes:75,responseBytes:40,timeToFirstTokenMs:null};throw error;
      }}),
      fetchFn:async(_url,init={})=>{const body=JSON.parse(init.body||"{}");httpBodies.push(body);return httpReply(body)},
    });
    const {firstRequest,next}=compactedChainRequests({sessionId:"native_compacted_ws_reject",token:{}});
    const first=await manager.turn("openai",firstRequest,{streamResponses:true});
    const second=await manager.turn("openai",next(first),{streamResponses:true});
    assert.equal(second.text,"continued");assert.equal(wsCalls,2);assert.equal(httpBodies.length,1);assertCompactedInput(httpBodies[0]);
    assert.equal(second.telemetry.responseContinuation.compactedResend.rejected,false);
  }finally{rmSync(root,{recursive:true,force:true})}
});

test("a completion judge without a usable WebSocket is sent the server-compacted coding context",async()=>{
  const root=mkdtempSync(join(tmpdir(),"trebell-provider-compacted-judge-")),httpBodies=[];
  try{
    const manager=compactedChainManager({root,
      webSocket:()=>({request:async body=>({requestBytes:10,response:{id:"resp-source",model:body.model,status:"completed",output:[COMPACTION_ITEM,{type:"message",role:"assistant",content:[{type:"output_text",text:"Implemented"}]}],usage:{}},telemetry:{responseBytes:10,totalLatencyMs:1}})}),
      fetchFn:async(_url,init)=>{const body=JSON.parse(init.body);httpBodies.push(body);return httpReply(body,"verified")},
    });
    const identity={},user={role:"user",content:"Implement and then audit"},meta={sessionId:"native-compacted-judge"};
    const initial=await manager.turn("openai",{model:"gpt-6-luna",messages:[user],tools:[],metadata:meta,[NATIVE_OPENAI_CONTINUATION_IDENTITY]:identity},{streamResponses:true});
    manager.openAiResponsesWebSocketDisabledUntil=Number.MAX_SAFE_INTEGER;
    const verdict=await manager.turn("openai",{model:"gpt-6-luna",messages:[user,{role:"assistant",content:initial.text},{role:"developer",content:"Judge completion"}],tools:[],metadata:{...meta,sessionId:"gate-native-compacted-judge",completionGate:true},openAiContinuationResponseId:initial.id,promptCacheComparisonResponseId:initial.id,[NATIVE_OPENAI_CONTINUATION_IDENTITY]:identity},{streamResponses:true});
    assert.equal(verdict.text,"verified");assert.equal(httpBodies.length,1);assert.equal(Object.hasOwn(httpBodies[0],"previous_response_id"),false);
    assert.deepEqual(httpBodies[0].input.map(item=>item.type==="message"?item.role:item.type),["compaction","assistant","developer"]);
    assert.equal(verdict.telemetry.responseContinuation.fallbackReason,"control_gate_websocket_unavailable");assert.equal(verdict.telemetry.responseContinuation.compactedResend.omittedInputCount,1);
  }finally{rmSync(root,{recursive:true,force:true})}
});

test("a compacted chain whose parent is too old to continue on a healthy socket is sent whole, as before",async()=>{
  const root=mkdtempSync(join(tmpdir(),"trebell-provider-compacted-expired-")),socketBodies=[];
  try{
    const manager=compactedChainManager({root,
      fetchFn:async()=>{throw new Error("HTTP should not be needed")},
      webSocket:()=>({request:async body=>{socketBodies.push(structuredClone(body));
        return socketBodies.length===1?compactedResponse(body):{requestBytes:30,response:{id:"resp-after-wait",model:body.model,status:"completed",output:[{type:"message",role:"assistant",content:[{type:"output_text",text:"after the long build"}]}]},telemetry:{responseBytes:20,totalLatencyMs:1,timeToFirstTokenMs:1}};
      }}),
    });
    const {firstRequest,next}=compactedChainRequests({sessionId:"native_compacted_expired",token:{}});
    const first=await manager.turn("openai",firstRequest,{streamResponses:true});
    const started=Date.now();manager.openAiResponseContinuations.now=()=>started+300_000;
    const second=await manager.turn("openai",next(first),{streamResponses:true});
    assert.equal(second.text,"after the long build");assert.equal(socketBodies.length,2);
    assert.equal(Object.hasOwn(socketBodies[1],"previous_response_id"),false);assert.equal(socketBodies[1].input[0].role,"user","an expired parent is not a WebSocket fallback, so the whole transcript is sent");
    assert.equal(second.telemetry.responseContinuation.parentExpired,true);assert.equal(Object.hasOwn(second.telemetry.responseContinuation,"compactedResend"),false);
  }finally{rmSync(root,{recursive:true,force:true})}
});

test("a session without the WebSocket lane sends the whole transcript when its continuation is refused or its judge falls back",async()=>{
  const root=mkdtempSync(join(tmpdir(),"trebell-provider-compacted-https-")),httpBodies=[];
  try{
    const manager=compactedChainManager({root,env:{TREBELL_OPENAI_RESPONSES_WEBSOCKET:"0"},webSocket:()=>{throw new Error("the WebSocket lane is off")},
      fetchFn:async(_url,init={})=>{const body=JSON.parse(init.body||"{}");httpBodies.push(body);
        if(httpBodies.length===1)return Response.json({id:"resp-compacted",model:body.model,status:"completed",output:[COMPACTION_ITEM,{type:"function_call",id:"fc-1",call_id:"call-1",name:"trebell_terminal__run",arguments:'{"command":"ls"}'}],usage:{input_tokens:250000,output_tokens:5,total_tokens:250005}});
        if(httpBodies.length===2)return httpError(404,"Previous response with id 'resp-compacted' not found.");
        return httpReply(body,"whole");},
    });
    const {firstRequest,next}=compactedChainRequests({sessionId:"native_compacted_https",token:{}});
    const first=await manager.turn("openai",firstRequest,{streamResponses:true});assert.deepEqual(first.serverCompaction,{items:1});
    const second=await manager.turn("openai",next(first),{streamResponses:true});
    assert.equal(second.text,"whole");assert.equal(httpBodies.length,3);assert.equal(httpBodies[1].previous_response_id,"resp-compacted");
    assert.equal(Object.hasOwn(httpBodies[2],"previous_response_id"),false);assert.equal(httpBodies[2].input[0].role,"user","a refusal on plain HTTPS is not a WebSocket fallback");
    assert.equal(Object.hasOwn(second.telemetry.responseContinuation,"compactedResend"),false);
    const gate=await manager.turn("openai",{...next(first),metadata:{sessionId:"gate-native-compacted-https",completionGate:true},openAiContinuationResponseId:first.id},{streamResponses:true});
    assert.equal(gate.text,"whole");assert.equal(httpBodies[3].input[0].role,"user");assert.equal(Object.hasOwn(gate.telemetry.responseContinuation,"compactedResend"),false);
  }finally{rmSync(root,{recursive:true,force:true})}
});

test("a compacted resend the socket refuses is sent once more over HTTPS as the whole transcript",async()=>{
  const root=mkdtempSync(join(tmpdir(),"trebell-provider-compacted-socket-refused-")),socketBodies=[],httpBodies=[];let factoryCalls=0,resetFirst=null;
  try{
    const manager=compactedChainManager({root,
      webSocket:options=>{
        factoryCalls++;const instance=factoryCalls;let open=true,generation=1;
        if(instance===1)resetFirst=()=>options.onReset?.({reason:"transport_failure"});
        return {connectionState:()=>({open,generation}),close:()=>{open=false;generation++},request:async body=>{
          socketBodies.push(structuredClone(body));if(instance===1)return compactedResponse(body);
          const error=new Error("Invalid value for 'input[0]'.");error.webSocketFailureKind="api_error";error.replaySafe=false;error.retryable=false;error.webSocketEvent={type:"error",status:400,error:{type:"invalid_request_error",message:error.message}};error.webSocketTelemetry={requestBytes:75,responseBytes:40,timeToFirstTokenMs:null};throw error;
        }};
      },
      fetchFn:async(_url,init={})=>{const body=JSON.parse(init.body||"{}");httpBodies.push(body);return httpReply(body,"whole")},
    });
    manager.openAiResponsesWebSocketRetryMs=0;
    const {firstRequest,next}=compactedChainRequests({sessionId:"native_compacted_socket_refused",token:{}});
    const first=await manager.turn("openai",firstRequest,{streamResponses:true});resetFirst();
    const second=await manager.turn("openai",next(first),{streamResponses:true});
    assert.equal(second.text,"whole");assert.equal(socketBodies.length,2);assertCompactedInput(socketBodies[1]);
    assert.equal(httpBodies.length,1);assert.equal(Object.hasOwn(httpBodies[0],"previous_response_id"),false);assert.equal(httpBodies[0].input.length,3);assert.equal(httpBodies[0].input[0].role,"user");
    assert.equal(second.telemetry.responseContinuation.compactedResend.rejected,true);assert.equal(second.telemetry.responseContinuation.fallbackReason,"compacted_resend_rejected");
  }finally{rmSync(root,{recursive:true,force:true})}
});

// A turn's reasoning, kept on the reply the agent loop puts on the transcript, goes back into a request rebuilt in full. The
// real Responses WebSocket runs over a scripted socket that can close as the API's did on readout SWE-ML 6's rubocop-13627
// (1006, mid-response, after a continuation went out with store:false).
const REASONING=Symbol.for("trebell.native.responses-reasoning");
function closingResponsesSocket(script){
  const sockets=[];
  class Socket extends EventEmitter{
    static CONNECTING=0;static OPEN=1;static CLOSING=2;static CLOSED=3;
    constructor(){super();this.readyState=Socket.CONNECTING;this.sent=[];sockets.push(this);queueMicrotask(()=>{this.readyState=Socket.OPEN;this.emit("open")})}
    send(value){
      if(this.readyState!==Socket.OPEN)throw new Error("closed");this.sent.push(String(value));
      const lane=JSON.parse(value).stream_id,{events=[],close=null}=script.shift()||{};
      void (async()=>{
        for(const event of events){await new Promise(resolve=>setImmediate(resolve));if(this.readyState!==Socket.OPEN)return;this.emit("message",JSON.stringify({...event,stream_id:lane}))}
        if(close){await new Promise(resolve=>setImmediate(resolve));this.readyState=Socket.CLOSED;this.emit("close",close,"")}
      })();
    }
    terminate(){if(this.readyState===Socket.CLOSED)return;this.readyState=Socket.CLOSED;this.emit("close",1006,"terminated")}
  }
  return {Socket,sockets};
}
const reasoningDone=(index,id,encrypted,summary=[])=>({type:"response.output_item.done",output_index:index,item:{type:"reasoning",id,summary,...(encrypted?{encrypted_content:encrypted}:{})}});
const commentaryDone=(index,id,text)=>({type:"response.output_item.done",output_index:index,item:outputMessage(id,"commentary",text)});
const searchCallDone=(index,id,callId,query)=>({type:"response.output_item.done",output_index:index,item:{type:"function_call",id,status:"completed",call_id:callId,name:"trebell_repo__search_files",arguments:JSON.stringify({query})}});
const completedTurn=id=>({type:"response.completed",response:{id,model:"gpt-6-luna",status:"completed",usage:{input_tokens:120,output_tokens:30,total_tokens:150,output_tokens_details:{reasoning_tokens:20}}}});
// The reply the agent loop puts on the transcript for a turn, with the reasoning the turn returned.
const keptReply=turn=>({role:"assistant",content:turn.text,toolCalls:turn.toolCalls,...(turn.reasoningItems?{[REASONING]:turn.reasoningItems}:{})});
// Requests as NativeAgentSession sends them: each continues from the previous response.
function reasoningChain({sessionId,token}){
  const request=(messages,parent=null)=>({model:"gpt-6-luna",messages,tools:hookTools,metadata:{sessionId},...(parent?{openAiContinuationResponseId:parent,promptCacheComparisonResponseId:parent}:{}),[NATIVE_OPENAI_CONTINUATION_IDENTITY]:token});
  return {
    first:request([{role:"system",content:"You are Trebell Native."},{role:"user",content:"Find where Session is defined"}]),
    next:(previous,turn,output)=>request([...previous.messages,keptReply(turn),{role:"tool",toolCallId:turn.toolCalls[0].id,content:output}],turn.id),
  };
}
const responsesManager=({root,Socket,fetchFn})=>{const manager=new ProviderManager({env:{TREBELL_HOME:root},openAiResponsesWebSocketFactory:options=>new OpenAiResponsesWebSocket({...options,WebSocketClass:Socket}),fetchFn});manager.setKey("openai","oa-reasoning-key");return manager};

test("a request rebuilt in full after its WebSocket closed (1006) and HTTPS refused its parent carries the turn's earlier reasoning, in order, with its encrypted_content",async()=>{
  const root=mkdtempSync(join(tmpdir(),"trebell-provider-reasoning-replay-")),httpBodies=[];
  const {Socket,sockets}=closingResponsesSocket([
    {events:[reasoningDone(0,"rs_1","enc-rs-1"),commentaryDone(1,"msg_1","Searching first."),searchCallDone(2,"fc_1","call_1","Session"),completedTurn("resp_1")]},
    {events:[reasoningDone(0,"rs_2a","enc-rs-2a"),reasoningDone(1,"rs_2b","enc-rs-2b",[{type:"summary_text",text:"Narrowing the search."}]),searchCallDone(2,"fc_2","call_2","class Session"),completedTurn("resp_2")]},
    {events:[reasoningDone(0,"rs_3","enc-rs-3")],close:1006},
  ]);
  try{
    const manager=responsesManager({root,Socket,fetchFn:async(_url,init={})=>{
      const body=JSON.parse(init.body||"{}");httpBodies.push(body);
      if(httpBodies.length===1)return httpError(400,"Previous response with id 'resp_2' not found.");
      return Response.json({id:"resp_3",model:body.model,status:"completed",output:[outputMessage("msg_3","final_answer","Session is defined in src/session.js.")],usage:{input_tokens:200,output_tokens:10,total_tokens:210}});
    }});
    const chain=reasoningChain({sessionId:"native-reasoning-replay",token:{}});
    const first=await manager.turn("openai",chain.first,{streamResponses:true});
    const secondRequest=chain.next(chain.first,first,"src/a.js"),second=await manager.turn("openai",secondRequest,{streamResponses:true});
    const thirdRequest=chain.next(secondRequest,second,"src/session.js");
    await assert.rejects(manager.turn("openai",thirdRequest,{streamResponses:true}),error=>error?.retryable===true&&/1006/.test(error.message),"the socket closed after the request went out");
    // The agent loop's next attempt: the socket is cooling down, so the turn goes over HTTPS.
    const third=await manager.turn("openai",thirdRequest,{streamResponses:true});
    assert.equal(third.text,"Session is defined in src/session.js.");assert.equal(httpBodies.length,2);
    assert.equal(httpBodies[0].previous_response_id,"resp_2");assert.deepEqual(httpBodies[0].input.map(item=>item.type),["function_call_output"],"the continuation sends only what followed its parent");
    const rebuilt=httpBodies[1];assert.equal(Object.hasOwn(rebuilt,"previous_response_id"),false);
    assert.deepEqual(rebuilt.input.map(item=>item.type==="reasoning"?item:item.type),[
      "message",{type:"reasoning",summary:[],encrypted_content:"enc-rs-1"},"message","function_call","function_call_output",
      {type:"reasoning",summary:[],encrypted_content:"enc-rs-2a"},{type:"reasoning",summary:[{type:"summary_text",text:"Narrowing the search."}],encrypted_content:"enc-rs-2b"},"function_call","function_call_output",
    ],"each reasoning item goes back right before the reply text or function call it came before");
    assert.equal(JSON.stringify(rebuilt).includes("enc-rs-3"),false,"the closed attempt's reasoning never came back as a response");
    for(const body of [...sockets.flatMap(socket=>socket.sent).map(frame=>JSON.parse(frame)),...httpBodies])assert.deepEqual(body.include,["reasoning.encrypted_content"]);
    const continuation=third.telemetry.responseContinuation;
    assert.equal(continuation.fallback,true);assert.equal(continuation.fallbackReason,"previous_response_unavailable");assert.equal(continuation.replayedReasoningItems,3);
    manager.close();
  }finally{rmSync(root,{recursive:true,force:true})}
});

test("a normal WebSocket continuation is unchanged apart from include: the reasoning its parent kept stays with the server",async()=>{
  const run=async encrypted=>{
    const root=mkdtempSync(join(tmpdir(),"trebell-provider-reasoning-continuation-"));
    const {Socket,sockets}=closingResponsesSocket([
      {events:[reasoningDone(0,"rs_1",encrypted&&"enc-rs-1"),commentaryDone(1,"msg_1","Searching first."),searchCallDone(2,"fc_1","call_1","Session"),completedTurn("resp_1")]},
      {events:[reasoningDone(0,"rs_2",encrypted&&"enc-rs-2"),commentaryDone(1,"msg_2","Session is in src/session.js."),completedTurn("resp_2")]},
    ]);
    try{
      const manager=responsesManager({root,Socket,fetchFn:async()=>{throw new Error("a healthy WebSocket continuation never goes over HTTPS")}});
      const chain=reasoningChain({sessionId:"native-reasoning-continuation",token:{}});
      const first=await manager.turn("openai",chain.first,{streamResponses:true}),secondRequest=chain.next(chain.first,first,"src/session.js"),second=await manager.turn("openai",secondRequest,{streamResponses:true});
      manager.close();
      return {second,secondRequest,frames:sockets.flatMap(socket=>socket.sent).map(frame=>JSON.parse(frame))};
    }finally{rmSync(root,{recursive:true,force:true})}
  };
  const kept=await run(true),none=await run(false),[full,continuation]=kept.frames;
  assert.equal(kept.frames.length,2);
  assert.equal(continuation.previous_response_id,"resp_1");assert.equal(continuation.store,false);assert.deepEqual(continuation.reasoning,{context:"current_turn"});
  assert.deepEqual(continuation.input.map(item=>item.type),["function_call_output"],"no reasoning goes into a continuation");
  assert.deepEqual(Object.keys(continuation).filter(key=>key!=="include"),["model","input","tools","parallel_tool_calls","instructions","tool_choice","reasoning","text","prompt_cache_options","prompt_cache_key","previous_response_id","type","stream_id","store"],"every other field is the one sent before");
  assert.deepEqual(full.include,["reasoning.encrypted_content"]);assert.deepEqual(continuation.include,["reasoning.encrypted_content"]);
  assert.deepEqual(kept.frames,none.frames,"keeping the parent's reasoning changes nothing a continuation sends");
  assert.equal(kept.secondRequest.messages[2][REASONING]?.length,1,"the first turn's reasoning was kept on its reply");
  assert.equal(kept.second.telemetry.responseContinuation.used,true);assert.equal(Object.hasOwn(kept.second.telemetry.responseContinuation,"replayedReasoningItems"),false);
});

test("a compacted resend carries the reasoning that came after the compaction and none from before it",async()=>{
  const root=mkdtempSync(join(tmpdir(),"trebell-provider-reasoning-compacted-")),httpBodies=[];let wsCalls=0;
  const reasoningItem=(id,encrypted)=>({type:"reasoning",id,summary:[],encrypted_content:encrypted}),runCall=(id,callId)=>({type:"function_call",id,call_id:callId,name:"trebell_terminal__run",arguments:'{"command":"ls"}'});
  const socketReply=(body,id,output,inputTokens)=>({requestBytes:50,response:{id,model:body.model,status:"completed",output,usage:{input_tokens:inputTokens,output_tokens:5,total_tokens:inputTokens+5}},telemetry:{responseBytes:40,totalLatencyMs:1,timeToFirstTokenMs:1}});
  try{
    const manager=compactedChainManager({root,
      webSocket:options=>({close:()=>{},request:async body=>{
        wsCalls++;
        if(wsCalls===1)return socketReply(body,"resp-1",[reasoningItem("rs_1","enc-before-compaction"),runCall("fc-0","call-0")],200000);
        if(wsCalls===2)return socketReply(body,"resp-compacted",[COMPACTION_ITEM,reasoningItem("rs_2","enc-after-compaction"),runCall("fc-1","call-1")],250000);
        throw socketClosedAfterSend(options);
      }}),
      fetchFn:async(_url,init={})=>{const body=JSON.parse(init.body||"{}");httpBodies.push(body);return httpBodies.length===1?httpError(404,"Previous response with id 'resp-compacted' not found."):httpReply(body)},
    });
    const token={},user={role:"user",content:"Recover the key from the capture"},contextManagement=[{type:"compaction",compactThreshold:245_000}];
    const request=(messages,parent=null)=>({model:"gpt-6-luna",messages,tools:[],metadata:{sessionId:"native_reasoning_compacted"},contextManagement,...(parent?{promptCacheComparisonResponseId:parent}:{}),[NATIVE_OPENAI_CONTINUATION_IDENTITY]:token});
    const first=await manager.turn("openai",request([user]),{streamResponses:true});
    const secondMessages=[user,keptReply(first),{role:"tool",toolCallId:"call-0",content:"capture.pcap"}],second=await manager.turn("openai",request(secondMessages,first.id),{streamResponses:true});
    assert.deepEqual(second.serverCompaction,{items:1});
    const thirdRequest=request([...secondMessages,keptReply(second),{role:"tool",toolCallId:"call-1",content:"exit 0"}],second.id);
    await assert.rejects(manager.turn("openai",thirdRequest,{streamResponses:true}),error=>error?.retryable===true);
    const third=await manager.turn("openai",thirdRequest,{streamResponses:true});
    assert.equal(third.text,"continued");assert.equal(httpBodies.length,2);assert.equal(httpBodies[0].previous_response_id,"resp-compacted");
    assert.deepEqual(httpBodies[1].input.map(item=>item.type==="reasoning"?item:item.type),["compaction",{type:"reasoning",summary:[],encrypted_content:"enc-after-compaction"},"function_call","function_call_output"],"the compaction stands for everything before it, its reasoning too");
    assert.equal(JSON.stringify(httpBodies[1]).includes("enc-before-compaction"),false);
    assert.deepEqual(third.telemetry.responseContinuation.compactedResend,{compactionResponseId:"resp-compacted",omittedInputCount:3,inputCount:4,rejected:false});
    assert.equal(third.telemetry.responseContinuation.replayedReasoningItems,1);
  }finally{rmSync(root,{recursive:true,force:true})}
});

const replayedTypes=body=>body.input.map(item=>item.type==="reasoning"?item:item.type);
const socketRefusal=(status,message,detail={})=>{const error=new Error(message);error.webSocketFailureKind="api_error";error.replaySafe=false;error.retryable=false;error.webSocketEvent={type:"error",status,error:{type:"invalid_request_error",message,...detail}};error.webSocketTelemetry={requestBytes:75,responseBytes:40,timeToFirstTokenMs:null};return error};
const reasoningOutput=(id,encrypted)=>({type:"reasoning",id,summary:[],...(encrypted?{encrypted_content:encrypted}:{})});
const searchOutput=(id,callId)=>({type:"function_call",id,status:"completed",call_id:callId,name:"trebell_repo__search_files",arguments:'{"query":"Session"}'});
const socketReplyTo=(body,id,output)=>({requestBytes:50,response:{id,model:body.model,status:"completed",output,usage:{input_tokens:100,output_tokens:5,total_tokens:105}},telemetry:{responseBytes:40,totalLatencyMs:1,timeToFirstTokenMs:1}});
// Sockets the manager opens in turn, the first of which the test can reset as a dropped connection does.
function replacingSockets(replies){
  const requests=[];let factoryCalls=0,resetFirst=null;
  const webSocket=options=>{
    factoryCalls++;const instance=factoryCalls;let open=true,generation=1;
    if(instance===1)resetFirst=()=>options.onReset?.({reason:"transport_failure"});
    return {connectionState:()=>({open,generation}),close:()=>{open=false;generation++},request:async body=>{requests.push({instance,body:JSON.parse(JSON.stringify(body))});return replies[requests.length-1](body)}};
  };
  return {webSocket,requests,resetFirst:()=>resetFirst()};
}

test("Native asks for reasoning.encrypted_content only on models that reason, and a model that does not is sent none of a turn's kept reasoning",async()=>{
  // Codex sends include only with the reasoning parameter it builds for the families that reason, and the API has answered include
  // on other models with HTTP 400 ("Encrypted content is not supported with this model"): the legacy chat models the catalog keeps.
  const root=mkdtempSync(join(tmpdir(),"trebell-provider-reasoning-include-")),bodies=[],scripted=[];
  try{
    const manager=new ProviderManager({env:{TREBELL_HOME:root},fetchFn:async(_url,init={})=>{const body=JSON.parse(init.body||"{}");bodies.push(body);const reply=scripted.shift();return reply?reply(body):Response.json({id:"resp_"+bodies.length,model:body.model,status:"completed",output:[outputMessage("msg_"+bodies.length,"final_answer","ok")],usage:{input_tokens:5,output_tokens:1,total_tokens:6}})}});
    manager.setKey("openai","oa-include-key");
    const reasoning=["gpt-6-luna","gpt-6.1-sol","gpt-6-codex","gpt-5","o4-mini","codex-mini-latest","ft:gpt-6-luna:acme::R1"];
    const other=["gpt-4.1","gpt-4o","gpt-3.5-turbo","chat-latest","chatgpt-4o-latest","gpt-6-chat-latest","gpt-oss-120b","ft:gpt-4.1-2025-04-14:acme:search-bot:S1"];
    for(const model of [...reasoning,...other])await manager.turn("openai",{model,messages:[{role:"user",content:"Say ok"}],tools:[]});
    assert.deepEqual(bodies.map(body=>[body.model,body.include??null]),[...reasoning.map(model=>[model,["reasoning.encrypted_content"]]),...other.map(model=>[model,null])]);
    // The same turn on each kind of model: a reply whose reasoning was kept, then a continuation HTTPS refuses, rebuilt in full.
    const rebuilt={};
    for(const model of ["gpt-4.1","gpt-6-luna"]){
      const token={},user={role:"user",content:"Find Session"};
      scripted.push(body=>Response.json({id:"resp_search_"+model,model:body.model,status:"completed",output:[reasoningOutput("rs_1","enc-include-1"),searchOutput("fc_1","call_1")],usage:{input_tokens:5,output_tokens:1,total_tokens:6}}),()=>httpError(404,"Previous response not found."));
      const first=await manager.turn("openai",{model,messages:[user],tools:hookTools,[NATIVE_OPENAI_CONTINUATION_IDENTITY]:token});
      await manager.turn("openai",{model,messages:[user,keptReply(first),{role:"tool",toolCallId:"call_1",content:"src/session.js"}],tools:hookTools,openAiContinuationResponseId:first.id,[NATIVE_OPENAI_CONTINUATION_IDENTITY]:token});
      assert.equal(bodies.at(-2).previous_response_id,first.id,model);rebuilt[model]=bodies.at(-1);
    }
    assert.deepEqual(replayedTypes(rebuilt["gpt-4.1"]),["message","function_call","function_call_output"],"a model that does not reason is never sent reasoning");
    assert.deepEqual(replayedTypes(rebuilt["gpt-6-luna"]),["message",{type:"reasoning",summary:[],encrypted_content:"enc-include-1"},"function_call","function_call_output"]);
  }finally{rmSync(root,{recursive:true,force:true})}
});

test("a batch-evidence precommit gate whose view drops the closure-audit prompt is sent in full without the coder's reasoning",async()=>{
  // The gate starts mid-turn, right after a tool output, and judges a compacted view without this turn's other developer
  // messages: one that drops any does not continue the coder's response and is rebuilt in full, and as before it carries no reasoning.
  const root=mkdtempSync(join(tmpdir(),"trebell-provider-reasoning-precommit-")),socketBodies=[];
  const reply=(id,output)=>({requestBytes:40,response:{id,model:"gpt-6-luna",status:"completed",output,usage:{input_tokens:100,output_tokens:5,total_tokens:105}},telemetry:{responseBytes:30,totalLatencyMs:1,timeToFirstTokenMs:1}});
  const reasoningItem=(id,encrypted)=>({type:"reasoning",id,summary:[],encrypted_content:encrypted}),runCall=(id,callId)=>({type:"function_call",id,status:"completed",call_id:callId,name:"trebell_terminal__run",arguments:'{"command":"node","args":["audit.mjs"]}'});
  const replies=[
    reply("resp_coder_1",[reasoningItem("rs_1","enc-coder-1"),runCall("fc_1","probe-1")]),
    reply("resp_coder_2",[reasoningItem("rs_2","enc-coder-2"),runCall("fc_2","closure-audit")]),
    reply("resp_gate",[outputMessage("msg_gate","final_answer",'{"status":"complete"}')]),
    reply("resp_coder_full",[outputMessage("msg_full","final_answer","rebuilt")]),
  ];
  try{
    const manager=compactedChainManager({root,fetchFn:async()=>{throw new Error("the socket stays healthy")},webSocket:()=>({request:async body=>{socketBodies.push(structuredClone(body));return replies[socketBodies.length-1]}})});
    const token={},tools=[{type:"namespace",name:"trebell_terminal",tools:[{name:"run"}]}],user={role:"user",content:"For every queued case, reconcile authoritative evidence and submit the complete decision batch to the remote system."};
    const coder=(messages,parent=null)=>({model:"gpt-6-luna",messages,tools,metadata:{sessionId:"native-precommit"},...(parent?{openAiContinuationResponseId:parent,promptCacheComparisonResponseId:parent}:{}),[NATIVE_OPENAI_CONTINUATION_IDENTITY]:token});
    const first=await manager.turn("openai",coder([user]),{streamResponses:true});
    const audit={role:"developer",content:"Trebell batch-evidence closure audit. Use exactly one bounded, read-only terminal command immediately before persistence."};
    const conversation=[user,keptReply(first),{role:"tool",toolCallId:"probe-1",content:"probe output"},audit];
    const second=await manager.turn("openai",coder([...conversation],first.id),{streamResponses:true});
    assert.equal(socketBodies[1].previous_response_id,"resp_coder_1");
    conversation.push(keptReply(second),{role:"tool",toolCallId:"closure-audit",content:"fresh per-record closure evidence"},{role:"developer",content:"Trebell staged-mutation binding. Audit only this exact candidate.\n\nTrebell semantic completion gate — batch-evidence precommit audit. Return only one JSON object."});
    const view=compactBatchEvidencePrecommitProviderMessages(conversation,1);
    assert.equal(view.removedDeveloperMessages,1);assert.equal(view.messages.includes(audit),false);assert.equal(view.messages.filter(message=>message?.[REASONING]).length,2,"the view keeps the coder's replies, and the reasoning they kept");
    // As NativeAgentSession forks the judge: its own lane, the coder's last response as the parent, the loop's gate metadata.
    const gate=await manager.turn("openai",{model:"gpt-6-luna",messages:view.messages,tools:[],metadata:{sessionId:"gate-native-precommit",completionGate:true,batchEvidencePrecommitGate:true},openAiContinuationResponseId:second.id,promptCacheComparisonResponseId:second.id,[NATIVE_OPENAI_CONTINUATION_IDENTITY]:token},{streamResponses:true});
    const judged=socketBodies[2];assert.equal(Object.hasOwn(judged,"previous_response_id"),false,"the view does not extend the coder's response");
    assert.deepEqual(replayedTypes(judged),["message","function_call","function_call_output","function_call","function_call_output","message"]);
    assert.equal(JSON.stringify(judged).includes("enc-coder"),false);
    assert.equal(gate.telemetry.responseContinuation.used,false);assert.equal(Object.hasOwn(gate.telemetry.responseContinuation,"replayedReasoningItems"),false);
    // The coder's own request sent in full from the same messages carries none either: no continuation of it failed.
    await manager.turn("openai",coder(view.messages),{streamResponses:true});
    assert.equal(Object.hasOwn(socketBodies[3],"previous_response_id"),false);assert.equal(socketBodies[3].input.some(item=>item.type==="reasoning"),false);
  }finally{rmSync(root,{recursive:true,force:true})}
});

test("a request whose parent expired on a healthy socket is sent in full as before, without the turn's kept reasoning",async()=>{
  // The 240 s expiry and what its full frame carries are measured defaults: the frame is, byte for byte, the one sent when no reply
  // kept any reasoning, which is 3b31b08d's apart from include.
  const run=async encrypted=>{
    const root=mkdtempSync(join(tmpdir(),"trebell-provider-reasoning-expired-"));
    const {Socket,sockets}=closingResponsesSocket([
      {events:[reasoningDone(0,"rs_1",encrypted&&"enc-rs-1"),commentaryDone(1,"msg_1","Searching first."),searchCallDone(2,"fc_1","call_1","Session"),completedTurn("resp_1")]},
      {events:[reasoningDone(0,"rs_2",encrypted&&"enc-rs-2",[{type:"summary_text",text:"Narrowing the search."}]),searchCallDone(1,"fc_2","call_2","class Session"),completedTurn("resp_2")]},
      {events:[commentaryDone(0,"msg_3","Session is defined in src/session.js."),completedTurn("resp_3")]},
    ]);
    try{
      const manager=responsesManager({root,Socket,fetchFn:async()=>{throw new Error("the socket stays healthy, so nothing goes over HTTPS")}});
      const chain=reasoningChain({sessionId:"native-reasoning-expired",token:{}});
      const first=await manager.turn("openai",chain.first,{streamResponses:true});
      const secondRequest=chain.next(chain.first,first,"src/a.js"),second=await manager.turn("openai",secondRequest,{streamResponses:true});
      // A build that ran past the 240 s the server keeps a WebSocket parent for.
      const started=Date.now();manager.openAiResponseContinuations.now=()=>started+300_000;
      const thirdRequest=chain.next(secondRequest,second,"src/session.js"),third=await manager.turn("openai",thirdRequest,{streamResponses:true});
      manager.close();
      return {third,thirdRequest,frames:sockets.flatMap(socket=>socket.sent)};
    }finally{rmSync(root,{recursive:true,force:true})}
  };
  const kept=await run(true),none=await run(false);
  assert.equal(kept.third.text,"Session is defined in src/session.js.");assert.equal(kept.frames.length,3);assert.equal(JSON.parse(kept.frames[1]).previous_response_id,"resp_1");
  assert.equal(kept.thirdRequest.messages.filter(message=>message?.[REASONING]).length,2,"both replies kept their reasoning");
  const rebuilt=JSON.parse(kept.frames[2]);assert.equal(Object.hasOwn(rebuilt,"previous_response_id"),false);assert.equal(rebuilt.store,false);
  assert.deepEqual(rebuilt.input.map(item=>item.type),["message","message","function_call","function_call_output","function_call","function_call_output"],"an expired parent is sent whole, and no reasoning goes with it");
  assert.equal(kept.frames[2],none.frames[2],"byte for byte the frame sent when no reply kept reasoning");
  assert.deepEqual(rebuilt.include,["reasoning.encrypted_content"]);
  const continuation=kept.third.telemetry.responseContinuation;
  assert.equal(continuation.parentExpired,true);assert.equal(continuation.used,false);assert.equal(Object.hasOwn(continuation,"replayedReasoningItems"),false);
});

test("a full body the socket refuses for a missing tool output is rebuilt over HTTPS without the turn's kept reasoning: no continuation of it failed",async()=>{
  const root=mkdtempSync(join(tmpdir(),"trebell-provider-reasoning-tool-output-")),socketBodies=[],httpBodies=[];
  const replies=[
    body=>socketReplyTo(body,"resp_1",[reasoningOutput("rs_1","enc-tool-output-1"),searchOutput("fc_1","call_1")]),
    ()=>{throw socketRefusal(400,"No tool output found for function call call_1.")},
  ];
  try{
    const manager=compactedChainManager({root,fetchFn:async(_url,init={})=>{const body=JSON.parse(init.body||"{}");httpBodies.push(body);return httpReply(body,"rebuilt")},webSocket:()=>({request:async body=>{socketBodies.push(JSON.parse(JSON.stringify(body)));return replies[socketBodies.length-1](body)}})});
    const chain=reasoningChain({sessionId:"native-reasoning-tool-output",token:{}});
    const first=await manager.turn("openai",chain.first,{streamResponses:true});
    const started=Date.now();manager.openAiResponseContinuations.now=()=>started+300_000;
    const second=await manager.turn("openai",chain.next(chain.first,first,"src/session.js"),{streamResponses:true});
    assert.equal(second.text,"rebuilt");assert.equal(Object.hasOwn(socketBodies[1],"previous_response_id"),false);assert.equal(httpBodies.length,1);
    assert.deepEqual(httpBodies[0].input,socketBodies[1].input,"the full input, as before");assert.equal(httpBodies[0].input.some(item=>item.type==="reasoning"),false);
    assert.equal(second.telemetry.responseContinuation.fallbackReason,"invalid_tool_output_state");assert.equal(Object.hasOwn(second.telemetry.responseContinuation,"replayedReasoningItems"),false);
  }finally{rmSync(root,{recursive:true,force:true})}
});

test("a session without the WebSocket lane carries the turn's kept reasoning into a body rebuilt after a refused continuation, and none into a full body after an expired parent",async()=>{
  const run=async encrypted=>{
    const root=mkdtempSync(join(tmpdir(),"trebell-provider-reasoning-https-")),bodies=[],sent=[];
    const done=(body,id,output)=>Response.json({id,model:body.model,status:"completed",output,usage:{input_tokens:20,output_tokens:5,total_tokens:25}});
    const replies=[
      body=>done(body,"resp_1",[reasoningOutput("rs_1",encrypted&&"enc-https-1"),searchOutput("fc_1","call_1")]),
      ()=>httpError(404,"Previous response with id 'resp_1' not found."),
      body=>done(body,"resp_2",[reasoningOutput("rs_2",encrypted&&"enc-https-2"),searchOutput("fc_2","call_2")]),
      body=>done(body,"resp_3",[outputMessage("msg_3","final_answer","Session is defined in src/session.js.")]),
    ];
    try{
      const manager=compactedChainManager({root,env:{TREBELL_OPENAI_RESPONSES_WEBSOCKET:"0"},webSocket:()=>{throw new Error("the WebSocket lane is off")},fetchFn:async(_url,init={})=>{sent.push(String(init.body||""));const body=JSON.parse(init.body||"{}");bodies.push(body);return replies[bodies.length-1](body)}});
      const chain=reasoningChain({sessionId:"native-reasoning-https",token:{}});
      const first=await manager.turn("openai",chain.first,{streamResponses:true});
      const secondRequest=chain.next(chain.first,first,"src/a.js"),second=await manager.turn("openai",secondRequest,{streamResponses:true});
      const started=Date.now();manager.openAiResponseContinuations.now=()=>started+300_000;
      const third=await manager.turn("openai",chain.next(secondRequest,second,"src/session.js"),{streamResponses:true});
      return {second,third,bodies,sent};
    }finally{rmSync(root,{recursive:true,force:true})}
  };
  const kept=await run(true),none=await run(false),{bodies}=kept;
  assert.equal(bodies[1].previous_response_id,"resp_1");assert.equal(Object.hasOwn(bodies[2],"previous_response_id"),false);
  assert.deepEqual(replayedTypes(bodies[2]),["message",{type:"reasoning",summary:[],encrypted_content:"enc-https-1"},"function_call","function_call_output"],"a refusal on plain HTTPS is sent whole, with the turn's reasoning");
  assert.equal(kept.second.telemetry.responseContinuation.fallbackReason,"previous_response_unavailable");assert.equal(kept.second.telemetry.responseContinuation.replayedReasoningItems,1);
  assert.equal(kept.third.text,"Session is defined in src/session.js.");assert.equal(bodies.length,4);assert.equal(Object.hasOwn(bodies[3],"previous_response_id"),false);
  assert.deepEqual(bodies[3].input.map(item=>item.type),["message","function_call","function_call_output","function_call","function_call_output"],"an expired parent is sent whole, and no reasoning goes with it");
  assert.equal(kept.sent[3],none.sent[3],"byte for byte the body sent when no reply kept reasoning");
  assert.equal(kept.third.telemetry.responseContinuation.parentExpired,true);assert.equal(Object.hasOwn(kept.third.telemetry.responseContinuation,"replayedReasoningItems"),false);
});

test("a compacted chain sent whole after an expired parent carries no reasoning, and a later rebuild after a refused continuation only the reasoning that followed the compaction",async()=>{
  // On the runner's 272k window a chain compacts above 245k, much of it the turn's reasoning: what the compaction stands for is not
  // sent again, even once a whole send has left the tracker without the compaction.
  const root=mkdtempSync(join(tmpdir(),"trebell-provider-reasoning-compacted-expired-")),socketBodies=[],httpBodies=[];
  const reasoningItem=(id,encrypted)=>({type:"reasoning",id,summary:[],encrypted_content:encrypted}),runCall=(id,callId)=>({type:"function_call",id,call_id:callId,name:"trebell_terminal__run",arguments:'{"command":"make"}'});
  const reply=(body,id,output,inputTokens)=>({requestBytes:50,response:{id,model:body.model,status:"completed",output,usage:{input_tokens:inputTokens,output_tokens:5,total_tokens:inputTokens+5}},telemetry:{responseBytes:40,totalLatencyMs:1,timeToFirstTokenMs:1}});
  const replies=[
    body=>reply(body,"resp-1",[reasoningItem("rs_1","enc-before-compaction"),runCall("fc-0","call-0")],200000),
    body=>reply(body,"resp-compacted",[COMPACTION_ITEM,reasoningItem("rs_2","enc-after-compaction"),runCall("fc-1","call-1")],250000),
    body=>reply(body,"resp-whole",[reasoningItem("rs_3","enc-after-whole-send"),runCall("fc-2","call-2")],160000),
    ()=>{throw socketRefusal(400,"Previous response with id 'resp-whole' not found.",{code:"previous_response_not_found",param:"previous_response_id"})},
  ];
  try{
    const manager=compactedChainManager({root,
      fetchFn:async(_url,init={})=>{const body=JSON.parse(init.body||"{}");httpBodies.push(body);return Response.json({id:"resp-final",model:body.model,status:"completed",output:[outputMessage("msg_final","final_answer","built")],usage:{input_tokens:170000,output_tokens:5,total_tokens:170005}})},
      webSocket:()=>({request:async body=>{socketBodies.push(structuredClone(body));return replies[socketBodies.length-1](body)}}),
    });
    const token={},user={role:"user",content:"Build the project and fix what fails"},contextManagement=[{type:"compaction",compactThreshold:245_000}];
    const request=(messages,parent)=>({model:"gpt-6-luna",messages,tools:[],metadata:{sessionId:"native_reasoning_compacted_expired"},contextManagement,...(parent?{promptCacheComparisonResponseId:parent}:{}),[NATIVE_OPENAI_CONTINUATION_IDENTITY]:token});
    const first=await manager.turn("openai",request([user]),{streamResponses:true});
    const secondMessages=[user,keptReply(first),{role:"tool",toolCallId:"call-0",content:"make: *** [all] Error 2"}],second=await manager.turn("openai",request(secondMessages,first.id),{streamResponses:true});
    assert.deepEqual(second.serverCompaction,{items:1});assert.equal(socketBodies[1].previous_response_id,"resp-1");
    const started=Date.now();manager.openAiResponseContinuations.now=()=>started+300_000;
    const thirdMessages=[...secondMessages,keptReply(second),{role:"tool",toolCallId:"call-1",content:"exit 0"}],third=await manager.turn("openai",request(thirdMessages,second.id),{streamResponses:true});
    const whole=socketBodies[2];assert.equal(Object.hasOwn(whole,"previous_response_id"),false);assert.equal(whole.input[0].role,"user","an expired parent is sent whole, as before");
    assert.deepEqual(whole.input.map(item=>item.type),["message","function_call","function_call_output","function_call","function_call_output"],"and no reasoning goes with it");
    assert.equal(third.telemetry.responseContinuation.parentExpired,true);assert.equal(Object.hasOwn(third.telemetry.responseContinuation,"replayedReasoningItems"),false);assert.equal(Object.hasOwn(third.telemetry.responseContinuation,"compactedResend"),false);
    // Sent whole, resp-whole rests on no compaction: the socket refuses its continuation, and the HTTPS retry is rebuilt whole.
    const final=await manager.turn("openai",request([...thirdMessages,keptReply(third),{role:"tool",toolCallId:"call-2",content:"exit 0"}],third.id),{streamResponses:true});
    assert.equal(final.text,"built");assert.equal(socketBodies[3].previous_response_id,"resp-whole");assert.equal(httpBodies.length,1);
    const rebuilt=httpBodies[0];assert.equal(Object.hasOwn(rebuilt,"previous_response_id"),false);assert.equal(rebuilt.input[0].role,"user");
    assert.deepEqual(replayedTypes(rebuilt),["message","function_call","function_call_output",{type:"reasoning",summary:[],encrypted_content:"enc-after-compaction"},"function_call","function_call_output",{type:"reasoning",summary:[],encrypted_content:"enc-after-whole-send"},"function_call","function_call_output"],"the compaction stands for the reasoning before it");
    assert.equal([...socketBodies,...httpBodies].some(body=>JSON.stringify(body.input).includes("enc-before-compaction")),false);
    assert.equal(final.telemetry.responseContinuation.fallbackReason,"previous_response_unavailable");assert.equal(final.telemetry.responseContinuation.replayedReasoningItems,2);
  }finally{rmSync(root,{recursive:true,force:true})}
});

test("a request whose socket was replaced is rebuilt in full on the new socket with the turn's kept reasoning, and a judge's without it",async()=>{
  const root=mkdtempSync(join(tmpdir(),"trebell-provider-reasoning-replaced-"));
  const sockets=replacingSockets([
    body=>socketReplyTo(body,"resp_1",[reasoningOutput("rs_1","enc-replaced-1"),searchOutput("fc_1","call_1")]),
    body=>socketReplyTo(body,"resp_2",[reasoningOutput("rs_2","enc-replaced-2"),searchOutput("fc_2","call_2")]),
    body=>socketReplyTo(body,"resp_gate",[outputMessage("msg_gate","final_answer",'{"status":"incomplete"}')]),
    body=>socketReplyTo(body,"resp_3",[outputMessage("msg_3","final_answer","Session is defined in src/session.js.")]),
  ]);
  try{
    const manager=compactedChainManager({root,fetchFn:async()=>{throw new Error("the new socket answers, so nothing goes over HTTPS")},webSocket:sockets.webSocket});
    manager.openAiResponsesWebSocketRetryMs=0;
    const chain=reasoningChain({sessionId:"native-reasoning-replaced",token:{}});
    const first=await manager.turn("openai",chain.first,{streamResponses:true});
    const secondRequest=chain.next(chain.first,first,"src/a.js"),second=await manager.turn("openai",secondRequest,{streamResponses:true});
    sockets.resetFirst();
    // A judge on its own lane continues the coder's last response, as NativeAgentSession forks one, and the coder goes on after it.
    const thirdRequest=chain.next(secondRequest,second,"src/session.js");
    const gate=await manager.turn("openai",{...thirdRequest,messages:[...thirdRequest.messages,{role:"developer",content:"Trebell semantic completion gate. Return only one JSON object."}],metadata:{sessionId:"gate-native-reasoning-replaced",completionGate:true}},{streamResponses:true});
    const third=await manager.turn("openai",thirdRequest,{streamResponses:true});
    const {requests}=sockets;assert.deepEqual(requests.map(entry=>entry.instance),[1,1,2,2]);assert.equal(requests[1].body.previous_response_id,"resp_1");
    const judged=requests[2].body;assert.equal(Object.hasOwn(judged,"previous_response_id"),false);assert.equal(JSON.stringify(judged).includes("enc-replaced"),false,"a judge is sent none of the coder's reasoning");
    assert.equal(gate.telemetry.responseContinuation.fallbackReason,"websocket_connection_replaced");assert.equal(Object.hasOwn(gate.telemetry.responseContinuation,"replayedReasoningItems"),false);
    const rebuilt=requests[3].body;assert.equal(Object.hasOwn(rebuilt,"previous_response_id"),false);
    assert.deepEqual(replayedTypes(rebuilt),["message",{type:"reasoning",summary:[],encrypted_content:"enc-replaced-1"},"function_call","function_call_output",{type:"reasoning",summary:[],encrypted_content:"enc-replaced-2"},"function_call","function_call_output"],"each reasoning item goes back, without its id, right before the function call it came before");
    assert.equal(third.text,"Session is defined in src/session.js.");
    assert.equal(third.telemetry.responseContinuation.fallbackReason,"websocket_connection_replaced");assert.equal(third.telemetry.responseContinuation.replayedReasoningItems,2);
  }finally{rmSync(root,{recursive:true,force:true})}
});

test("a rebuilt request the API refuses for its reasoning is sent once more as the same body without it, and no more",async()=>{
  const withoutReasoning=body=>({...body,input:body.input.filter(item=>item.type!=="reasoning")});
  // The new socket refuses the body rebuilt after a replaced connection: the HTTPS retry sends that body without the reasoning.
  {
    const root=mkdtempSync(join(tmpdir(),"trebell-provider-reasoning-refused-ws-")),httpBodies=[];
    const sockets=replacingSockets([
      body=>socketReplyTo(body,"resp_1",[reasoningOutput("rs_1","enc-refused-1"),searchOutput("fc_1","call_1")]),
      ()=>{throw socketRefusal(400,"Encrypted content could not be decrypted or parsed.",{code:"invalid_encrypted_content"})},
    ]);
    try{
      const manager=compactedChainManager({root,webSocket:sockets.webSocket,fetchFn:async(_url,init={})=>{const body=JSON.parse(init.body||"{}");httpBodies.push(body);return httpReply(body,"without the reasoning")}});
      manager.openAiResponsesWebSocketRetryMs=0;
      const chain=reasoningChain({sessionId:"native-reasoning-refused-ws",token:{}});
      const first=await manager.turn("openai",chain.first,{streamResponses:true});sockets.resetFirst();
      const second=await manager.turn("openai",chain.next(chain.first,first,"src/session.js"),{streamResponses:true});
      assert.equal(second.text,"without the reasoning");assert.deepEqual(sockets.requests.map(entry=>entry.instance),[1,2]);assert.equal(httpBodies.length,1);
      const refused=sockets.requests[1].body;assert.deepEqual(replayedTypes(refused),["message",{type:"reasoning",summary:[],encrypted_content:"enc-refused-1"},"function_call","function_call_output"]);
      assert.deepEqual(httpBodies[0],withoutReasoning(refused),"the same body, without the reasoning it carried");
      const continuation=second.telemetry.responseContinuation;
      assert.deepEqual(continuation.replayRefused,{reasoningItems:1,status:400,wireApi:"openai-responses-websocket",code:"invalid_encrypted_content"});
      assert.equal(continuation.fallbackReason,"websocket_connection_replaced");assert.equal(Object.hasOwn(continuation,"replayedReasoningItems"),false);assert.equal(second.telemetry.webSocketFallback.replaySafe,true);
    }finally{rmSync(root,{recursive:true,force:true})}
  }
  // HTTPS refuses the body rebuilt after a refused parent: the same body goes once more without the reasoning, and when that is
  // refused too, or an error points at an item that is not reasoning, the request fails as before.
  {
    const root=mkdtempSync(join(tmpdir(),"trebell-provider-reasoning-refused-https-")),bodies=[];
    const done=(body,id,output)=>Response.json({id,model:body.model,status:"completed",output,usage:{input_tokens:20,output_tokens:5,total_tokens:25}});
    const refusal=(message,detail={})=>new Response(JSON.stringify({error:{message,type:"invalid_request_error",...detail}}),{status:400,headers:{"content-type":"application/json"}});
    const replies=[
      body=>done(body,"resp_1",[reasoningOutput("rs_1","enc-refused-1"),searchOutput("fc_1","call_1")]),
      ()=>httpError(404,"Previous response with id 'resp_1' not found."),
      ()=>refusal("The encrypted content could not be verified.",{param:"input[1].encrypted_content",code:"invalid_encrypted_content"}),
      body=>done(body,"resp_2",[reasoningOutput("rs_2","enc-refused-2"),searchOutput("fc_2","call_2")]),
      ()=>httpError(404,"Previous response with id 'resp_2' not found."),
      ()=>refusal("Reasoning items are not supported for this request."),
      ()=>refusal("Reasoning items are not supported for this request."),
      ()=>httpError(404,"Previous response with id 'resp_2' not found."),
      ()=>refusal("Invalid value for 'input[0]'."),
    ];
    try{
      const manager=compactedChainManager({root,env:{TREBELL_OPENAI_RESPONSES_WEBSOCKET:"0"},webSocket:()=>{throw new Error("the WebSocket lane is off")},fetchFn:async(_url,init={})=>{const body=JSON.parse(init.body||"{}");bodies.push(body);const reply=replies[bodies.length-1];if(!reply)throw new Error("one request too many");return reply(body)}});
      const chain=reasoningChain({sessionId:"native-reasoning-refused-https",token:{}});
      const first=await manager.turn("openai",chain.first,{streamResponses:true});
      const secondRequest=chain.next(chain.first,first,"src/a.js"),second=await manager.turn("openai",secondRequest,{streamResponses:true});
      assert.equal(bodies.length,4);assert.equal(bodies[1].previous_response_id,"resp_1");
      assert.deepEqual(replayedTypes(bodies[2]),["message",{type:"reasoning",summary:[],encrypted_content:"enc-refused-1"},"function_call","function_call_output"]);
      assert.deepEqual(bodies[3],withoutReasoning(bodies[2]),"the same body, without the reasoning it carried");
      const continuation=second.telemetry.responseContinuation;
      assert.deepEqual(continuation.replayRefused,{reasoningItems:1,status:400,wireApi:"openai-responses",code:"invalid_encrypted_content"});
      assert.equal(continuation.fallbackReason,"previous_response_unavailable");assert.equal(Object.hasOwn(continuation,"replayedReasoningItems"),false);assert.equal(continuation.wireAttempts,3);
      const thirdRequest=chain.next(secondRequest,second,"src/session.js");
      await assert.rejects(manager.turn("openai",thirdRequest,{streamResponses:true}),error=>error?.status===400&&/Reasoning items are not supported/.test(error.message),"a resend refused again ends the request");
      assert.equal(bodies.length,7);assert.equal(bodies[4].previous_response_id,"resp_2");
      assert.equal(replayedTypes(bodies[5]).filter(item=>item?.type==="reasoning").length,2);assert.deepEqual(bodies[6],withoutReasoning(bodies[5]));
      await assert.rejects(manager.turn("openai",thirdRequest,{streamResponses:true}),error=>error?.status===400&&/input\[0\]/.test(error.message),"an error that points at another item is not a refusal of the reasoning");
      assert.equal(bodies.length,9);assert.equal(replayedTypes(bodies[8]).filter(item=>item?.type==="reasoning").length,2);
    }finally{rmSync(root,{recursive:true,force:true})}
  }
});

test("the whole transcript sent after HTTPS refused a failed continuation's compacted resend carries the reasoning that followed the compaction",async()=>{
  // The resend's compaction item is what was refused (input[0]), so it goes on as before, whole, and the reasoning goes with it.
  const root=mkdtempSync(join(tmpdir(),"trebell-provider-reasoning-compacted-whole-")),httpBodies=[];let wsCalls=0;
  const reasoningItem=(id,encrypted)=>({type:"reasoning",id,summary:[],encrypted_content:encrypted}),runCall=(id,callId)=>({type:"function_call",id,call_id:callId,name:"trebell_terminal__run",arguments:'{"command":"ls"}'});
  const socketReply=(body,id,output,inputTokens)=>({requestBytes:50,response:{id,model:body.model,status:"completed",output,usage:{input_tokens:inputTokens,output_tokens:5,total_tokens:inputTokens+5}},telemetry:{responseBytes:40,totalLatencyMs:1,timeToFirstTokenMs:1}});
  try{
    const manager=compactedChainManager({root,
      webSocket:options=>({close:()=>{},request:async body=>{
        wsCalls++;
        if(wsCalls===1)return socketReply(body,"resp-1",[reasoningItem("rs_1","enc-before-compaction"),runCall("fc-0","call-0")],200000);
        if(wsCalls===2)return socketReply(body,"resp-compacted",[COMPACTION_ITEM,reasoningItem("rs_2","enc-after-compaction"),runCall("fc-1","call-1")],250000);
        throw socketClosedAfterSend(options);
      }}),
      fetchFn:async(_url,init={})=>{const body=JSON.parse(init.body||"{}");httpBodies.push(body);
        if(httpBodies.length===1)return httpError(404,"Previous response with id 'resp-compacted' not found.");
        if(httpBodies.length===2)return httpError(400,"Invalid value for 'input[0]'.");
        return httpReply(body,"whole");},
    });
    const token={},user={role:"user",content:"Recover the key from the capture"},contextManagement=[{type:"compaction",compactThreshold:245_000}];
    const request=(messages,parent=null)=>({model:"gpt-6-luna",messages,tools:[],metadata:{sessionId:"native_reasoning_compacted_whole"},contextManagement,...(parent?{promptCacheComparisonResponseId:parent}:{}),[NATIVE_OPENAI_CONTINUATION_IDENTITY]:token});
    const first=await manager.turn("openai",request([user]),{streamResponses:true});
    const secondMessages=[user,keptReply(first),{role:"tool",toolCallId:"call-0",content:"capture.pcap"}],second=await manager.turn("openai",request(secondMessages,first.id),{streamResponses:true});
    const thirdRequest=request([...secondMessages,keptReply(second),{role:"tool",toolCallId:"call-1",content:"exit 0"}],second.id);
    await assert.rejects(manager.turn("openai",thirdRequest,{streamResponses:true}),error=>error?.retryable===true,"the socket closed after the send");
    const third=await manager.turn("openai",thirdRequest,{streamResponses:true});
    assert.equal(third.text,"whole");assert.equal(httpBodies.length,3);assert.equal(httpBodies[0].previous_response_id,"resp-compacted");
    assert.deepEqual(replayedTypes(httpBodies[1]),["compaction",{type:"reasoning",summary:[],encrypted_content:"enc-after-compaction"},"function_call","function_call_output"]);
    const whole=httpBodies[2];assert.equal(Object.hasOwn(whole,"previous_response_id"),false);assert.equal(whole.input[0].role,"user");
    assert.deepEqual(replayedTypes(whole),["message","function_call","function_call_output",{type:"reasoning",summary:[],encrypted_content:"enc-after-compaction"},"function_call","function_call_output"]);
    const continuation=third.telemetry.responseContinuation;
    assert.equal(continuation.compactedResend.rejected,true);assert.equal(continuation.fallbackReason,"previous_response_unavailable");
    assert.equal(continuation.replayedReasoningItems,1);assert.equal(Object.hasOwn(continuation,"replayRefused"),false);
  }finally{rmSync(root,{recursive:true,force:true})}
});
