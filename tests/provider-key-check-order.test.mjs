import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { ProviderManager } from "../src/provider-manager.mjs";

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
    assert.equal(refusal,"HTTP 401: Unauthorized. The key was not saved. The earlier key stays in use.");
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
