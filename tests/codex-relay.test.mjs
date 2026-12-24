import test from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { WebSocket, WebSocketServer } from "ws";
import { attachCodexRelay } from "../src/codex-relay.mjs";

test("Codex relay removes the browser Origin header before upstream", async () => {
  const upstreamHttp=createServer();
  const upstreamWss=new WebSocketServer({noServer:true});
  let sawOrigin=true;
  upstreamHttp.on("upgrade",(req,socket,head)=>{
    sawOrigin=Boolean(req.headers.origin);
    upstreamWss.handleUpgrade(req,socket,head,ws=>upstreamWss.emit("connection",ws,req));
  });
  upstreamWss.on("connection",ws=>ws.on("message",data=>ws.send(data)));
  await new Promise(resolve=>upstreamHttp.listen(0,"127.0.0.1",resolve));
  const upstreamPort=upstreamHttp.address().port;

  const relayHttp=createServer((_req,res)=>{res.statusCode=404;res.end();});
  const relay=attachCodexRelay(relayHttp,{targetUrl:`ws://127.0.0.1:${upstreamPort}`});
  await new Promise(resolve=>relayHttp.listen(0,"127.0.0.1",resolve));
  const relayPort=relayHttp.address().port;

  try{
    const client=new WebSocket(`ws://127.0.0.1:${relayPort}/api/codex/ws`,{origin:"http://renderer.local"});
    await new Promise((resolve,reject)=>{client.once("open",resolve);client.once("error",reject);});
    const echoed=new Promise((resolve,reject)=>{client.once("message",data=>resolve(String(data)));client.once("error",reject);});
    client.send('{"hello":"world"}');
    assert.equal(await echoed,'{"hello":"world"}');
    assert.equal(sawOrigin,false);
    client.close();
  } finally {
    relay.close();
    upstreamWss.close();
    await new Promise(resolve=>relayHttp.close(resolve));
    await new Promise(resolve=>upstreamHttp.close(resolve));
  }
});

test("Codex relay exposes parsed client and server messages without changing payloads", async()=>{
  const upstreamHttp=createServer();const upstreamWss=new WebSocketServer({noServer:true});
  upstreamHttp.on("upgrade",(req,socket,head)=>upstreamWss.handleUpgrade(req,socket,head,ws=>upstreamWss.emit("connection",ws,req)));
  upstreamWss.on("connection",ws=>ws.on("message",data=>ws.send(JSON.stringify({method:"thread/tokenUsage/updated",params:{echo:JSON.parse(String(data))}}))));
  await new Promise(resolve=>upstreamHttp.listen(0,"127.0.0.1",resolve));
  const relayHttp=createServer((_req,res)=>{res.statusCode=404;res.end();});const seenClient=[],seenServer=[];
  const relay=attachCodexRelay(relayHttp,{targetUrl:`ws://127.0.0.1:${upstreamHttp.address().port}`,onClientMessage:message=>seenClient.push(message),onServerMessage:message=>seenServer.push(message)});
  await new Promise(resolve=>relayHttp.listen(0,"127.0.0.1",resolve));
  try{
    const client=new WebSocket(`ws://127.0.0.1:${relayHttp.address().port}/api/codex/ws`);await new Promise((resolve,reject)=>{client.once("open",resolve);client.once("error",reject)});
    const response=new Promise((resolve,reject)=>{client.once("message",data=>resolve(JSON.parse(String(data))));client.once("error",reject)});
    client.send(JSON.stringify({method:"turn/start",params:{threadId:"t1",model:"m1"}}));
    const message=await response;
    assert.equal(message.method,"thread/tokenUsage/updated");
    assert.equal(seenClient[0].params.model,"m1");
    assert.equal(seenServer[0].method,"thread/tokenUsage/updated");
    client.close();
  }finally{relay.close();upstreamWss.close();await new Promise(resolve=>relayHttp.close(resolve));await new Promise(resolve=>upstreamHttp.close(resolve))}
});

