import test from "node:test";
import assert from "node:assert/strict";
import { openCodeProviders } from "../src/opencode-providers.mjs";
import { DEVICE, openCode1Accounts, openCode2Accounts, PAGE } from "./fixtures/opencode-accounts.mjs";

// The providers of an OpenCode and their ways in, through the calls of its own server, for both lines.
const open=async(t,server,version)=>{t.after(()=>server.close());const providers=await openCodeProviders({version,command:"opencode",env:{},serverUrl:server.url});t.after(()=>providers.close());return providers};
const short=list=>list.map(({id,connected,ways})=>[id,connected,ways.map(({id:way,kind})=>`${way}:${kind}`).join(" ")]);

test("HARNESS-SIGNIN-01 d: OpenCode 1's providers come with the connected ones first and by name, each with its ways and what a way asks for, and one that names no way takes a key",async t=>{
  const server=await openCode1Accounts(),providers=await open(t,server,"1.18.4"),list=await providers.list();
  assert.deepEqual(short(list),[["opencode",true,"key:key"],["acme",false,"key:key"],["anthropic",false,"0:page 1:key"],["github-copilot",false,"0:page"],["openrouter",false,"key:key"]]);
  assert.deepEqual(list.find(({id})=>id==="github-copilot").ways[0],{id:"0",kind:"page",label:"Login with GitHub Copilot",fields:[
    {key:"deployment",label:"Select GitHub deployment type",kind:"choice",placeholder:null,required:true,options:[{value:"github.com",label:"GitHub.com",about:"Public"},{value:"enterprise",label:"GitHub Enterprise",about:null}],when:[]},
    {key:"enterpriseUrl",label:"Enter your GitHub Enterprise URL",kind:"text",placeholder:"company.ghe.com",required:true,when:[{key:"deployment",op:"eq",value:"enterprise"}]}]});
});

test("HARNESS-SIGNIN-01 d, g: a key goes to OpenCode 1 and is read back from nowhere, a page that ends by itself connects its provider, a code from a page does, and Disconnect takes one away",async t=>{
  const server=await openCode1Accounts(),providers=await open(t,server,"1.18.4");await providers.list();
  await providers.key({provider:"openrouter",way:"key",key:"or-made-up-key"});assert.equal(server.kept.get("openrouter"),"or-made-up-key");const list=await providers.list();assert.deepEqual(short(list).slice(0,2),[["opencode",true,"key:key"],["openrouter",true,"key:key"]]);assert.doesNotMatch(JSON.stringify(list),/made-up/);
  const device=await providers.page({provider:"github-copilot",way:"0",fields:{deployment:"github.com",enterpriseUrl:"not-asked-for",other:"x"}});
  assert.deepEqual([device.open,device.show,device.byCode,server.kept.get("asked").inputs],[DEVICE,"WDJB-MJHT",false,{deployment:"github.com"}]);server.finish();await device.ended;
  const code=await providers.page({provider:"anthropic",way:"0"});assert.deepEqual([code.open,code.show,code.byCode,code.ended],[PAGE,null,true,null]);
  await assert.rejects(code.finish("bad"),/Invalid code bad/);await code.finish("good-code");
  assert.deepEqual((await providers.list()).filter(({connected})=>connected).map(({id})=>id),["anthropic","github-copilot","opencode","openrouter"]);
  await providers.remove("openrouter");assert.equal((await providers.list()).find(({id})=>id==="openrouter").connected,false);
  for(const wrong of [{provider:"none",way:"0"},{provider:"anthropic",way:"9"},{provider:"anthropic",way:"1"}])await assert.rejects(providers.page(wrong),/does not list that provider/);
  await assert.rejects(providers.key({provider:"anthropic",way:"0",key:"x"}),/does not list that provider/);
});

test("HARNESS-SIGNIN-01 d: OpenCode 2's providers name a variable that connects one, a way that runs a command is left out, a form's answers go on in their kind, and Disconnect takes away each credential and asks for no list of them",async t=>{
  const server=await openCode2Accounts(),providers=await open(t,server,"2.0.24"),list=await providers.list();
  assert.deepEqual(short(list),[["anthropic",true,"key:key"],["google",true,"key:key"],["code",false,"page:page"],["github",false,"browser:page"]]);assert.deepEqual(list.map(({variable})=>variable),[null,"GEMINI_API_KEY",null,null]);
  assert.deepEqual(list.find(({id})=>id==="github").ways[0].fields.map(({key,kind,required,options})=>[key,kind,required,options?.map(({value})=>value)]),[["host","text",true,undefined],["private","choice",false,["true","false"]]]);
  const page=await providers.page({provider:"github",way:"browser",fields:{host:"github.example",private:"true"}});assert.deepEqual([page.open,page.byCode,server.kept.get("github").answer],[PAGE,false,{host:"github.example",private:true,build:"stable"}]);
  server.ends({status:"complete"});await page.ended;
  const code=await providers.page({provider:"code",way:"page"});assert.equal(code.byCode,true);await assert.rejects(code.finish("bad"),/not the one/);await code.finish("good-code");
  await providers.key({provider:"anthropic",way:"key",key:"made-up-key"});assert.equal(server.kept.get("anthropic").key,"made-up-key");
  await providers.list();await providers.remove("anthropic");assert.deepEqual(server.removed,["cred-1","cred-2"]);assert.equal((await providers.list()).find(({id})=>id==="anthropic").connected,false);
  assert.deepEqual(server.calls.filter(({key})=>key==="GET /api/credential"),[]);
});

test("HARNESS-SIGNIN-01: a page of OpenCode 2 that fails says why, one that was open too long says so, and one that is left is taken back",async t=>{
  const server=await openCode2Accounts(),providers=await open(t,server,"2.0.24");await providers.list();const begin=()=>providers.page({provider:"github",way:"browser",fields:{host:"h"}});
  server.ends({status:"failed",message:"The person said no."});await assert.rejects((await begin()).ended,/The person said no/);
  server.ends({status:"expired"});await assert.rejects((await begin()).ended,/open for too long/);
  server.ends({status:"pending"});(await begin()).stop();for(const end=Date.now()+5000;!server.kept.get("cancelled")&&Date.now()<end;)await new Promise(resolve=>setTimeout(resolve,10));assert.equal(server.kept.get("cancelled"),true);
});
