import { TREBELL_USER_AGENT } from "./version.mjs";
import { WebSocket, WebSocketServer } from "ws";

// How long a routed app-server (a thread's) has to open its connection and to answer its initialize.
const ROUTED_WAIT_MS=12_000;
export const UNANSWERED_APP_SERVER=`The Codex app-server for this thread did not answer within ${ROUTED_WAIT_MS/1000} seconds, so Trebell stopped it. Try again: Trebell starts a new one.`;
// The same, for one the server leaves running while another thread's turn goes on there (retireTarget answers false).
export const UNANSWERED_BUSY_APP_SERVER=`The Codex app-server for this thread did not answer within ${ROUTED_WAIT_MS/1000} seconds. A turn still runs on it, so Trebell stops it once that turn has ended. Try again then.`;
// The error of a routed app-server that did not answer in time (unanswered), which alone retires it.
const unansweredError=()=>Object.assign(new Error(UNANSWERED_APP_SERVER),{unanswered:true});

// Trebell's own params (_trebellThreadId, which routes the message, _trebellPermissionMode) are for the server's hooks, never for Codex.
function forCodex(message){
  const params=message?.params;
  if(!params||typeof params!=="object"||Array.isArray(params)||!Object.keys(params).some(key=>key.startsWith("_trebell")))return message;
  const {params:_,...rest}=message,kept=Object.fromEntries(Object.entries(params).filter(([key])=>!key.startsWith("_trebell")));
  return Object.keys(kept).length?{...rest,params:kept}:rest;
}

export async function probeCodexReady(port, fetchImpl = fetch) {
  try {
    const response = await fetchImpl(`http://127.0.0.1:${port}/readyz`, {
      signal: AbortSignal.timeout(900),
    });
    return response.ok;
  } catch {
    return false;
  }
}

export async function waitForCodexReady(port, timeoutMs = 15000, fetchImpl = fetch) {
  const started = Date.now();
  while (Date.now() - started < timeoutMs) {
    if (await probeCodexReady(port, fetchImpl)) return true;
    await new Promise(resolve => setTimeout(resolve, 150));
  }
  return false;
}