async function routedUpstream(name){
  const http=createServer();const wss=new WebSocketServer({noServer:true});const received=[];const sockets=new Set();
  http.on("upgrade",(req,socket,head)=>wss.handleUpgrade(req,socket,head,ws=>wss.emit("connection",ws,req)));
  wss.on("connection",ws=>{
    sockets.add(ws);ws.on("close",()=>sockets.delete(ws));
    ws.on("message",data=>{
      const message=JSON.parse(String(data));received.push(message);
      if(message.method==="initialize")ws.send(JSON.stringify({id:message.id,result:{name}}));
      else if(message.id!=null&&message.method)ws.send(JSON.stringify({id:message.id,result:{name,method:message.method}}));
    });
  });
  await new Promise(resolve=>http.listen(0,"127.0.0.1",resolve));
  return {name,http,wss,received,sockets,url:`ws://127.0.0.1:${http.address().port}`,async close(){for(const ws of sockets)try{ws.terminate()}catch{}wss.close();await new Promise(resolve=>http.close(resolve))}};
}

async function relayClient(relayHttp){
  const client=new WebSocket(`ws://127.0.0.1:${relayHttp.address().port}/api/codex/ws`);
  await new Promise((resolve,reject)=>{client.once("open",resolve);client.once("error",reject)});
  let nextId=1;
  const request=(method,params={})=>new Promise((resolve,reject)=>{
    const id=nextId++;const timer=setTimeout(()=>reject(new Error(method+" timed out")),5000);
    const onMessage=data=>{const message=JSON.parse(String(data));if(message.id!==id)return;clearTimeout(timer);client.off("message",onMessage);message.error?reject(new Error(message.error.message)):resolve(message.result)};
    client.on("message",onMessage);client.send(JSON.stringify({id,method,params}));
  });
  return {client,request};
}

test("Codex relay initializes and routes secondary app-server connections per thread",async()=>{
  const work=await routedUpstream("work"),personal=await routedUpstream("personal");
  const relayHttp=createServer((_req,res)=>{res.statusCode=404;res.end()});
  const serverContexts=[];
  const relay=attachCodexRelay(relayHttp,{
    targetUrl:work.url,
    resolveTarget:message=>message?.params?.threadId==="personal-thread"?{key:"personal",url:personal.url}:{key:"work",url:work.url},
    onServerMessage:(_message,context)=>serverContexts.push(context),
  });
  await new Promise(resolve=>relayHttp.listen(0,"127.0.0.1",resolve));
  let session;
  try{
    session=await relayClient(relayHttp);
    assert.equal((await session.request("initialize",{clientInfo:{name:"relay-test"},capabilities:{experimentalApi:true}})).name,"work");
    session.client.send(JSON.stringify({method:"initialized",params:{}}));
    assert.equal((await session.request("thread/read",{threadId:"work-thread"})).name,"work");
    assert.equal((await session.request("thread/read",{threadId:"personal-thread"})).name,"personal");
    assert.equal((await session.request("turn/start",{threadId:"personal-thread"})).name,"personal");
    const routedReply=serverContexts.find(context=>context.requestMethod==="thread/read"&&context.requestParams?.threadId==="personal-thread");
    assert.equal(routedReply?.requestParams?.threadId,"personal-thread");
    assert.equal(work.received.filter(message=>message.method==="initialize").length,1);
    assert.equal(personal.received.filter(message=>message.method==="initialize").length,1);
    assert.equal(personal.received.filter(message=>message.method==="initialized").length,1);
  }finally{try{session?.client.close()}catch{}relay.close();await Promise.all([work.close(),personal.close(),new Promise(resolve=>relayHttp.close(resolve))])}
});

test("Codex relay transforms client turn context before tracing, routing, and upstream forwarding",async()=>{
  const work=await routedUpstream("work");
  const relayHttp=createServer((_req,res)=>{res.statusCode=404;res.end()});const seen=[];
  const relay=attachCodexRelay(relayHttp,{
    targetUrl:work.url,
    transformClientMessage:message=>message.method==="turn/start"?{...message,params:{...message.params,additionalContext:{...(message.params?.additionalContext||{}),"trebell.goal":{kind:"application",value:"durable goal"}}}}:message,
    onClientMessage:message=>seen.push(message),
  });
  await new Promise(resolve=>relayHttp.listen(0,"127.0.0.1",resolve));
  let session;
  try{
    session=await relayClient(relayHttp);
    await session.request("turn/start",{threadId:"thread-goal",additionalContext:{"trebell.repo_context":{kind:"application",value:"repo"}}});
    const forwarded=work.received.find(message=>message.method==="turn/start");
    assert.equal(forwarded?.params?.additionalContext?.["trebell.repo_context"]?.value,"repo");
    assert.equal(forwarded?.params?.additionalContext?.["trebell.goal"]?.value,"durable goal");
    assert.equal(seen.find(message=>message.method==="turn/start")?.params?.additionalContext?.["trebell.goal"]?.kind,"application");
  }finally{try{session?.client.close()}catch{}relay.close();await Promise.all([work.close(),new Promise(resolve=>relayHttp.close(resolve))])}
});

