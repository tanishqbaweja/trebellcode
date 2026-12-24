// What a harness says of the MCP servers it starts, in one shape for every harness that says it: the names of those still starting, which a turn
// may wait for (WIRE-PHASE-01), and one that did not start or needs a sign-in, which its thread tells once, with the harness's reason
// (CONV-NOTICE-01), and again only once it was there in between.
import { randomUUID } from "node:crypto";
import { codexMcpStartFailureText } from "./codex-stop-reason.mjs";

const STARTING=new Set(["pending","starting","connecting"]),SIGN_IN=new Set(["needs-auth","needs_auth","needs_client_registration"]);
/** What is wrong with a server the harness lists as {name, status, error?}, in the thread's words, or "" for one that is there or was turned off. */
const wrongWith=({name,status,error})=>status==="failed"||SIGN_IN.has(status)?codexMcpStartFailureText({name,error,failureReason:SIGN_IN.has(status)?"signInRequired":null}):"";

/** A session's news of its servers: told a harness's list, it gives the updates the relay takes. down(list) says whether the list has news. */
export function createServerNews(){
  const told=new Map(),named=servers=>(Array.isArray(servers)?servers:[]).filter(server=>String(server?.name??"").trim());
  const news=servers=>named(servers).filter(server=>!STARTING.has(server.status)).map(server=>[String(server.name),wrongWith(server)]).filter(([name,words])=>words!==(told.get(name)||""));
  return Object.assign(servers=>{
    const updates=[{sessionUpdate:"startup",servers:named(servers).filter(server=>STARTING.has(server.status)).map(server=>String(server.name))}];
    for(const [name,words] of news(servers)){
      told.set(name,words);
      if(words)updates.push({sessionUpdate:"tool_call",toolCallId:`harness-notice:${randomUUID()}`,title:words,kind:"other",status:"completed",rawInput:{},rawOutput:{level:"warning"}});
    }
    return updates;
  },{down:servers=>news(servers).some(([,words])=>words)});
}
