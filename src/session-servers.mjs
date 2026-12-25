import { createHash, randomUUID } from "node:crypto";
import { networkInterfaces } from "node:os";
import { filledIn, reaches } from "./connections.mjs";
import { loopbackName } from "./local-request-guard.mjs";
import { bridgeFor } from "./mcp-bridge.mjs";

// What a session of a harness gets of the person's MCP servers, and what it goes without (docs/ui-spec/18-connections.md CONNECT-REACH-01, S3-41). The list
// says who gets a server (src/connections.mjs). Here each stands in the form its harness takes. Trebell Native calls them itself (src/native-mcp-broker.mjs).

// What a harness writes down of what it is handed is its own affair, and can be another with each version. So none gets a value that is hidden from the
// person: the small program stands before a program that has one, and before one with a folder where the harness has no place for that.
const TAKES_FOLDER=new Set(["codex"]);
/** What is known of a server that has to be answered before it can be of use, as the reason a thread goes without it. */
const holdsBack=known=>known?.state==="signed-out"?"signed-out":known?.state==="no-key"&&["asks-key","key-refused"].includes(known.why)?"asks-key":null;

/**
 * {servers, without, print} for a session of a harness, on this computer or in environmentId. A server of servers has its variables in their places;
 * hidden says that one of them is a secret or stands for one of this computer's. print is another one once the session is due another set.
 * env: this computer's variables. secretsOf(id): a server's secrets. knownOf(id): what is known of it. elsewhere: the address of a harness's server on
 * another computer, which no server of the list can reach.
 */
export function serversFor(list,harness,{environmentId=null,env=process.env,secretsOf=()=>({}),knownOf=()=>null,elsewhere=null}={}){
  const servers=[],without=[];
  for(const server of list){
    if(server.environmentId!==environmentId||!reaches(server,harness))continue;
    const leave=(why,facts={})=>without.push({server:server.name,id:server.id,why,facts});
    if(elsewhere){leave("elsewhere",{address:elsewhere});continue}
    const {missing,...filled}=filledIn(server,{env,secrets:secretsOf(server.id)});if(missing){leave("not-set",{names:missing});continue}
    const held=environmentId===null&&holdsBack(knownOf(server.id));if(held){leave(held);continue}
    servers.push({id:server.id,name:server.name,kind:server.kind,hidden:server.variables.some(({from})=>from!=="value"),...filled});
  }
  // A web service's headers are added at its address, where they are read anew: another key is no other set.
  const print=createHash("sha256").update(JSON.stringify(servers.map(server=>server.kind==="web"&&environmentId===null?[server.id,server.name]:server))).digest("hex");
  return {servers,without,print};
}

const asObject=env=>Object.fromEntries(env.map(({name,value})=>[name,value]));
/** Codex takes letters, digits, _ and - in a name, and none twice, its own settings' among them. */
function codexNames(servers,taken){
  const used=new Set(taken);
  return servers.map(({name})=>{
    const plain=name.replace(/[^A-Za-z0-9_-]/g,"_");let next=plain;for(let at=2;used.has(next);at++)next=`${plain}_${at}`;
    used.add(next);return next;
  });
}
/**
 * The servers as a harness takes them. address(id): an address of Trebell Code's own for one of them, for this session (src/mcp-address.mjs).
 * taken: the names Codex's own settings have. Cursor and its like get, beside a web service's address, what takes its place where they take none (otherwise).
 * there: the session runs on another computer or in a WSL system, where nothing of Trebell Code's stands between, and it calls a service itself.
 */
export function handed(servers,harness,{address,taken=[],there=false,bridge=bridgeFor}){
  const behind=server=>!there&&(server.hidden||server.folder!==null&&!TAKES_FOLDER.has(harness));
  const program=server=>behind(server)?bridge(address(server.id)):{command:server.command,args:[...server.args],env:server.env.map(item=>({...item})),...(server.folder===null?{}:{folder:server.folder})};
  const names=harness==="codex"?codexNames(servers,taken):servers.map(({name})=>name);
  const web=server=>there?{url:server.url,...(Object.keys(server.headers).length?{headers:server.headers}:{})}:{url:address(server.id)};
  const each=servers.map((server,at)=>({name:names[at],...(server.kind==="web"?web(server):program(server))}));
  if(harness==="codex")return Object.fromEntries(each.map(({name,url,headers,command,args,env,folder})=>[`mcp_servers.${name}`,url?{url,...(headers?{http_headers:headers}:{})}:{command,args,env:asObject(env),...(folder?{cwd:folder}:{})}]));
  if(harness==="claude")return Object.fromEntries(each.map(({name,url,headers,command,args,env})=>[name,url?{type:"http",url,...(headers?{headers}:{})}:{type:"stdio",command,args,env:asObject(env)}]));
  if(harness==="opencode")return each.map(({name,url,command,args,env})=>({name,config:url?{type:"remote",url,enabled:true,oauth:false}:{type:"local",command:[command,...args],environment:asObject(env),enabled:true}}));
  if(harness==="muse")return each.map(({name,url,command,args,env})=>url?{name,url}:{name,command,args,env});
  // No small program stands in for a service on another computer: a harness there that takes no web address goes without it.
  return each.map(({name,url,headers={},command,args,env})=>url?{type:"http",name,url,headers:Object.entries(headers).map(([header,value])=>({name:header,value})),otherwise:there?null:{name,...bridge(url)}}:{name,command,args,env});
}

/** What a thread's line says of a server it goes without, for a window that has no words of its own for it. */
export function withoutWords({server,why,facts={}},{harness="This harness"}={}){
  const names=facts.names??[],went=`Went without ${server}: `;
  return went+({
    "signed-out":"it needs you to sign in.","asks-key":"it wants a key.","not-set":`${names.join(", ")} ${names.length>1?"are":"is"} not set.`,
    elsewhere:`the OpenCode server at ${facts.address} runs on another computer.`,"not-taken":`${harness} takes no servers from Trebell Code.`,
  }[why]??"it did not start.");
}
/** The same line as an item of the turn it is about (WIRE-SHAPE-02, a notice): the thread keeps it as it keeps every word of a harness's own. */
export const withoutItem=({server,id,why,facts},harness)=>({
  type:"dynamicToolCall",id:`harness-notice:${randomUUID()}`,namespace:"agent",tool:withoutWords({server,why,facts},{harness}),arguments:{},status:"completed",contentItems:null,success:true,
  rawOutput:{level:"warning",without:{server,id,why,facts}},
});
/** Where a harness's own server answers, as a line names it, when that is another computer, and null for this one or none. */
export function addressElsewhere(url){
  let at;try{at=new URL(String(url??""))}catch{return null}
  const name=at.hostname.replace(/^\[|\]$/g,"");
  return loopbackName(at.hostname)||Object.values(networkInterfaces()).flat().some(({address})=>address===name)?null:at.host;
}