test("Codex relay broadcasts harness-owned notifications to every connected renderer",async()=>{
  const relayHttp=createServer((_req,res)=>{res.statusCode=404;res.end()});
  const relay=attachCodexRelay(relayHttp,{targetUrl:null,enabled:()=>true});
  await new Promise(resolve=>relayHttp.listen(0,"127.0.0.1",resolve));
  const clients=[];
  try{
    for(let index=0;index<2;index++){
      const client=new WebSocket(`ws://127.0.0.1:${relayHttp.address().port}/api/codex/ws`);
      await new Promise((resolve,reject)=>{client.once("open",resolve);client.once("error",reject)});clients.push(client);
    }
    const received=clients.map(client=>new Promise((resolve,reject)=>{
      const timer=setTimeout(()=>reject(new Error("broadcast timed out")),2000);
      client.once("message",data=>{clearTimeout(timer);resolve(JSON.parse(String(data)))});
    }));
    relay.broadcast("thread/goal/updated",{threadId:"thread-1",goal:{objective:"Ship"}});
    const messages=await Promise.all(received);
    assert.ok(messages.every(message=>message.method==="thread/goal/updated"&&message.params.threadId==="thread-1"&&message.params.goal.objective==="Ship"));
  }finally{
    for(const client of clients)try{client.close()}catch{}
    relay.close();await new Promise(resolve=>relayHttp.close(resolve));
  }
});

test("Codex relay can resolve server requests without surfacing phantom renderer approvals",async()=>{
  const work=await routedUpstream("work");
  const relayHttp=createServer((_req,res)=>{res.statusCode=404;res.end()});const handled=[];
  const relay=attachCodexRelay(relayHttp,{
    targetUrl:work.url,
    handleServerRequest:async message=>{
      if(message.method!=="item/commandExecution/requestApproval")return null;
      handled.push(message);return {handled:true,result:{decision:"accept"}};
    },
  });
  await new Promise(resolve=>relayHttp.listen(0,"127.0.0.1",resolve));
  let session;
  try{
    session=await relayClient(relayHttp);await session.request("initialize",{clientInfo:{name:"relay-test"},capabilities:{experimentalApi:true}});session.client.send(JSON.stringify({method:"initialized",params:{}}));
    const upstream=[...work.sockets][0],browserMessages=[];session.client.on("message",data=>browserMessages.push(JSON.parse(String(data))));
    upstream.send(JSON.stringify({id:41,method:"item/commandExecution/requestApproval",params:{threadId:"thread-1",command:"npm test"}}));
    for(let i=0;i<50&&!work.received.some(item=>item.id===41&&item.result);i++)await new Promise(resolve=>setTimeout(resolve,10));
    assert.equal(handled.length,1);assert.deepEqual(work.received.find(item=>item.id===41&&item.result)?.result,{decision:"accept"});
    assert.equal(browserMessages.some(item=>item.method==="item/commandExecution/requestApproval"),false);
    upstream.send(JSON.stringify({method:"serverRequest/resolved",params:{threadId:"thread-1",requestId:41}}));await new Promise(resolve=>setTimeout(resolve,40));
    assert.equal(browserMessages.some(item=>item.method==="serverRequest/resolved"&&item.params?.requestId===41),false);
  }finally{try{session?.client.close()}catch{}relay.close();await Promise.all([work.close(),new Promise(resolve=>relayHttp.close(resolve))])}
});

