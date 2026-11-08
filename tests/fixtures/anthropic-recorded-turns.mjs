// Recorded-shape Anthropic Messages API replies and a provider manager that answers each request with the next one, for tests that
// run Native's real loop, provider manager and Anthropic adapter with no live call. Every sent body is kept, parsed.
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { ProviderManager } from "../../src/provider-manager.mjs";
import { TREBELL_NOTE_LEAD } from "../../src/anthropic-chat-adapter.mjs";

export const TOOLS=[{type:"namespace",name:"trebell_terminal",description:"Terminal",tools:[{name:"run",description:"Run a command.",parameters:{type:"object",properties:{command:{type:"string"},args:{type:"array",items:{type:"string"}}},required:["command"]}}]}];
export const SYSTEM="You are Trebell Native.";
export const usage={input_tokens:12,cache_creation_input_tokens:0,cache_read_input_tokens:9000,output_tokens:40};
export const message=(content,stop_reason,extra={})=>({id:"msg_"+Math.random().toString(36).slice(2),type:"message",role:"assistant",model:"claude-opus-5-5",content,stop_reason,usage,...extra});
export const runCall=(id,command)=>({type:"tool_use",id,name:"trebell_terminal__run",input:{command,args:[]}});
export const sse=events=>new Response(events.map(event=>`event: ${event.type}\ndata: ${JSON.stringify(event)}\n\n`).join(""),{headers:{"content-type":"text/event-stream"}});

export function withRoot(run){
  const root=mkdtempSync(join(tmpdir(),"trebell-anthropic-turns-"));
  return Promise.resolve().then(()=>run(root)).finally(()=>rmSync(root,{recursive:true,force:true}));
}

// replies: what each request gets, in order (a Messages API body, or a Response for a stream).
export function anthropicManager(root,replies){
  const bodies=[];
  const manager=new ProviderManager({env:{TREBELL_HOME:root},fetchFn:async(_url,init={})=>{
    bodies.push(JSON.parse(String(init.body||"{}")));
    const reply=replies[bodies.length-1];
    if(!reply)throw new Error("unexpected request "+bodies.length);
    return reply instanceof Response?reply:Response.json(reply);
  }});
  manager.setKey("anthropic","an-key");
  return {manager,bodies};
}

export function assertEndsWithUser(bodies){
  for(const [index,body] of bodies.entries())assert.equal(body.messages.at(-1)?.role,"user","request "+(index+1)+" ends with a user message");
}

// A request's system text: Native's requests to Anthropic send it as one text block ending in a cache breakpoint of its own.
export const systemText=body=>Array.isArray(body.system)?body.system.map(block=>block.text).join(""):body.system;

// The Trebell notes in a request's last message, without their first line.
export const noteText=body=>body.messages.at(-1).content.filter(block=>block.type==="text"&&block.text.startsWith(TREBELL_NOTE_LEAD)).map(block=>block.text.slice(TREBELL_NOTE_LEAD.length+2));
