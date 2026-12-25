import { createHash } from "node:crypto";
import { filledIn, reaches } from "./connections.mjs";
import { bridgeFor } from "./mcp-bridge.mjs";

// What a session of a harness gets of the person's MCP servers, and what it goes without (docs/ui-spec/18-connections.md CONNECT-REACH-01, S3-41). The list
// says who gets a server (src/connections.mjs). Here each stands in the form its harness takes. Trebell Native calls them itself (src/native-mcp-broker.mjs).

// A harness that may write what it is handed into files of its own never gets a value that is hidden from the person: the small program stands before such
// a program. The same goes for a folder, where a harness has no place for one.
const HANDS_ON=new Set(),TAKES_FOLDER=new Set(["codex"]);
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
  const print=createHash("sha256").update(JSON.stringify(servers.map(({headers:_added,...server})=>server.kind==="web"?[server.id,server.name]:server))).digest("hex");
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
 */
export function handed(servers,harness,{address,taken=[],bridge=bridgeFor}){
  const behind=server=>server.hidden&&!HANDS_ON.has(harness)||server.folder!==null&&!TAKES_FOLDER.has(harness);
  const program=server=>behind(server)?bridge(address(server.id)):{command:server.command,args:[...server.args],env:server.env.map(item=>({...item})),...(server.folder===null?{}:{folder:server.folder})};
  const names=harness==="codex"?codexNames(servers,taken):servers.map(({name})=>name);
  const each=servers.map((server,at)=>server.kind==="web"?{name:names[at],url:address(server.id)}:{name:names[at],...program(server)});
  if(harness==="codex")return Object.fromEntries(each.map(({name,url,command,args,env,folder})=>[`mcp_servers.${name}`,url?{url}:{command,args,env:asObject(env),...(folder?{cwd:folder}:{})}]));
  if(harness==="claude")return Object.fromEntries(each.map(({name,url,command,args,env})=>[name,url?{type:"http",url}:{type:"stdio",command,args,env:asObject(env)}]));
  if(harness==="opencode")return each.map(({name,url,command,args,env})=>({name,config:url?{type:"remote",url,enabled:true,oauth:false}:{type:"local",command:[command,...args],environment:asObject(env),enabled:true}}));
  if(harness==="muse")return each.map(({name,url,command,args,env})=>url?{name,url}:{name,command,args,env});
  return each.map(({name,url,command,args,env})=>url?{type:"http",name,url,headers:[],otherwise:{name,...bridge(url)}}:{name,command,args,env});
}

/** What a thread's line says of a server it goes without, for a window that has no words of its own for it. */
export function withoutWords({server,why,facts={}},{harness="This harness"}={}){
  const names=facts.names??[],went=`Went without ${server}: `;
  return went+({
    "signed-out":"it needs you to sign in.","asks-key":"it wants a key.","not-set":`${names.join(", ")} ${names.length>1?"are":"is"} not set.`,
    elsewhere:`the OpenCode server at ${facts.address} runs on another computer.`,"not-taken":`${harness} takes no servers from Trebell Code.`,
  }[why]??"it did not start.");
}