test("Codex relay custom handlers can issue routed upstream requests",async()=>{
  const work=await routedUpstream("work");
  const relayHttp=createServer((_req,res)=>{res.statusCode=404;res.end()});
  const relay=attachCodexRelay(relayHttp,{
    targetUrl:work.url,
    handleRequest:async(message,{requestUpstream})=>{
      if(message.method!=="trebell/test/upstream")return null;
      const result=await requestUpstream("thread/read",{threadId:message.params.threadId});
      return {handled:true,result};
    },
  });
  await new Promise(resolve=>relayHttp.listen(0,"127.0.0.1",resolve));
  let session;
  try{
    session=await relayClient(relayHttp);
    await session.request("initialize",{clientInfo:{name:"relay-test"},capabilities:{experimentalApi:true}});session.client.send(JSON.stringify({method:"initialized",params:{}}));
    const result=await session.request("trebell/test/upstream",{threadId:"child-route"});
    assert.equal(result.method,"thread/read");assert.equal(result.name,"work");
    assert.ok(work.received.some(message=>message.method==="thread/read"&&message.params?.threadId==="child-route"));
  }finally{try{session?.client.close()}catch{}relay.close();await Promise.all([work.close(),new Promise(resolve=>relayHttp.close(resolve))])}
});

test("Codex relay namespaces server request ids and returns replies to the originating app-server",async()=>{
  const work=await routedUpstream("work"),personal=await routedUpstream("personal");
  const relayHttp=createServer((_req,res)=>{res.statusCode=404;res.end()});
  const relay=attachCodexRelay(relayHttp,{
    targetUrl:work.url,
    resolveTarget:message=>message?.params?.threadId==="personal-thread"?{key:"personal",url:personal.url}:{key:"work",url:work.url},
  });
  await new Promise(resolve=>relayHttp.listen(0,"127.0.0.1",resolve));
  let session;
  try{
    session=await relayClient(relayHttp);await session.request("initialize",{clientInfo:{name:"relay-test"},capabilities:{experimentalApi:true}});session.client.send(JSON.stringify({method:"initialized",params:{}}));
    await session.request("thread/read",{threadId:"personal-thread"});
    const workSocket=[...work.sockets][0],personalSocket=[...personal.sockets][0];
    const requests=[];
    const collect=data=>{const message=JSON.parse(String(data));if(message.method==="item/tool/requestUserInput")requests.push(message)};
    session.client.on("message",collect);
    workSocket.send(JSON.stringify({id:7,method:"item/tool/requestUserInput",params:{threadId:"work-thread"}}));
    personalSocket.send(JSON.stringify({id:7,method:"item/tool/requestUserInput",params:{threadId:"personal-thread"}}));
    for(let i=0;i<50&&requests.length<2;i++)await new Promise(resolve=>setTimeout(resolve,10));
    assert.equal(requests.length,2);assert.notEqual(requests[0].id,requests[1].id);
    session.client.send(JSON.stringify({id:requests.find(item=>item.params.threadId==="work-thread").id,result:{answers:{from:"work"}}}));
    session.client.send(JSON.stringify({id:requests.find(item=>item.params.threadId==="personal-thread").id,result:{answers:{from:"personal"}}}));
    for(let i=0;i<50&&(work.received.filter(item=>item.result).length<1||personal.received.filter(item=>item.result).length<1);i++)await new Promise(resolve=>setTimeout(resolve,10));
    const workReply=work.received.find(item=>item.id===7&&item.result),personalReply=personal.received.find(item=>item.id===7&&item.result);
    assert.deepEqual(workReply?.result,{answers:{from:"work"}});assert.deepEqual(personalReply?.result,{answers:{from:"personal"}});
    session.client.off("message",collect);
  }finally{try{session?.client.close()}catch{}relay.close();await Promise.all([work.close(),personal.close(),new Promise(resolve=>relayHttp.close(resolve))])}
});

