import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { nativeProviderBusyWaitMessage } from "../src/agent-relay.mjs";
import { nativeProviderServerFailure, runNativeAgentTurn } from "../src/native-agent-loop.mjs";
import { ProviderManager } from "../src/provider-manager.mjs";

// Meta reports a failure of its own servers inside a stream it had begun (an error event after its 200): server_error, or
// server_shutting_down, which asks for the whole request again. Its stream marks such a failure (serverFailure), so a Native turn
// waits it out over the waits it gives an HTTP 5xx answer, as it does Anthropic's overload, instead of failing after three quick tries.
test("a server shutdown inside Meta's stream is waited out as a failure of Meta's servers, as Anthropic's overload is",async()=>{
  const root=mkdtempSync(join(tmpdir(),"trebell-meta-stream-shutdown-"));let posts=0;
  const shutdown=`data: ${JSON.stringify({type:"response.created",response:{id:"resp_fixture",status:"in_progress",output:[]}})}\n\ndata: ${JSON.stringify({type:"error",code:"server_shutting_down",message:"The server is shutting down."})}\n\n`;
  const manager=new ProviderManager({env:{TREBELL_HOME:root,META_API_KEY:"meta-fixture-key"},fetchFn:async(url,init={})=>{if(String(init.method||"GET").toUpperCase()!=="POST")return Response.json({data:[{id:"muse-spark-1.3"}]});posts++;return new Response(shutdown,{status:200,headers:{"content-type":"text/event-stream"}})}});
  try{
    const events=[];
    await assert.rejects(runNativeAgentTurn({model:"muse-spark-1.3",provider:"meta",messages:[{role:"user",content:"hi"}],retryBaseDelayMs:0,serverRetryDelaysMs:[1,2,3,4],onEvent:event=>events.push(event),providerTurn:request=>manager.turn("meta",request,{streamResponses:true}),executeTool:async()=>""}),error=>{
      assert.equal(error.code,"server_shutting_down");assert.equal(error.serverFailure,true);assert.equal(nativeProviderServerFailure(error),true);return true;
    });
    // The three quick tries, then the four waits for the provider, each said on the turn's retry row.
    assert.equal(posts,7);
    const waits=events.filter(event=>event.name==="native.model.retrying"&&event.data?.waitingForProvider===true).map(event=>event.data);
    assert.deepEqual(waits.map(data=>data.delayMs),[1,2,3,4]);
    assert.equal(nativeProviderBusyWaitMessage("Meta Model API",{...waits[0],delayMs:15_000}),"Meta Model API answered with a server error. Trying again in 15 s.");
    // A refusal inside the stream is not one: it is sent once.
    posts=0;
    const refusal=new ProviderManager({env:{TREBELL_HOME:root,META_API_KEY:"meta-fixture-key"},fetchFn:async(url,init={})=>{if(String(init.method||"GET").toUpperCase()!=="POST")return Response.json({data:[]});posts++;return new Response(`data: ${JSON.stringify({type:"error",code:"content_policy_violation",message:"Blocked."})}\n\n`,{status:200,headers:{"content-type":"text/event-stream"}})}});
    await assert.rejects(runNativeAgentTurn({model:"muse-spark-1.3",provider:"meta",messages:[{role:"user",content:"hi"}],retryBaseDelayMs:0,serverRetryDelaysMs:[1],providerTurn:request=>refusal.turn("meta",request,{streamResponses:true}),executeTool:async()=>""}),/Blocked/);
    assert.equal(posts,1);refusal.close?.();
  }finally{manager.close?.();rmSync(root,{recursive:true,force:true})}
});
