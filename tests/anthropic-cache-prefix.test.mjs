import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { NativeAgentSession } from "../src/native-agent-session.mjs";
import { nativeProviderTurn } from "../src/native-provider-turn.mjs";
import { anthropicManager } from "./anthropic-fixture.mjs";

test("new Native threads on Anthropic share the cached tools and system prompt, and a change of access level keeps the conversation's cache",async()=>{
  const root=mkdtempSync(join(tmpdir(),"trebell-anthropic-cache-prefix-"));
  try{
    const {manager,bodies}=anthropicManager(root);
    const tools=[{type:"namespace",name:"trebell_workspace",description:"Workspace",tools:[{name:"read_file",description:"Read a file",inputSchema:{type:"object",properties:{path:{type:"string"}},required:["path"]}}]}];
    const thread=(permissionMode="supervised")=>new NativeAgentSession({provider:"anthropic",model:"claude-haiku-5-5",tools,permissionMode,initialMessages:[{role:"system",content:"You are Trebell Native."},{role:"developer",content:"Developer guidance"}],providerTurn:request=>nativeProviderTurn(manager,request),executeTool:async()=>""});
    const first=thread(),second=thread();await first.start({model:"claude-haiku-5-5"});await second.start({model:"claude-haiku-5-5"});
    await first.prompt([{type:"text",text:"First thread's message"}]);await second.prompt([{type:"text",text:"Second thread's message"}]);
    // The system prompt ends in a breakpoint of its own, besides the automatic one: a new thread reads the shared prefix from the cache.
    for(const body of bodies){
      assert.deepEqual(body.system,[{type:"text",text:"You are Trebell Native.\n\nDeveloper guidance",cache_control:{type:"ephemeral"}}]);
      assert.deepEqual(body.cache_control,{type:"ephemeral"});
    }
    assert.equal(JSON.stringify([bodies[0].tools,bodies[0].system]),JSON.stringify([bodies[1].tools,bodies[1].system]));
    // An access level changed between two messages: its note goes with the next message, the system prompt and the history before stay.
    first.setPermissionMode("full");await first.prompt([{type:"text",text:"Now with full access"}]);
    const before=bodies[0],after=bodies.at(-1);
    assert.deepEqual(after.system,before.system);
    assert.equal(JSON.stringify(after.messages.slice(0,before.messages.length)),JSON.stringify(before.messages));
    assert.match(after.messages.at(-1).content[0].text,/^Note from Trebell, the app running this session \(not a message from the person\):\n\nPermission profile changed from supervised to full\./);
    assert.equal(after.messages.at(-1).content.at(-1).text,"Now with full access");
  }finally{rmSync(root,{recursive:true,force:true})}
});