test("Codex relay rewrites resolved server-request ids back to renderer ids",async()=>{
  const work=await routedUpstream("work");
  const relayHttp=createServer((_req,res)=>{res.statusCode=404;res.end()});
  const relay=attachCodexRelay(relayHttp,{targetUrl:work.url});
  await new Promise(resolve=>relayHttp.listen(0,"127.0.0.1",resolve));
  let session;
  try{
    session=await relayClient(relayHttp);await session.request("initialize",{clientInfo:{name:"relay-test"},capabilities:{experimentalApi:true}});session.client.send(JSON.stringify({method:"initialized",params:{}}));
    const upstream=[...work.sockets][0],messages=[];
    const collect=data=>messages.push(JSON.parse(String(data)));session.client.on("message",collect);
    upstream.send(JSON.stringify({id:19,method:"item/commandExecution/requestApproval",params:{threadId:"work-thread",turnId:"turn-1",itemId:"cmd-1"}}));
    for(let i=0;i<50&&!messages.some(item=>item.method==="item/commandExecution/requestApproval");i++)await new Promise(resolve=>setTimeout(resolve,10));
    const request=messages.find(item=>item.method==="item/commandExecution/requestApproval");assert.ok(request);assert.notEqual(request.id,19);
    upstream.send(JSON.stringify({method:"serverRequest/resolved",params:{threadId:"work-thread",requestId:19}}));
    for(let i=0;i<50&&!messages.some(item=>item.method==="serverRequest/resolved");i++)await new Promise(resolve=>setTimeout(resolve,10));
    const resolved=messages.find(item=>item.method==="serverRequest/resolved");assert.equal(resolved?.params?.requestId,request.id);
    session.client.off("message",collect);
  }finally{try{session?.client.close()}catch{}relay.close();await Promise.all([work.close(),new Promise(resolve=>relayHttp.close(resolve))])}
});

test("WIRE-CODEX-02: a request Codex settles while the server still looks at it shows no card, and a question that held nothing up is asked and then settled, both by the window's id",async()=>{
  const work=await routedUpstream("work"),relayHttp=createServer((_req,res)=>{res.statusCode=404;res.end()}),asked=[],looks=new Map();
  const relay=attachCodexRelay(relayHttp,{targetUrl:work.url,onServerRequestAsked:message=>asked.push(message.id),handleServerRequest:message=>new Promise(done=>looks.set(message.id,done))});
  await new Promise(resolve=>relayHttp.listen(0,"127.0.0.1",resolve));
  const until=async check=>{for(let i=0;i<200&&!check();i++)await new Promise(resolve=>setTimeout(resolve,10));assert.ok(check())};
  let session;
  try{
    session=await relayClient(relayHttp);await session.request("initialize",{clientInfo:{name:"relay-test"},capabilities:{experimentalApi:true}});
    const upstream=[...work.sockets][0],seen=[],send=message=>upstream.send(JSON.stringify(message));session.client.on("message",data=>seen.push(JSON.parse(String(data))));
    const QUESTION="item/tool/requestUserInput",COMMAND="item/commandExecution/requestApproval",settle=requestId=>send({method:"serverRequest/resolved",params:{threadId:"t",requestId}});
    send({id:0,method:COMMAND,params:{threadId:"t",command:"npm test"}});send({id:1,method:QUESTION,params:{threadId:"t",isBlocking:false,questions:[]}});send({id:2,method:QUESTION,params:{threadId:"t",isBlocking:true,questions:[]}});
    await until(()=>looks.size===3);for(const id of [0,1,2])settle(id);send({method:"turn/completed",params:{threadId:"t"}});await until(()=>seen.some(message=>message.method==="turn/completed"));
    // Nothing is said of a card that no window has, and each comes out right once the server has looked.
    assert.deepEqual(seen.map(message=>message.method),["turn/completed"]);for(const done of looks.values())done(null);await until(()=>seen.length>=3);
    send({id:3,method:COMMAND,params:{threadId:"t",command:"npm run build"}});await until(()=>looks.has(3));looks.get(3)(null);await until(()=>asked.includes(3));await until(()=>seen.some(message=>message.params?.command));
    const [question,settled,later]=seen.slice(1);assert.equal(seen.length,4);assert.deepEqual([question.method,settled.method,later.params.command],[QUESTION,"serverRequest/resolved","npm run build"]);
    assert.equal(question.params.isBlocking,false);assert.equal(settled.params.requestId,question.id);assert.deepEqual(asked,[1,3]);
    // One settled after it was asked is taken down once, as before.
    settle(3);await until(()=>seen.length===5);assert.deepEqual([seen[4].method,seen[4].params.requestId],["serverRequest/resolved",later.id]);
  }finally{try{session?.client.close()}catch{}relay.close();await Promise.all([work.close(),new Promise(resolve=>relayHttp.close(resolve))])}
});

