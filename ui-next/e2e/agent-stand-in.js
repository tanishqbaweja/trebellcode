// A stand-in for Trebell's agent socket in the new UI's e2e specs. page.routeWebSocket takes the page's own socket, and the stand-in
// answers initialize and trebell/hello with the features a spec gives, each other request with the spec's answer (a value, a promise, or
// a thrown error with its code), keeps every request the window sent, in order, and sends the window frames as the relay would.

/** The features the agent socket switches on once S1-11 gives the feed, and before it. */
export const WITH_FEED=["timeline","streamIdentity","segments","phases","itemRead","threadFeed"];
export const WITHOUT_FEED=["timeline","streamIdentity","segments","phases","itemRead"];

/** An error a stand-in's answer throws: the window gets it as the server's error, with its code and data. */
export const rpcError=(message,code=-32603,data=undefined)=>Object.assign(new Error(message),{code,data});

/**
 * Routes the page's agent socket to the stand-in. answer(method, params, sent) gives each request's result; undefined is a method the
 * stand-in does not answer (-32601). serverNowMs: the server's clock as the hello gives it, by default the test's own.
 */
export async function agentStandIn(page,{features=WITH_FEED,answer=()=>undefined,serverNowMs=()=>Date.now(),outgoing,relayThreads,harnessSends}={}){
  const sockets=[],sent=[];
  await page.routeWebSocket(/\/api\/agent\/ws$/,ws=>{
    sockets.push(ws);
    ws.onMessage(async raw=>{
      const message=JSON.parse(String(raw));
      // A script can ask on initialized, before any read is answered, and see which socket carries each reply.
      outgoing?.(message,ws);
      if(message.id===undefined||typeof message.method!=="string")return;
      sent.push({method:message.method,params:message.params??{}});
      let reply;
      try{
        let result;
        if(message.method==="initialize")result={userAgent:"trebell-agent-relay",capabilities:{experimentalApi:true}};
        else if(message.method==="trebell/hello")result={protocol:1,features,server:{version:"0.0.0-e2e"},serverNowMs:serverNowMs(),relayThreads:await relayThreads?.(),harnessSends:await harnessSends?.()};
        else{
          result=await answer(message.method,message.params??{},sent);
          if(result===undefined)throw rpcError(`The stand-in does not answer ${message.method}.`,-32601);
        }
        reply={id:message.id,result};
      }catch(error){
        reply={id:message.id,error:{code:error.code??-32603,message:error.message,...(error.data===undefined?{}:{data:error.data})}};
      }
      try{ws.send(JSON.stringify(reply))}catch{}
    });
  });
  return {
    sockets,
    /** Sends a frame to every socket of the page. */
    frame:(method,params)=>{for(const ws of sockets)ws.send(JSON.stringify({method,params}))},
    /** The requests the window sent, all or those of one method. */
    sent:method=>sent.filter(item=>method===undefined||item.method===method),
    clear:()=>{sent.length=0},
  };
}

/** A thread's feed record (WIRE-FEED-03), a Native thread in Active by default. */
export function feedRecord(id,patch={}){
  return {
    id,harness:"native",runtimeInstanceId:null,title:`Thread ${id}`,project:{path:"H:/work/parser",environmentId:null},
    section:{kind:"active",name:null},snoozedUntil:null,archived:false,parentThreadId:null,run:"idle",pending:null,lastError:null,
    unseen:null,attention:null,activityAtMs:Date.now()-60_000,pullRequests:[],seq:1,...patch,
  };
}

/**
 * A feed the stand-in keeps: trebell/threads/list answered from its records, newest activity first, in pages of the limit asked for,
 * and changes sent as trebell/threads/changed with the next seq.
 */
export function standInFeed(records){
  const held=new Map(records.map(record=>[record.id,record]));
  let seq=Math.max(1,...records.map(record=>record.seq));
  const ordered=()=>[...held.values()].sort((a,b)=>b.activityAtMs-a.activityAtMs||(a.id<b.id?1:a.id>b.id?-1:0));
  return {
    records:held,
    get seq(){return seq},
    list(params){
      const all=ordered(),limit=Number(params.limit)||200,start=params.cursor?Number(String(params.cursor).slice("page:".length)):0;
      const threads=all.slice(start,start+limit),next=start+limit<all.length?`page:${start+limit}`:null;
      return {threads,nextCursor:next,seq};
    },
    /** Changes a record and returns the changed frame's params. */
    change(id,patch){
      seq+=1;const record={...held.get(id),...patch,seq};held.set(id,record);
      return {seq,threads:[record],removed:[]};
    },
  };
}

/** A thread as thread/list, thread/resume and thread/started give it to a timeline window. */
export function storedThread(id,patch={}){
  return {
    id,runtime:"native",cwd:"H:/work/parser",name:null,preview:`First message of ${id}`,providerMeta:null,createdAt:Math.floor(Date.now()/1000)-3600,
    updatedAt:Math.floor(Date.now()/1000)-60,status:{type:"idle"},archived:false,section:null,turns:[],...patch,
  };
}
