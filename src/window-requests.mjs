import { takesRequest } from "./window-hello.mjs";

// A reload can be newer than every ready window but not yet have named the methods it answers. Give it one short chance to
// finish. More sockets opening cannot extend the wait, and a method already declined by hello never holds up another window.
const HANDSHAKE_GRACE_MS=250;

export function windowRequests(windows,requests,isOpen){
  function endGrace(pending){
    if(!pending.grace)return;
    clearTimeout(pending.grace.timer);pending.grace.resolve();pending.grace=null;
  }
  function offer(id,pending,wait=true){
    if(pending.holder)return;
    // only: the windows that read the thread the request is about, for a thread not every window has.
    const accepts=window=>isOpen(window)&&takesRequest(window.hello,pending.method)&&(!pending.only||pending.only(window));
    let holder=pending.sender;
    if(!accepts(holder)||!holder.initialized){
      holder=null;
      let opening=false;
      for(const window of [...windows].reverse()){
        if(!accepts(window))continue;
        if(!window.initialized){opening=true;continue}
        holder=window;break;
      }
      if(!holder)return;
      if(opening&&wait){
        if(pending.grace)return;
        const {promise,resolve}=Promise.withResolvers();
        const timer=setTimeout(()=>{
          endGrace(pending);
          if(requests.get(id)===pending)offer(id,pending,false);
        },HANDSHAKE_GRACE_MS);
        pending.grace={promise,resolve,timer};
        return;
      }
    }
    endGrace(pending);
    // Shape the call only now: a call that waited with no window may go to a classic one, or the other way round.
    const params=pending.method==="item/tool/call"&&holder.hello?.features.has("toolAccess")
      ?{...pending.params,trebellAccess:{permissionMode:pending.permissionMode}}:pending.params;
    pending.holder=holder;
    holder.ws.send(JSON.stringify({id,method:pending.method,params}));
  }
  // On reconnect the first read answer means every card still here has been reissued. Wait only for routing decisions
  // this window could take part in at initialized, never for the person's answer or for requests that arrive later.
  function askAgain(ready=null){
    const waits=[];
    for(const [id,pending] of requests){
      offer(id,pending);
      if(ready&&pending.grace&&takesRequest(ready.hello,pending.method))waits.push(pending.grace.promise);
    }
    return waits.length?Promise.all(waits):null;
  }
  return {offer,askAgain,endGrace};
}