test("Codex relay reports the originating request method and params with upstream responses",async()=>{
  const upstreamHttp=createServer();const upstreamWss=new WebSocketServer({noServer:true});
  upstreamHttp.on("upgrade",(req,socket,head)=>upstreamWss.handleUpgrade(req,socket,head,ws=>upstreamWss.emit("connection",ws,req)));
  upstreamWss.on("connection",ws=>ws.on("message",data=>{const message=JSON.parse(String(data));ws.send(JSON.stringify({id:message.id,result:{ok:true}}))}));
  await new Promise(resolve=>upstreamHttp.listen(0,"127.0.0.1",resolve));
  const relayHttp=createServer((_req,res)=>{res.statusCode=404;res.end()});const contexts=[];
  const relay=attachCodexRelay(relayHttp,{targetUrl:`ws://127.0.0.1:${upstreamHttp.address().port}`,onServerMessage:(_message,context)=>contexts.push(context)});
  await new Promise(resolve=>relayHttp.listen(0,"127.0.0.1",resolve));
  let session;
  try{
    session=await relayClient(relayHttp);
    await session.request("thread/unsubscribe",{threadId:"thread-a"});
    assert.equal(contexts.at(-1)?.requestMethod,"thread/unsubscribe");
    assert.deepEqual(contexts.at(-1)?.requestParams,{threadId:"thread-a"});
  }finally{try{session?.client.close()}catch{}relay.close();upstreamWss.close();await Promise.all([new Promise(resolve=>relayHttp.close(resolve)),new Promise(resolve=>upstreamHttp.close(resolve))])}
});

test("Codex relay uses Trebell thread routing hints without forwarding them upstream",async()=>{
  const work=await routedUpstream("work"),personal=await routedUpstream("personal");
  const relayHttp=createServer((_req,res)=>{res.statusCode=404;res.end()});
  const relay=attachCodexRelay(relayHttp,{
    targetUrl:work.url,
    resolveTarget:message=>message?.params?._trebellThreadId==="personal-thread"?{key:"personal",url:personal.url}:{key:"work",url:work.url},
  });
  await new Promise(resolve=>relayHttp.listen(0,"127.0.0.1",resolve));
  let session;
  try{
    session=await relayClient(relayHttp);
    await session.request("initialize",{clientInfo:{name:"relay-test"},capabilities:{experimentalApi:true}});session.client.send(JSON.stringify({method:"initialized",params:{}}));
    assert.equal((await session.request("memory/status",{minConsolidatedThreads:20,_trebellThreadId:"personal-thread"})).name,"personal");
    assert.equal((await session.request("memory/reset",{_trebellThreadId:"personal-thread"})).name,"personal");
    const status=personal.received.find(message=>message.method==="memory/status");
    const reset=personal.received.find(message=>message.method==="memory/reset");
    assert.deepEqual(status?.params,{minConsolidatedThreads:20});
    assert.equal(Object.prototype.hasOwnProperty.call(reset||{},"params"),false);
  }finally{try{session?.client.close()}catch{}relay.close();await Promise.all([work.close(),personal.close(),new Promise(resolve=>relayHttp.close(resolve))])}
});

