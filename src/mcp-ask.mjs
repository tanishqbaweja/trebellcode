import { join } from "node:path";
import { commandOnPath } from "./command-on-path.mjs";
import { endProcessTree } from "./end-process-tree.mjs";
import { redactSecretText } from "./secret-redactor.mjs";

// Asking one MCP server what it is (docs/ui-spec/18-connections.md CONNECT-SERVERS-01, S3-42): it is started, or its address is called, its tools
// are counted, and it is let go. What went wrong is told by a code, with the server's own first words. Nothing of it reaches a model.

let modules=null;
// The protocol's client loads with the first question, not with the server (budget B25).
const load=()=>modules??=Promise.all([
  import("@modelcontextprotocol/sdk/client/index.js"),import("@modelcontextprotocol/sdk/client/stdio.js"),import("@modelcontextprotocol/sdk/client/streamableHttp.js"),
  import("@modelcontextprotocol/sdk/client/sse.js"),import("@modelcontextprotocol/sdk/client/auth.js"),
]).then(all=>Object.assign({},...all));

export const ASK_MS=30_000;
const MOST_PAGES=50,MOST_HOPS=5,SAID=300;

/** A fetch that is sent on to no other origin, as a request can hold a key, and that remembers how the last one went. */
export function watchedFetch(fetchFn=fetch){
  const last={status:null,authenticate:null,away:null,elsewhere:null};
  const go=async(input,init={})=>{
    let url=new URL(input?.url??input);
    for(let hops=0;;hops++){
      let response;Object.assign(last,{status:null,authenticate:null,away:null,elsewhere:null});
      try{response=await fetchFn(url,{...init,redirect:"manual"})}catch(error){if(error?.name!=="AbortError")last.away=error;throw error}
      last.status=response.status;last.authenticate=response.headers.get("www-authenticate");
      const location=response.status>=300&&response.status<400?response.headers.get("location"):null;if(!location)return response;
      const next=new URL(location,url);if(next.origin!==url.origin||hops>=MOST_HOPS){last.elsewhere=next.origin;return response}
      await response.body?.cancel().catch(()=>{});url=next;
    }
  };
  return {go,last};
}

/**
 * Connects to a web service in the protocol's form of today, or where the address does not know that in the form before it (SSE).
 * makeClient(): a client for one try. Gives {client, transport}.
 */
export async function connectWeb(makeClient,{url,headers={},fetchFn}){
  const {StreamableHTTPClientTransport,SSEClientTransport}=await load(),options={...(Object.keys(headers).length?{requestInit:{headers}}:{}),...(fetchFn?{fetch:fetchFn}:{})};
  const client=makeClient(),transport=new StreamableHTTPClientTransport(new URL(url),options);
  try{await client.connect(transport);return {client,transport}}
  catch(error){
    await client.close().catch(()=>{});if(![400,404,405].includes(error?.code))throw error;
    const older=makeClient(),before=new SSEClientTransport(new URL(url),options);
    try{await older.connect(before);return {client:older,transport:before}}catch{await older.close().catch(()=>{});throw error}
  }
}

/** Where a program is, by its path, one beside the folder it starts in, or its name on this computer's PATH; null where there is none. */
const programAt=(command,folder,env)=>commandOnPath(/^\.{1,2}[\\/]/.test(command)&&folder?join(folder,command):command,{env});
// A service often puts its reason into JSON. The reason is what a person reads.
function reasonIn(text){
  try{const told=JSON.parse(text),reason=told?.error_description??told?.error?.message??told?.message??told?.detail??told?.error;return typeof reason==="string"&&reason?reason:text}catch{return text}
}
/** The first words of what a server said, on one line, with the secrets in it covered. */
export function firstWords(text,cover=words=>words){
  const line=reasonIn(String(text??"")).split(/\r?\n/).map(part=>part.trim()).find(Boolean);
  return line?redactSecretText(cover(line),{forPeople:true}).slice(0,SAID):null;
}
const is=(state,why=null,{facts={},said=null,tools=null,status=null}={})=>({state,why,facts,said,tools,...(status===null?{}:{status})});
// The client's own words stand before the server's.
const saidIn=error=>String(error?.message??"").replace(/^(?:Streamable HTTP error: |SSE error: |Error POSTing to endpoint[^:]*: )+/,"");
const noProgram=server=>is("failed","no-program",{facts:{program:server.command}});

