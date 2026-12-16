// The model catalog the server's submit checks a send's model against (src/turn-submit.mjs keptModelCatalog, the GUI server's models
// service; docs/ui-spec/15-wire.md WIRE-SUBMIT-01). The classic window checks a send's model against the list it loaded and never waits
// for the provider as it sends, while a provider's model list is a request to the provider that can take seconds: so a send waits for
// the list only when none is kept for the harness and provider picked now, or when its model is not in the kept one (a fresh read).
import test from "node:test";
import assert from "node:assert/strict";
import { CATALOG_REREAD_MS, keptModelCatalog } from "../src/turn-submit.mjs";

// The provider's lists as the test answers them, in the order they were asked for.
function lists(){
  const asked=[];
  return {asked,read:()=>new Promise((resolve,reject)=>{asked.push({resolve,reject})})};
}
// Lets a read the test answered reach the catalog it keeps.
const settled=()=>new Promise(resolve=>setImmediate(resolve));

test("a send waits for the provider's list only when no catalog is kept for the harness and provider picked: a kept one is given at once, and once five minutes old it is read again after the send, in the background",async()=>{
  let clock=1_000_000,scope="native\0openai";const provider=lists(),logged=[];
  const catalog=keptModelCatalog({read:provider.read,scope:()=>scope,now:()=>clock,log:line=>logged.push(line)});
  // None kept yet: the send waits for the list.
  const first=catalog.models();assert.equal(provider.asked.length,1);
  provider.asked[0].resolve({models:["gpt-5.6"]});assert.deepEqual(await first,{models:["gpt-5.6"]});
  // Kept: given at once, and nothing is read.
  assert.deepEqual(await catalog.models(),{models:["gpt-5.6"]});assert.equal(provider.asked.length,1);
  // Five minutes on, the kept catalog is still given at once; the list is read again behind it, once while that read is on its way.
  clock+=CATALOG_REREAD_MS;
  assert.deepEqual(await catalog.models(),{models:["gpt-5.6"]});assert.equal(provider.asked.length,2,"read again in the background");
  assert.deepEqual(await catalog.models(),{models:["gpt-5.6"]});assert.equal(provider.asked.length,2,"one read again at a time");
  provider.asked[1].resolve({models:["gpt-5.6","gpt-6-new"]});await settled();
  assert.deepEqual(await catalog.models(),{models:["gpt-5.6","gpt-6-new"]},"the list read again is kept");assert.equal(provider.asked.length,2);
  // A list that cannot be read again leaves the kept catalog as it was, and is tried again only five minutes after it was tried.
  clock+=CATALOG_REREAD_MS;await catalog.models();assert.equal(provider.asked.length,3);
  provider.asked[2].reject(new Error("The provider could not be reached."));await settled();
  assert.deepEqual(await catalog.models(),{models:["gpt-5.6","gpt-6-new"]});assert.equal(provider.asked.length,3);
  assert.equal(logged.length,1);assert.match(logged[0],/The provider could not be reached\./);
  clock+=CATALOG_REREAD_MS-1;await catalog.models();assert.equal(provider.asked.length,3);
  clock+=1;await catalog.models();assert.equal(provider.asked.length,4);provider.asked[3].resolve({models:["gpt-5.6","gpt-6-new"]});await settled();
  // A fresh catalog (the send's model is not in the kept one) is read now, and the send waits for it.
  const fresh=catalog.models({fresh:true});assert.equal(provider.asked.length,5);
  provider.asked[4].resolve({models:["gpt-6-newer"]});assert.deepEqual(await fresh,{models:["gpt-6-newer"]});
  // Another provider picked: no catalog is kept for it, so the send waits for its list, and a read that fails is the send's to tell.
  scope="native\0anthropic";const other=catalog.models();assert.equal(provider.asked.length,6);
  provider.asked[5].reject(new Error("Anthropic could not be reached."));await assert.rejects(other,/Anthropic could not be reached\./);
  // A catalog a window's own model list read is kept for the harness and provider it was read for, and given to the next send; one read
  // for a provider that is no longer the one picked (it changed while the list was read) is not kept.
  catalog.keep("native\0anthropic",{models:["claude-6"]});
  assert.deepEqual(await catalog.models(),{models:["claude-6"]});assert.equal(provider.asked.length,6);
  catalog.keep("native\0openai",{models:["gpt-5.6"]});
  assert.deepEqual(await catalog.models(),{models:["claude-6"]},"a catalog read for a provider not picked now is not kept");
  assert.equal(provider.asked.length,6);
});
