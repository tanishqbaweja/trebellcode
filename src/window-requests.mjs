import { takesRequest } from "./window-hello.mjs";

// A reload can be newer than every ready window but not yet have named the methods it answers. Give it one short chance to
// finish. More sockets opening cannot extend the wait, and a method already declined by hello never holds up another window.
const HANDSHAKE_GRACE_MS=250;

export function windowRequests(windows,requests,isOpen){
  function offer(id,pending,wait=true){
    if(pending.holder)return;
    const accepts=window=>isOpen(window)&&takesRequest(window.hello,pending.method);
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
        pending.grace??=setTimeout(()=>{
          pending.grace=null;
          if(requests.get(id)===pending)offer(id,pending,false);
        },HANDSHAKE_GRACE_MS);
        return;
      }
    }
    clearTimeout(pending.grace);pending.grace=null;
    // Shape the call only now: a call that waited with no window may go to a classic one, or the other way round.
    const params=pending.method==="item/tool/call"&&holder.hello?.features.has("toolAccess")
      ?{...pending.params,trebellAccess:{permissionMode:pending.permissionMode}}:pending.params;
    pending.holder=holder;
    holder.ws.send(JSON.stringify({id,method:pending.method,params}));
  }
  // Synchronous on initialized, so a waiting card comes before the answer to a read sent immediately afterwards.
  function askAgain(){for(const [id,pending] of requests)offer(id,pending)}
  return {offer,askAgain};
}