test("Codex relay lets the server rewrite Codex notifications in order, with responses and requests untouched",async()=>{
  const upstreamHttp=createServer();const upstreamWss=new WebSocketServer({noServer:true});const upstreamSeen=[];
  upstreamHttp.on("upgrade",(req,socket,head)=>upstreamWss.handleUpgrade(req,socket,head,ws=>upstreamWss.emit("connection",ws,req)));
  upstreamWss.on("connection",ws=>ws.on("message",raw=>{
    const message=JSON.parse(String(raw));upstreamSeen.push(message);
    if(message.method==="thread/goal/get"){ws.send(JSON.stringify({id:message.id,result:{goal:{objective:"From Codex"}}}));return}
    if(message.method!=="go")return;
    ws.send(JSON.stringify({method:"thread/goal/updated",params:{threadId:"t1",goal:{objective:"Ship",status:"active"}}}));
    ws.send(JSON.stringify({method:"boom",params:{threadId:"t1"}}));
    ws.send(JSON.stringify({id:message.id,result:{ok:true}}));
    ws.send(JSON.stringify({method:"turn/completed",params:{threadId:"t1",turn:{id:"u1",status:"completed"}}}));
  }));
  await new Promise(resolve=>upstreamHttp.listen(0,"127.0.0.1",resolve));
  const relayHttp=createServer((_req,res)=>{res.statusCode=404;res.end()});const transformed=[],lookups=[],logs=[];
  const relay=attachCodexRelay(relayHttp,{targetUrl:`ws://127.0.0.1:${upstreamHttp.address().port}`,log:text=>logs.push(text),transformServerMessage:(message,{requestUpstream})=>{
    transformed.push(message.method);
    if(message.method==="boom")throw new Error("hook broke");
    if(message.method==="turn/completed")lookups.push(requestUpstream("thread/goal/get",{threadId:"t1"}));
    if(message.method==="thread/goal/updated")return {...message,params:{...message.params,goal:{...message.params.goal,constraints:["Trebell guidance"]}}};
    return message;
  }});
  await new Promise(resolve=>relayHttp.listen(0,"127.0.0.1",resolve));
  try{
    const client=new WebSocket(`ws://127.0.0.1:${relayHttp.address().port}/api/codex/ws`);await new Promise((resolve,reject)=>{client.once("open",resolve);client.once("error",reject)});
    const received=[];client.on("message",data=>received.push(JSON.parse(String(data))));
    client.send(JSON.stringify({id:7,method:"go",params:{}}));
    for(let attempt=0;attempt<100&&received.length<4;attempt++)await new Promise(resolve=>setTimeout(resolve,10));
    assert.deepEqual(received.map(item=>item.method||("response "+item.id)),["thread/goal/updated","boom","response 7","turn/completed"],"order is kept");
    assert.deepEqual(received[0].params.goal,{objective:"Ship",status:"active",constraints:["Trebell guidance"]});
    assert.deepEqual(received[2].result,{ok:true});
    assert.deepEqual(transformed,["thread/goal/updated","boom","turn/completed"],"only notifications pass the hook");
    assert.ok(logs.some(text=>/notification hook failed: hook broke/.test(text)),"a failing hook logs and the notification still arrives");
    assert.deepEqual(await lookups[0],{goal:{objective:"From Codex"}},"the hook can ask Codex on the same connection");
    assert.equal(received.some(item=>String(item.id||"").startsWith("trebell-internal-")),false,"the hook's own request never reaches the renderer");
    client.close();
  }finally{relay.close();upstreamWss.close();await new Promise(resolve=>relayHttp.close(resolve));await new Promise(resolve=>upstreamHttp.close(resolve))}
});

test("Codex relay closes the browser socket at once when the app-server's connection dies without a close frame",async()=>{
  // A Codex app-server that dies leaves its socket closed with 1006, a code no close frame may carry: the relay must still close the
  // browser's socket, so the app says it is reconnecting instead of sending into a socket nothing answers.
  const upstreamHttp=createServer(),upstreamWss=new WebSocketServer({noServer:true}),upstreams=new Set();
  upstreamHttp.on("upgrade",(req,socket,head)=>upstreamWss.handleUpgrade(req,socket,head,ws=>upstreamWss.emit("connection",ws,req)));
  upstreamWss.on("connection",ws=>{upstreams.add(ws);ws.on("message",data=>{const message=JSON.parse(String(data));if(message.id!=null)ws.send(JSON.stringify({id:message.id,result:{}}))})});
  await new Promise(resolve=>upstreamHttp.listen(0,"127.0.0.1",resolve));
  const relayHttp=createServer((_req,res)=>{res.statusCode=404;res.end()});
  const relay=attachCodexRelay(relayHttp,{targetUrl:`ws://127.0.0.1:${upstreamHttp.address().port}`});
  await new Promise(resolve=>relayHttp.listen(0,"127.0.0.1",resolve));
  let client=null;
  try{
    client=new WebSocket(`ws://127.0.0.1:${relayHttp.address().port}/api/codex/ws`);
    await new Promise((resolve,reject)=>{client.once("open",resolve);client.once("error",reject)});
    const answered=new Promise(resolve=>client.once("message",resolve));client.send(JSON.stringify({id:1,method:"initialize",params:{}}));await answered;
    const closed=new Promise(resolve=>client.once("close",code=>resolve(code)));
    for(const ws of upstreams)ws.terminate();
    const code=await Promise.race([closed,new Promise(resolve=>setTimeout(()=>resolve("still open"),2000))]);
    assert.notEqual(code,"still open");
    assert.equal(code,1011);
  }finally{client?.terminate();relay.close();upstreamWss.close();await new Promise(resolve=>relayHttp.close(resolve));await new Promise(resolve=>upstreamHttp.close(resolve))}
});
