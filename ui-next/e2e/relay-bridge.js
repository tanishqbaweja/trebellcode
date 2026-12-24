import { WebSocket } from "ws";
import { NATIVE_REPLY_STREAM } from "../../src/native-agent-session.mjs";
import { RELAY_CATALOG, startRelayHarness } from "../../ui/e2e/relay-history-harness.js";

// The new UI's page on Trebell's real relay (src/agent-relay.mjs), with Trebell Native's provider scripted call by call: the relay of the
// classic e2e's relay harness (ui/e2e/relay-history-harness.js), its threads in one project at the harness's repository. The page loads
// from the e2e's GUI server and opens its agent socket on its own origin, as it always does; page.routeWebSocket hands each of the page's
// sockets to a socket of its own on the relay, message for message both ways, so a drop is the page's socket closing and the relay sees
// that window go, as it would. The page's model list is Trebell Native's one model, the list the relay's submit checks a send against.

/** The model list the page reads (GET /api/models), as the GUI server answers it with Trebell Native the active harness. */
export const NATIVE_CATALOG={...RELAY_CATALOG,provider:"agentrouter",agentRuntime:"native",ready:true,defaultModel:"gpt-5.6",error:null};

/**
 * Starts the relay with its provider scripted: each provider call takes the next step pushed on script, a function of the request and
 * the call's stream hook (the provider's text and reasoning as they come, as the provider manager's stream sink calls it), which returns
 * the call's reply, {text, toolCalls}; a call with no step left answers with plain text. submit: the submit's services in place of the
 * harness's.
 */
export async function startScriptedRelay({submit={}}={}){
  const script=[];
  const step=request=>{
    const next=script.shift();
    const hook=request[NATIVE_REPLY_STREAM];
    return next?next(request,typeof hook==="function"?hook:()=>{}):{text:"The fixture has no more steps."};
  };
  const harness=await startRelayHarness({replies:Array.from({length:60},()=>step),submit});
  return {harness,script};
}

/** Streams a reply's text piece by piece through the call's hook, a pause between pieces, as a provider's stream comes. */
export async function streamText(hook,pieces,pauseMs=120){
  for(const piece of pieces){hook({type:"text",delta:piece});await new Promise(resolve=>setTimeout(resolve,pauseMs))}
}

/**
 * A point in a scripted call that the test opens: the call says it got there (reached) and waits until the test lets it go, or until the
 * call is aborted (a Stop, or the relay closing), so a test that fails before it opens the gate still lets the relay close. A call
 * aborted before it reached the gate (a Stop while it streamed) goes on no further either.
 */
export function gate(){
  let reach,go;const reached=new Promise(resolve=>{reach=resolve}),going=new Promise(resolve=>{go=resolve});
  const untilAborted=request=>new Promise((_resolve,reject)=>{
    const signal=request?.signal;if(!signal)return;
    const abort=()=>reject(Object.assign(new Error("aborted"),{name:"AbortError"}));
    if(signal.aborted)abort();else signal.addEventListener("abort",abort,{once:true});
  });
  return {reached,go,at:request=>{reach();return Promise.race([going,untilAborted(request)])}};
}

/** Trebell Native's read of a file in the repository, as a provider calls it. */
export const readFileCall=(id,path)=>({id,namespace:"trebell_workspace",name:"read_file",arguments:JSON.stringify({path})});

/**
 * Hands the page's agent socket to the relay: each socket the page opens gets one of its own on the relay. Returns the links, each
 * page socket with its relay socket, the messages the page sent on it and those the relay sent the page, and drop(), which closes the
 * page's newest socket as a lost connection does (its relay socket closes with it); down() drops it and refuses the page's next ones, as
 * a server that is gone does, until up(). hold(matches) keeps the relay's answers to the page's requests that match (answers), until its
 * release() gives them to the page. answer: given each request the page sends, the answer
 * the page gets in the relay's place ({result} or {error}), or null to hand the request to the relay, as a server that fails one read does.
 */
export async function bridgeToRelay(page,harness,{answer=null}={}){
  const links=[],holds=[];let refusing=false;
  await page.routeWebSocket(/\/api\/agent\/ws$/,ws=>{
    if(refusing){ws.close().catch(()=>{});return}
    const upstream=new WebSocket(harness.wsUrl),waiting=[],link={ws,upstream,sent:[],received:[],closed:false};
    links.push(link);
    upstream.on("open",()=>{for(const message of waiting.splice(0))upstream.send(message)});
    upstream.on("message",data=>{
      if(link.closed)return;
      let came=null;try{came=JSON.parse(String(data));link.received.push(came)}catch{}
      const send=()=>{try{ws.send(String(data))}catch{}};
      const held=came&&!came.method?holds.find(hold=>hold.waiting.delete(came.id)):null;
      if(held){held.answers.push(came);held.sends.push(send);return}
      send();
    });
    upstream.on("close",()=>{if(link.closed)return;link.closed=true;ws.close().catch(()=>{})});
    upstream.on("error",()=>{});
    ws.onMessage(message=>{
      const text=String(message);
      let sent=null;
      try{sent=JSON.parse(text);link.sent.push(sent)}catch{}
      if(sent?.method&&sent.id!==undefined)holds.find(hold=>!hold.released&&hold.matches(sent))?.waiting.add(sent.id);
      const given=answer&&sent&&sent.id!==undefined&&typeof sent.method==="string"?answer(sent):null;
      if(given){ws.send(JSON.stringify({id:sent.id,...given}));return}
      if(upstream.readyState===WebSocket.OPEN)upstream.send(text);else waiting.push(text);
    });
    ws.onClose(()=>{link.closed=true;try{upstream.close()}catch{}});
  });
  return {
    links,
    /** Every message of a method the page sent, on any of its sockets, in order. */
    sent:method=>links.flatMap(link=>link.sent).filter(message=>message.method===method),
    /** Every request the relay sent the page (a message with both an id and a method), on any of its sockets, in order. */
    requests:()=>links.flatMap(link=>link.received).filter(message=>message.id!==undefined&&typeof message.method==="string"),
    async drop(){
      const link=links.at(-1);if(!link||link.closed)return;
      link.closed=true;try{link.upstream.close()}catch{}
      await link.ws.close();
    },
    async down(){refusing=true;await this.drop()},
    up(){refusing=false},
    hold(matches){
      const hold={matches,waiting:new Set(),answers:[],sends:[],released:false,release(){hold.released=true;hold.waiting.clear();for(const send of hold.sends.splice(0))send()}};
      holds.push(hold);return hold;
    },
  };
}

/** The scripted relay runs Native, so the page's active harness and its model list must agree. */
export async function routeNativeModels(page,catalog=NATIVE_CATALOG){
  await page.route(/\/api\/bootstrap$/,route=>route.fulfill({json:{agentRuntime:"native",agentRuntimeReady:true,provider:catalog.provider,providerReady:true}}));
  await page.route(/\/api\/models(\?|$)/,route=>route.fulfill({status:200,contentType:"application/json",body:JSON.stringify(catalog)}));
}