export function attachCodexRelay(httpServer, {
  targetUrl,
  resolveTarget = null,
  handleRequest = null,
  handleServerRequest = null,
  transformClientMessage = null,
  windowsChanged = () => {},
  // Synchronous (request, {targetKey, targetUrl}) => request: a request's last form, for the app-server it goes to.
  transformForTarget = null,
  // Synchronous (request, answer, {targetKey, targetUrl}) => request | null: how to ask an app-server once more that did not take the request
  // as it was. It goes again under its id, and only the second answer comes back.
  requestAgain = null,
  // Synchronous (message, {targetKey, targetUrl, requestUpstream, connected}) => message: rewrites a Codex notification before the
  // renderer gets it, so notifications keep their order. false keeps it from the renderer (a goal Trebell is still writing).
  // connected() says whether the renderer is still there: a request made for it later, once it has gone, opens a connection no one
  // closes. handleRequest gets requestUpstream and connected the same way.
  transformServerMessage = null,
  // Synchronous (message, {targetKey}) => message: rewrites a Codex request the renderer is to answer before it gets it.
  transformServerRequest = null,
  // (message, {targetKey, targetUrl}) => void: a Codex request that handleServerRequest left to the renderer, as it goes to the renderer
  // (the request as Codex sent it). One that handleServerRequest answered never comes here: no person was asked it.
  onServerRequestAsked = () => {},
  // (message, {method, params, targetKey}) => void: the renderer's answer to a Codex request, as it goes back to Codex. params are
  // the request's, the object handleServerRequest got.
  onServerRequestAnswered = () => {},
  // Synchronous (message, {requestMethod, requestParams, targetKey}) => message: rewrites the answer to a request the renderer sent
  // before the renderer gets it.
  transformServerResponse = null,
  // ({key, url}) => whether requests for that target still go to that URL: a routed connection that closes while they do lost a
  // process that died, not one that was released.
  targetLive = () => false,
  // (url, {key, url}) => the token the app-server at that address takes (codex --ws-auth), sent as Authorization: Bearer <token> when
  // the relay connects to it, or null for one that takes none. The route names the pool entry the connection is for (its key).
  upstreamToken = () => null,
  // ({key, url, threadId, since}) => whether it stopped it: a routed app-server (a thread's) whose connection never opened, or that never
  // answered its initialize, in time is hung. The relay drops its connection, and the server stops using it, so the next request starts
  // a fresh one, unless another thread's turn that is seen to go on runs there (false): then it stops once that turn has ended. threadId
  // is the thread of the request the connection was opened for, and since is when it began to wait.
  retireTarget = () => true,
  path = "/api/codex/ws",
  enabled = () => true,
  authorize = () => true,
  log = () => {},
  onClientMessage = () => {},
  onServerMessage = () => {},
  // (threadId) => void: a window of the server's own closed, and no window follows that thread any more.
  onUnfollowed = () => {},
} = {}) {
  const wss = new WebSocketServer({ noServer: true });
  const clients = new Set();
  // The window whose turn/start each thread took last, and the window that runs each call of a window's tool, by app-server and request.
  const turnSenders=new Map(),toolCalls=new Map();
  const keepNewest=(map,key,value,limit)=>{map.delete(key);map.set(key,value);if(map.size>limit)map.delete(map.keys().next().value)};
  // The windows whose connection to the thread's app-server gets its notifications: those that started or resumed it there and have not let
  // it go.
  const followersOf=threadId=>[...clients].filter(context=>[...context.upstreams.values()].some(record=>record.follows.has(threadId)));
  // Codex sends a call of a window's tool to every connection that follows the thread. Two that ran it would click or type twice, so
  // one does: the window that sent the thread's turn while it follows the thread, else the first the call reaches.
  function runsToolCall(context,record,message){
    // A window on its way out would take the call along with it.
    if(context.closed)return false;
    const key=[record.key,record.url,message.id].join("\0"),threadId=String(message.params?.threadId||"");
    let runner=toolCalls.get(key);
    if(!runner){
      const sender=turnSenders.get(threadId);
      if(sender&&sender!==context&&!sender.closed&&sender.upstreams.get(record.key)?.follows.has(threadId))return false;
      runner=context;keepNewest(toolCalls,key,runner,500);
    }
    return runner===context;
  }

  function errorPayload(error, fallbackCode=-32000) {
    if(error?.error&&typeof error.error==="object") return error.error;
    return {code:Number(error?.code)||fallbackCode,message:error?.message||String(error||"Codex relay request failed")};
  }

  // One window: a socket that opened, or the server's own (own: the initialize params its connections open with, see connect).
  function serveWindow(browserSocket,request,own=null){
    const context={
      browserSocket,
      upstreams:new Map(),
      serverRequestRoutes:new Map(),
      own:Boolean(own),
      // The server's own window has no handshake of its own to send. Each connection it needs opens as a routed one does, with these.
      initializeParams:own?.initialize??null,
      initialized:Boolean(own),
      primaryKey:own?"":null,
      nextServerRequestId:1,
      clientChain:Promise.resolve(),
      // The browser's requests not answered yet, by id ({method, params}): from the moment the relay reads one until its answer goes
      // back, or the connection that carried it closes (requestsInProgress).
      inProgress:new Map(),
      closed:false,
      // What the server keeps of this window for as long as its socket is open, which handleRequest gets as window: the window's
      // hello among it (src/window-hello.mjs), since each socket keeps its own (WIRE-HELLO-02).
      window:{},
    };
    clients.add(context);

    const sendBrowser=(value,{binary=false}={})=>{
      if(value&&typeof value==="object"&&!Buffer.isBuffer(value)&&Object.prototype.hasOwnProperty.call(value,"id")&&!value.method)context.inProgress.delete(value.id);
      if(browserSocket.readyState!==WebSocket.OPEN)return;
      if(browserSocket.deliver){browserSocket.deliver(value);return}
      browserSocket.send(typeof value==="string"||Buffer.isBuffer(value)?value:JSON.stringify(value),{binary});
    };
    const baseTarget=async(message=null)=>{
      const resolved=typeof targetUrl==="function"?await targetUrl(message,context):targetUrl;
      return {key:"default",url:resolved};
    };
    // A routed target names the thread of the message it is for (threadId), which a connection opened for it tells retireTarget.
    const routeFor=async(message=null)=>{
      const routed=resolveTarget?await resolveTarget(message,{request,url:new URL(request.url||"/","http://127.0.0.1"),primaryKey:context.primaryKey}):null;
      const threadId=String(message?.params?.threadId||message?.params?._trebellThreadId||"")||null;
      if(typeof routed==="string")return {key:routed,url:routed,threadId};
      if(routed?.url)return {key:String(routed.key||routed.url),url:String(routed.url),threadId};
      return baseTarget(message);
    };
    const closeClient=(code=1000,reason="")=>{
      if(context.closed)return;context.closed=true;clients.delete(context);if(!context.own)windowsChanged();
      const left=new Set();
      for(const record of context.upstreams.values()){
        for(const threadId of record.follows)left.add(threadId);
        for(const pending of record.internalPending.values()){clearTimeout(pending.timer);pending.reject(new Error("Codex relay disconnected"))}
        record.internalPending.clear();
        if(record.socket.readyState===WebSocket.OPEN||record.socket.readyState===WebSocket.CONNECTING)try{record.socket.close(code,reason.slice(0,120))}catch{}
      }
      context.upstreams.clear();context.serverRequestRoutes.clear();
      for(const [threadId,sender] of turnSenders)if(sender===context)turnSenders.delete(threadId);
      if(browserSocket.readyState===WebSocket.OPEN||browserSocket.readyState===WebSocket.CONNECTING)try{browserSocket.close(code,reason.slice(0,120))}catch{}
      if(context.own)for(const threadId of left)if(!followersOf(threadId).length)try{onUnfollowed(threadId)}catch(error){log("Codex release hook failed: "+error.message)}
    };
    const initializeSecondary=async record=>{
      if(!context.initializeParams||record.initialized)return;
      const id=`trebell-relay-init-${record.key}-${Date.now()}-${Math.random().toString(36).slice(2,8)}`;
      const result=new Promise((resolve,reject)=>{
        const timer=setTimeout(()=>{record.internalPending.delete(id);reject(unansweredError())},ROUTED_WAIT_MS);
        record.internalPending.set(id,{resolve,reject,timer});
      });
      record.socket.send(JSON.stringify({id,method:"initialize",params:context.initializeParams}));
      await result;
      if(context.initialized)record.socket.send(JSON.stringify({method:"initialized",params:{}}));
      record.initialized=true;
    };
    // A routed connection that failed to open or to initialize goes (dropped: its close is no death of the app-server), and the next
    // request opens a fresh one: kept, uninitialized, its thread failed at every request until Trebell restarted. Only an app-server
    // that never answered (the open or the initialize timed out: unanswered) is hung, and the server retires it (retireTarget), so the
    // next request for its thread starts a fresh one, unless another thread's turn goes on there. A failed open or an initialize answered
    // with an error retired it too, and ended the turns other threads ran there. Answers the error for the requests waiting on the
    // connection.
    const drop=(record,error)=>{
      if(context.upstreams.get(record.key)===record)context.upstreams.delete(record.key);
      record.dropped=true;let said=error;
      if(error?.unanswered){
        let stopped=true;try{stopped=retireTarget({key:record.key,url:record.url,threadId:record.threadId,since:record.since})!==false}catch(failure){log("Codex retire hook failed: "+failure.message)}
        log(`Codex app-server ${record.key} did not answer; ${stopped?"Trebell stopped it":"a turn still runs on it"}`);
        if(!stopped)said=Object.assign(new Error(UNANSWERED_BUSY_APP_SERVER),{unanswered:true});
      }
      // The browser's requests already sent on that connection get their answer: none will come from it.
      for(const id of record.forwardedRequests.keys())sendBrowser({id,error:{code:-32000,message:said?.message||String(said||"Codex app-server is unavailable")}});
      record.forwardedRequests.clear();
      try{record.socket.terminate()}catch{}
      return said;
    };
    const routed=record=>context.primaryKey!==null&&record.key!==context.primaryKey;
    const forTarget=(message,record)=>{
      if(!transformForTarget||!message?.method)return message;
      try{return transformForTarget(message,{targetKey:record.key,targetUrl:record.url})||message}catch(error){log("Codex request hook failed: "+error.message);return message}
    };
    // What the connection follows, before a hook asks (followersOf): an answer that starts, resumes or forks a thread follows it.
    const noteFollows=(record,message,asked)=>{
      const ended=["thread/closed","thread/deleted"].includes(message.method)?message.params?.threadId:asked?.method==="thread/unsubscribe"&&!message.error?asked.params?.threadId:null;
      if(ended)record.follows.delete(String(ended));
      const followed=["thread/start","thread/resume","thread/fork"].includes(asked?.method)&&!message.error?message.result?.thread?.id??asked.params?.threadId:null;
      if(followed)record.follows.add(String(followed));
    };
    const ensureUpstream=async route=>{
      if(!route?.url)throw new Error("Codex app-server target URL is unavailable");
      let record=context.upstreams.get(route.key);
      if(record&&record.url!==route.url){
        try{record.socket.terminate()}catch{}context.upstreams.delete(route.key);record=null;
      }
      if(record){await record.usable;return record}
      const token=upstreamToken(route.url,route);
      const upstream=new WebSocket(route.url,{headers:{"User-Agent":TREBELL_USER_AGENT,"x-trebell-client":TREBELL_USER_AGENT,...(token?{Authorization:`Bearer ${token}`}:{})}});
      record={key:route.key,url:route.url,threadId:route.threadId||null,since:Date.now(),socket:upstream,internalPending:new Map(),forwardedRequests:new Map(),autoHandledRequests:new Set(),follows:new Set(),initialized:false,ready:null};
      context.upstreams.set(route.key,record);
      record.ready=new Promise((resolve,reject)=>{
        const timer=setTimeout(()=>reject(unansweredError()),ROUTED_WAIT_MS);
        upstream.once("open",()=>{clearTimeout(timer);record.opened=true;resolve()});
        upstream.once("error",error=>{clearTimeout(timer);reject(error)});
      });
      upstream.on("message",async(data,isBinary)=>{
        if(isBinary){sendBrowser(data,{binary:true});return}
        let message;try{message=JSON.parse(String(data))}catch{sendBrowser(data);return}
        const pending=record.internalPending.get(message.id);
        if(!message.method&&requestAgain){
          const sent=pending??record.forwardedRequests.get(message.id);let next=null;
          if(sent?.request&&!sent.again)try{next=requestAgain(sent.request,message,{targetKey:record.key,targetUrl:record.url})}catch(error){log("Codex request hook failed: "+error.message)}
          if(next){sent.again=true;sent.request=next;record.socket.send(JSON.stringify(forCodex(next)));return}
        }
        if(pending&&!message.method){
          record.internalPending.delete(message.id);clearTimeout(pending.timer);
          if(message.error)pending.reject(Object.assign(new Error(message.error.message||"Codex initialization failed"),{error:message.error}));else pending.resolve(message.result);
          return;
        }
        const requestMeta=Object.prototype.hasOwnProperty.call(message,"id")&&!message.method?record.forwardedRequests.get(message.id)||null:null;
        if(requestMeta)record.forwardedRequests.delete(message.id);
        noteFollows(record,message,requestMeta);
        try{onServerMessage(message,{targetKey:record.key,targetUrl:record.url,requestMethod:requestMeta?.method||null,requestParams:requestMeta?.params||null})}catch{}
        if(Object.prototype.hasOwnProperty.call(message,"id")&&message.method){
          if(message.method==="item/tool/call"&&!runsToolCall(context,record,message))return;
          // Codex can settle a request while the server still looks at it, so its place is kept from the start (settled: Codex's word that
          // came first).
          const relayId=`trebell-server-${context.nextServerRequestId++}`,place={record,originalId:message.id,method:message.method,params:message.params,asked:false,settled:null};
          context.serverRequestRoutes.set(relayId,place);
          if(handleServerRequest){
            try{
              const handled=await handleServerRequest(message,{request,targetKey:record.key,targetUrl:record.url});
              if(handled?.handled){
                if(!place.settled)record.autoHandledRequests.add(message.id);
                while(record.autoHandledRequests.size>500)record.autoHandledRequests.delete(record.autoHandledRequests.values().next().value);
                context.serverRequestRoutes.delete(relayId);const reply={id:message.id};
                if(handled.error)reply.error=handled.error;else reply.result=handled.result??null;
                record.socket.send(JSON.stringify(reply));
                return;
              }
            }catch(error){log("Codex server-request hook failed; using renderer confirmation: "+error.message)}
          }
          // One that is over never shows a card, which nothing would take down again. A question that did not hold its turn is still asked.
          if(place.settled&&message.params?.isBlocking!==false){context.serverRequestRoutes.delete(relayId);return}
          let asked=message;
          if(transformServerRequest)try{asked=transformServerRequest(message,{targetKey:record.key})||message}catch(error){log("Codex request hook failed: "+error.message)}
          try{onServerRequestAsked(message,{targetKey:record.key,targetUrl:record.url})}catch(error){log("Codex request hook failed: "+error.message)}
          sendBrowser({...asked,id:relayId});place.asked=true;
          if(place.settled){context.serverRequestRoutes.delete(relayId);sendBrowser(place.settled)}
          return;
        }
        if(message?.method==="serverRequest/resolved"&&message.params&&Object.prototype.hasOwnProperty.call(message.params,"requestId")){
          if(record.autoHandledRequests.has(message.params.requestId)){record.autoHandledRequests.delete(message.params.requestId);return}
          const route=[...context.serverRequestRoutes.entries()].find(([,value])=>value.record===record&&value.originalId===message.params.requestId);
          if(route){
            const [relayId,place]=route,settled={...message,params:{...message.params,requestId:relayId}};
            if(!place.asked){place.settled=settled;return}
            context.serverRequestRoutes.delete(relayId);sendBrowser(settled);return;
          }
        }
        if(transformServerMessage&&message?.method&&!Object.prototype.hasOwnProperty.call(message,"id")){
          try{const next=transformServerMessage(message,{targetKey:record.key,targetUrl:record.url,requestUpstream,connected:()=>!context.closed});if(next===false)return;message=next||message}
          catch(error){log("Codex notification hook failed: "+error.message)}
        }
        if(transformServerResponse&&requestMeta){
          try{message=transformServerResponse(message,{requestMethod:requestMeta.method,requestParams:requestMeta.params,targetKey:record.key})||message}
          catch(error){log("Codex answer hook failed: "+error.message)}
        }
        sendBrowser(message);
      });
      upstream.on("close",(code,reason)=>{
        // A connection that replaced this one (retire, or a target that moved) keeps its place.
        if(context.upstreams.get(record.key)===record)context.upstreams.delete(record.key);
        for(const id of record.forwardedRequests.keys())context.inProgress.delete(id);
        for(const pending of record.internalPending.values()){clearTimeout(pending.timer);pending.reject(new Error("Codex app-server disconnected"))}
        record.internalPending.clear();
        // A connection that died has no close frame (1005, 1006 or 1015), and no close frame may carry those codes: ws throws for them,
        // which left the browser's socket open with nothing behind it. The browser is told 1011 instead.
        const sendable=(code>=1000&&code<=1014&&![1004,1005,1006].includes(code))||(code>=3000&&code<=4999);
        // A thread's own app-server that died (its target is still where the thread's requests go, so nothing released it) is told
        // the same way: the browser connects again and resumes the thread shown, which starts that app-server again and loads the
        // thread on it. A connection that never opened fails only
        // the request it was made for.
        if(!record.dropped&&(record.key===context.primaryKey||record.opened&&(context.own||targetLive(record)))&&!context.closed)closeClient(sendable?code:1011,String(reason||"codex disconnected"));
      });
      upstream.on("error",error=>{log(`codex websocket error (${record.key}): ${error.message}`)});
      // usable: the connection opened and, routed, initialized; a request that comes meanwhile waits for both.
      record.usable=(async()=>{
        try{
          await record.ready;
          if(routed(record))await initializeSecondary(record);
        }catch(error){
          throw routed(record)?drop(record,error):error;
        }
      })();
      record.usable.catch(()=>{});
      await record.usable;
      return record;
    };
    // A request of the relay's own to the app-server: sendUpstream settles once it has gone, with its answer to wait for apart
    // ({answer}), so a handleRequest in the window's queue holds that queue only until the request is sent; requestUpstream settles with
    // the answer.
    const sendUpstream=async(method,params={},options={})=>{
      const routeMessage=options.routeMessage||{method,params};
      const route=await routeFor(routeMessage),record=await ensureUpstream(route);
      const id=`trebell-internal-${record.key}-${Date.now()}-${Math.random().toString(36).slice(2,8)}`;
      const result=new Promise((resolve,reject)=>{
        const timeoutMs=Math.max(1000,Math.min(10*60_000,Number(options.timeoutMs)||60_000));
        const timer=setTimeout(()=>{record.internalPending.delete(id);reject(new Error(`${method} timed out`))},timeoutMs);
        record.internalPending.set(id,{resolve,reject,timer});
      });
      let outbound={id,method};if(params&&typeof params==="object"&&Object.keys(params).length)outbound.params=params;
      if(transformClientMessage){
        const transformed=await transformClientMessage(outbound,{request,primaryKey:context.primaryKey,resolveTarget:routeFor,internal:true});
        if(transformed)outbound=transformed;
      }
      outbound=forTarget(outbound,record);const waits=record.internalPending.get(id);if(waits)waits.request=outbound;
      record.socket.send(JSON.stringify(forCodex(outbound)));
      return {answer:result};
    };
    const requestUpstream=async(method,params={},options={})=>(await sendUpstream(method,params,options)).answer;
    const forward=async(message,raw,isBinary=false)=>{
      if(isBinary){const record=await ensureUpstream(await baseTarget());record.socket.send(raw,{binary:true});return}
      if(message&&Object.prototype.hasOwnProperty.call(message,"id")&&!message.method){
        const routed=context.serverRequestRoutes.get(message.id);
        if(routed){
          context.serverRequestRoutes.delete(message.id);const restored={...message,id:routed.originalId};
          try{onServerRequestAnswered(restored,{method:routed.method,params:routed.params,targetKey:routed.record.key})}catch(error){log("Codex request answer hook failed: "+error.message)}
          routed.record.socket.send(JSON.stringify(restored));return;
        }
      }
      if(message?.method&&transformClientMessage){
        const transformed=await transformClientMessage(message,{request,primaryKey:context.primaryKey,resolveTarget:routeFor});
        if(transformed&&transformed!==message){message=transformed;raw=JSON.stringify(transformed)}
      }
      try{onClientMessage(message,{primaryKey:context.primaryKey})}catch{}
      if(message?.method&&Object.prototype.hasOwnProperty.call(message,"id")&&handleRequest){
        try{
          const handled=await handleRequest(message,{request,primaryKey:context.primaryKey,resolveTarget:routeFor,requestUpstream,sendUpstream,connected:()=>!context.closed,window:context.window});
          if(handled?.handled){
            // An answer that comes later (later: a promise of the result) goes to the window once it settles, while the window's next
            // messages go on: a Stop that waited on Codex in this queue held the window's approval answers, its opening of other
            // threads and its sends to them.
            if(handled.later){void Promise.resolve(handled.later).then(result=>sendBrowser({id:message.id,result:result??null}),error=>sendBrowser({id:message.id,error:errorPayload(error)}));return}
            if(handled.error)sendBrowser({id:message.id,error:handled.error});else sendBrowser({id:message.id,result:handled.result??null});
            return;
          }
        }catch(error){sendBrowser({id:message.id,error:errorPayload(error)});return}
      }
      // The new UI's own methods (trebell/) are Trebell's alone: a request of one the server's hook did not answer is refused here, and a
      // notification of one goes no further, so no Codex app-server ever gets one (WIRE-HELLO-02).
      if(typeof message?.method==="string"&&message.method.startsWith("trebell/")){
        if(Object.prototype.hasOwnProperty.call(message,"id"))sendBrowser({id:message.id,error:{code:-32601,message:`Unsupported Codex socket method: ${message.method}`}});
        return;
      }
      const route=await routeFor(message);const record=await ensureUpstream(route);
      if(message?.method==="turn/start"&&message.params?.threadId)keepNewest(turnSenders,String(message.params.threadId),context,500);
      const formed=forTarget(message,record),forwardedMessage=forCodex(formed),forwardedRaw=forwardedMessage===message?raw:JSON.stringify(forwardedMessage);
      if(message?.method==="initialize"){
        context.initializeParams=message.params||{};if(context.primaryKey===null)context.primaryKey=record.key;
      }
      if(message?.method==="initialized"){
        context.initialized=true;record.initialized=true;
        for(const other of [...context.upstreams.values()])if(other!==record&&!other.initialized)await initializeSecondary(other).catch(error=>{if(routed(other))drop(other,error)});
      }
      if(message?.method&&Object.prototype.hasOwnProperty.call(message,"id"))record.forwardedRequests.set(message.id,{method:message.method,params:formed.params||{},request:formed});
      record.socket.send(forwardedRaw,{binary:false});
    };

    browserSocket.on("message",(data,isBinary)=>{
      const raw=isBinary?data:String(data);let message=null;if(!isBinary)try{message=JSON.parse(raw)}catch{}
      if(message?.method&&Object.prototype.hasOwnProperty.call(message,"id"))context.inProgress.set(message.id,{method:String(message.method),params:message.params&&typeof message.params==="object"?message.params:{}});
      context.clientChain=context.clientChain.then(()=>forward(message,raw,isBinary)).catch(error=>{
        log(`renderer websocket routing error: ${error.message}`);
        if(message&&Object.prototype.hasOwnProperty.call(message,"id")&&message.method)sendBrowser({id:message.id,error:errorPayload(error)});
      });
    });

    browserSocket.on("close",()=>closeClient());
    browserSocket.on("error", (error) => {
      log(`renderer websocket error: ${error.message}`);
      closeClient(1011,"renderer websocket error");
    });
  }

  httpServer.on("upgrade", (request, socket, head) => {
    const url = new URL(request.url || "/", "http://127.0.0.1");
    if (url.pathname !== path) return;
    let authorized=false;
    try { authorized=Boolean(authorize(request,url)); } catch {}
    if (!authorized) {
      socket.write("HTTP/1.1 401 Unauthorized\r\nConnection: close\r\n\r\n");
      socket.destroy();
      return;
    }
    if (!enabled()) {
      socket.write("HTTP/1.1 503 Service Unavailable\r\nConnection: close\r\n\r\n");
      socket.destroy();
      return;
    }

    wss.handleUpgrade(request, socket, head, browserSocket=>serveWindow(browserSocket,request));
  });

  return {
    // How many requests of the open windows that match (({method, params}) => boolean) are on their way: read, not answered yet.
    requestsInProgress(match){
      let count=0;
      for(const context of clients)for(const request of context.inProgress.values())if(match(request))count++;
      return count;
    },
    // A window of the server's own, in this process: every hook runs for it as for any window. It sends requests, their answers and
    // notifications as a window does (send) and gets what one gets (onMessage, each message as an object). It closes, once, when an
    // app-server it is connected to goes, when close is called, or with the relay (onClose, {code, reason}). initialize: the params each of
    // its connections opens with.
    connect({initialize,onMessage,onClose=()=>{}}){
      const listeners={message:[],close:[],error:[]};
      const socket={
        readyState:WebSocket.OPEN,
        on(event,listener){listeners[event]?.push(listener);return socket},
        deliver(value){
          if(socket.readyState!==WebSocket.OPEN||Buffer.isBuffer(value))return;
          try{onMessage(typeof value==="string"?JSON.parse(value):value)}catch(error){log("Codex window failed: "+(error?.stack||error))}
        },
        send(value){socket.deliver(String(value))},
        close(code=1000,reason=""){
          if(socket.readyState!==WebSocket.OPEN)return;
          socket.readyState=WebSocket.CLOSED;for(const listener of listeners.close)listener(code,reason);
          onClose({code,reason:String(reason)});
        },
        terminate(){socket.close(1006,"The relay closed")},
      };
      serveWindow(socket,{url:path,headers:{}},{initialize});
      return {
        send(message){if(socket.readyState===WebSocket.OPEN)for(const listener of listeners.message)listener(JSON.stringify(message),false)},
        close:()=>socket.close(),
      };
    },
    /** How many windows but the server's own are open. */
    windows:()=>[...clients].filter(context=>!context.own&&context.browserSocket.readyState===WebSocket.OPEN).length,
    // How many windows follow the thread; own: only the server's own, or only the others.
    followers(threadId,{own=null}={}){return followersOf(String(threadId||"")).filter(context=>own===null||context.own===own).length},
    broadcast(method,params={}){
      const payload=JSON.stringify({method,params});
      for(const context of clients){
        const socket=context.browserSocket;
        if(socket.readyState===WebSocket.OPEN)try{socket.send(payload)}catch{}
      }
    },
    close() {
      for (const context of clients) {
        try { context.browserSocket.terminate(); } catch {}
        for(const record of context.upstreams.values())try{record.socket.terminate()}catch{}
      }
      clients.clear();
      try { wss.close(); } catch {}
    },
  };
}