/** What an error means for a server's state. last: how the last request went. printed: what a program printed. hasKey: a key went along. */
export async function meant(error,{server,url,last={},printed="",late=false,hasKey=false,cover,timeoutMs=ASK_MS,fetchFn}){
  const words=text=>firstWords(text,cover);
  if(late)return is("failed","timed-out",{facts:{count:Math.round(timeoutMs/1000)},said:words(printed)});
  if(server.kind==="program"){
    if(error?.code==="ENOENT")return noProgram(server);
    // One that ended before it answered, or never began, is told by what it printed.
    if(error?.code===-32000||typeof error?.code==="string")return is("failed","ended",{said:words(printed)??words(error.message)});
    return is("failed","not-mcp",{said:words(error?.message)});
  }
  if(last.elsewhere)return is("failed","refused",{said:`It sends requests on to ${last.elsewhere}.`,status:last.status});
  if(last.away)return is("failed","away",{said:words(last.away.cause?.code??last.away.cause?.message??last.away.message)});
  if(last.status===401||last.status===403){
    const told={status:last.status,said:words(saidIn(error))};
    if(hasKey)return is("no-key","key-refused",told);
    if(last.status===403)return is("failed","refused",told);
    const {discoverOAuthProtectedResourceMetadata}=await load();
    const signsIn=/\bresource_metadata=/i.test(last.authenticate??"")||await discoverOAuthProtectedResourceMetadata(url,undefined,fetchFn).then(page=>Boolean(page?.authorization_servers?.length),()=>false);
    return signsIn?is("signed-out",null,{status:401}):is("no-key","asks-key",told);
  }
  if(last.status>=400)return is("failed",[404,405,406,410].includes(last.status)?"not-mcp":"refused",{status:last.status,said:words(saidIn(error))});
  return is("failed","not-mcp",{said:null});
}

/**
 * Asks a server once: {state, why, facts, said, tools}, and status where a web service answered with one. filled: its set-up with every variable in
 * its place (filledIn). env: what a program gets besides its own variables. folder: where one starts that names none. cover: hides its secrets.
 */
export async function askServer(server,filled,{env={},folder,version="0.0.0",timeoutMs=ASK_MS,fetchFn=fetch,cover,hasKey=false}={}){
  const {Client,StdioClientTransport}=await load(),make=()=>new Client({name:"trebell-code",version},{capabilities:{}}),web=watchedFetch(fetchFn);
  let client=null,program=null,printed="",late=false,timer;
  // Windows starts a shell for a name it does not find, and that shell ends as a program would, so it is looked for first.
  if(server.kind==="program"&&!programAt(filled.command,filled.folder??folder,env))return noProgram(server);
  const asked=async()=>{
    if(server.kind==="web")({client}=await connectWeb(()=>client=make(),{url:filled.url,headers:filled.headers,fetchFn:web.go}));
    else{
      program=new StdioClientTransport({command:filled.command,args:filled.args,cwd:filled.folder??folder,env:{...env,...Object.fromEntries(filled.env.map(({name,value})=>[name,value]))},stderr:"pipe"});
      program.stderr?.on("data",chunk=>{if(printed.length<4000)printed+=String(chunk)});client=make();await client.connect(program);
    }
    if(!client.getServerCapabilities()?.tools)return 0;
    let count=0,cursor;for(let page=0;page<MOST_PAGES;page++){const {tools=[],nextCursor}=await client.listTools(cursor?{cursor}:undefined);count+=tools.length;if(!(cursor=nextCursor))break}
    return count;
  };
  const running=asked();running.catch(()=>{});
  try{
    const tools=await Promise.race([running,new Promise((_,reject)=>{timer=setTimeout(()=>{late=true;reject(new Error("late"))},timeoutMs)})]);
    return is("works",null,{tools});
  }catch(error){return await meant(error,{server,url:filled.url,last:web.last,printed,late,hasKey,cover,timeoutMs,fetchFn:web.go})}
  finally{
    clearTimeout(timer);
    // One that never answered may also not end by itself when it is let go.
    if(late&&program?.pid)await endProcessTree({pid:program.pid});
    await client?.close().catch(()=>{});
  }
}
