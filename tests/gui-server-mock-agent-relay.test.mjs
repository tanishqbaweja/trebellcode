import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { WebSocket } from "ws";
import { createGuiServer } from "../src/gui-server.mjs";

// The new UI's e2e environment runs Trebell's GUI server in mock mode (ui-next/playwright.config.mjs), which attached no agent relay, so
// nothing answered the page's agent socket: its handshake hung until the window gave the socket up after 12 s, and it tried again every
// few seconds (DECISIONS, U1-8's repair question). A mock server asked for its agent relay (TREBELL_GUI_MOCK_AGENT_RELAY=1, which that
// config sets) attaches it with the mock Native provider, which reaches no network, so a page on the server's own origin opens the
// socket and says hello. A mock server not asked for it attaches none, as before: the classic UI's e2e server is unchanged.

async function freePort(){const server=createServer();await new Promise((resolve,reject)=>server.listen(0,"127.0.0.1",resolve).once("error",reject));const port=server.address().port;await new Promise(resolve=>server.close(resolve));return port}
const testEnv=(home,extra={})=>({...process.env,TREBELL_HOME:join(home,"trebell"),TREBELL_HISTORY_DISABLE_CLAUDE:"1",OPENAI_API_KEY:"",ANTHROPIC_API_KEY:"",GEMINI_API_KEY:"",GOOGLE_API_KEY:"",XAI_API_KEY:"",META_API_KEY:"",...extra});
// Nothing here may reach the network: a request that tried fails instead of going out.
const noNetwork=async input=>{throw new Error("This test reaches no network: "+String(input?.url||input))};

async function startServer(t,extraEnv){
  const home=await mkdtemp(join(tmpdir(),"trebell-mock-agent-relay-"));
  const [port,appPort]=await Promise.all([freePort(),freePort()]);
  const gui=await createGuiServer({port,appPort,mock:true,fetchFn:noNetwork,env:testEnv(home,extraEnv)});
  t.after(async()=>{await gui.close();await rm(home,{recursive:true,force:true,maxRetries:30,retryDelay:100})});
  return port;
}

/**
 * Opens the agent socket as the new UI's page on the server's own origin does, and says initialize, trebell/hello and initialized, each
 * after the answer before it (WIRE-SOCKET-01). Resolves with the answers, or with null when the socket is not open within waitMs.
 */
function handshake(port,waitMs){
  return new Promise((resolve,reject)=>{
    const socket=new WebSocket(`ws://127.0.0.1:${port}/api/agent/ws`,{headers:{origin:`http://127.0.0.1:${port}`}});
    const waiting=new Map();let next=1;
    // A socket given up on is settled first: ending a handshake under way makes the client report an error, which then changes nothing.
    const timer=setTimeout(()=>{resolve(null);socket.terminate()},waitMs);
    const ask=(method,params)=>new Promise((done,fail)=>{const id=next++;waiting.set(id,{done,fail});socket.send(JSON.stringify({id,method,params}))});
    socket.on("message",raw=>{const message=JSON.parse(String(raw));const held=waiting.get(message.id);if(!held)return;waiting.delete(message.id);if(message.error)held.fail(Object.assign(new Error(message.error.message),{code:message.error.code}));else held.done(message.result)});
    socket.on("error",error=>{clearTimeout(timer);reject(error)});
    socket.once("open",async()=>{
      try{
        const initialized=await ask("initialize",{clientInfo:{name:"trebell-code-next",title:"Trebell Code",version:"0.0.0-test"},capabilities:{experimentalApi:true}});
        const hello=await ask("trebell/hello",{protocol:1,accepts:["timeline","streamIdentity","segments","phases","submit","threadFeed","itemRead","toolAccess","harnesses","jobs","connections","usage"],answers:[]});
        socket.send(JSON.stringify({method:"initialized",params:{}}));
        const listed=await ask("thread/list",{limit:200,sortKey:"updated_at",sortDirection:"desc"});
        clearTimeout(timer);socket.close();resolve({initialized,hello,listed});
      }catch(error){clearTimeout(timer);socket.close();reject(error)}
    });
  });
}

test("a mock GUI server asked for its agent relay answers the new UI's agent socket on its own origin: initialize, the hello with the agent socket's features, and thread/list",{timeout:60_000},async t=>{
  const port=await startServer(t,{TREBELL_GUI_MOCK_AGENT_RELAY:"1"});
  const answers=await handshake(port,10_000);
  assert.ok(answers,"the agent socket opened and answered its handshake within 10 s");
  assert.equal(answers.hello.protocol,1);
  for(const feature of ["timeline","streamIdentity","segments","phases","submit","itemRead"])assert.ok(answers.hello.features.includes(feature),`the hello switches ${feature} on`);
  assert.deepEqual(answers.listed.data,[],"an empty Trebell home lists no thread");
});

test("a mock GUI server not asked for its agent relay attaches none, as before, so the classic UI's e2e server is unchanged",{timeout:60_000},async t=>{
  const port=await startServer(t,{TREBELL_GUI_MOCK_AGENT_RELAY:""});
  assert.equal(await handshake(port,1_500),null,"nothing answers the agent socket's handshake");
});
