import { ConnectionSecrets } from "./connection-secrets.mjs";
import { ConnectionRefused, filledIn, sessionEntries, withAdded, withEntry, withFields, withRemoved } from "./connections.mjs";
import { placedHomeFolder } from "./local-home-path.mjs";
import { McpAddresses } from "./mcp-address.mjs";
import { askServer, meant } from "./mcp-ask.mjs";
import { SettingNotSaved } from "./new-settings.mjs";
import { trebellHome } from "./paths.mjs";
import { handed, serversFor } from "./session-servers.mjs";

// The person's MCP servers as the windows read and change them, one server at a time (docs/ui-spec/18-connections.md CONNECT-SERVERS-01,
// CONNECT-SERVER-01, CONNECT-KEYS-01, S3-40, S3-42, S3-44), and as each harness's session takes them. What is known of a server is what the last
// one who asked it learned: a thread that used it, or a press. Reading the list starts nothing.

const AT_ONCE=6;
/** The variable a web service's own key is kept as, and the header it goes in. */
const KEY="KEY",KEY_HEADER={name:"Authorization",value:"Bearer ${KEY}"};
const refusal=(code,message,more={})=>({status:400,value:{error:message,code,...more}});
const NOT_TESTED=new Set([408,429]);

export class Connections{
  #known=new Map();#asking=new Map();#closed=false;
  /**
   * state: the settings' store. baseEnv(): what every program gets besides its own variables. tell(params): a trebell/connection/changed for each
   * window that takes it. ask: how a server is asked, for tests. base(): where this server answers a harness of this computer.
   */
  constructor({state,env=process.env,secrets=new ConnectionSecrets({env}),baseEnv=()=>({}),tell=()=>{},ask=askServer,base=()=>"",version="0.0.0",fetchFn=fetch,now=()=>Date.now(),log=()=>{}}){
    Object.assign(this,{state,env,secrets,baseEnv,ask,version,fetchFn,now,log});this.tell=params=>{try{tell(params)}catch(error){log("Could not tell the windows of a connection: "+(error?.message??error))}};
    this.addresses=new McpAddresses({
      base,entryOf:id=>this.#entryNow(id),fetchFn,cover:text=>this.cover(text),log,
      told:(id,{tools,error,last,entry})=>void (error?this.learnedFrom({id,url:entry?.url,headers:entry?.headers},{error,last}):this.learned(id,{state:"works",tools})),
    });
  }

  // ---- What stands in the list
  #all(){return this.state.settings().agentServers??[]}
  #server(id){return this.#all().find(server=>server.id===id&&server.environmentId===null)??null}
  #filled(server,more={}){return filledIn(server,{env:this.env,secrets:{...this.secrets.of(server.id),...more}})}
  /** The entries sessions take, in the classic view's form with every variable in its place. One that lacks a variable is left out. */
  sessionEntries(){return sessionEntries(this.#all(),{env:this.env,secretsOf:id=>this.secrets.of(id)})}
  #entryNow(id){const server=this.#all().find(item=>item.id===id);if(!server)return null;const {missing,...entry}=this.#filled(server);return missing?null:entry}
  /** What a session of a harness would get now, and what it would go without (CONNECT-REACH-01). */
  standing(harness,{environmentId=null,elsewhere=null}={}){return serversFor(this.#all(),harness,{environmentId,elsewhere,env:this.env,secretsOf:id=>this.secrets.of(id),knownOf:id=>this.#known.get(id)??null})}
  /**
   * What a session of a harness gets, in the form it takes, with addresses of Trebell Code's own that are good until close(). due(): whether it should get
   * another set by now; renew(): works that out, where a server that stays as it was keeps its address. as: the form, where it is not the harness's usual one.
   */
  forSession(harness,{environmentId=null,elsewhere=null,taken=[],as=harness}={}){
    const target={environmentId,elsewhere},open=new Map(),given={harness};
    const end=id=>{open.get(id)?.made.close();open.delete(id)};
    given.renew=()=>{
      const {servers,without,print}=this.standing(harness,target),now=new Map(servers.map(server=>[server.id,server.kind==="web"?server.name:JSON.stringify(server)]));
      for(const [id,{print:was}] of open)if(now.get(id)!==was)end(id);
      const address=id=>{if(!open.has(id))open.set(id,{print:now.get(id),made:this.addresses.issue(id)});return open.get(id).made.url};
      return Object.assign(given,{servers:handed(servers,as,{address,taken,there:environmentId!==null}),without,print});
    };
    given.due=()=>{const {print,without}=this.standing(harness,target);given.without=without;return print!==given.print};
    given.close=()=>{given.closed=true;for(const id of [...open.keys()])end(id)};
    return given.renew();
  }
  /** What a thread goes without, as its last message found it: each server with its reason, and whether a message before that one went without it for that already. */
  withoutOf(threadId){return this.state.threadMeta(threadId)?.goesWithout??[]}
  /** A message of the thread goes without these. Answers those its turn has to say, the ones that are new or have another reason, and tells the windows (WIRE-CONNECT-01). */
  goesWithout(threadId,without){
    const before=this.withoutOf(threadId),now=without.map(({server,id,why,facts})=>({server,id,why,facts,own:null,told:before.some(held=>held.id===id&&held.why===why)}));
    if(JSON.stringify(now)!==JSON.stringify(before)){this.state.updateThreadMeta(threadId,{goesWithout:now});this.tell({threadId,without:now})}
    return now.filter(({told})=>!told);
  }
  /** Text without the secrets of the person's servers, for what one of them printed. */
  cover(text){
    let shown=String(text??"");
    for(const server of this.#all())for(const {name,from} of server.variables){
      const value=from==="secret"?this.secrets.of(server.id)[name]:from==="computer"?this.env[name]:null;if(value&&value.length>3)shown=shown.replaceAll(value,"[redacted]");
    }
    return shown;
  }
  /** A server as every answer and every push has it. No value of a secret, nor of a variable of this computer, is in it. */
  #described(server){
    const {variables,environmentId,...own}=server,missing=this.#filled(server).missing,known=this.#known.get(server.id);
    const stands=!server.on?{state:"off"}:missing?{state:"no-key",why:"not-set",facts:{names:missing}}:this.#asking.has(server.id)?{state:"starting"}:known??{state:"unread"};
    return {
      ...own,for:Object.fromEntries(Object.entries(own.for).map(([harness,on])=>[harness,on===true])),
      variables:variables.map(({name,from,value})=>from==="value"?{name,from,value}:from==="computer"?{name,from,set:Boolean(this.env[name])}:{name,from,saved:this.secrets.has(server.id,name)}),
      state:stands.state,why:stands.why??null,facts:stands.facts??{},said:stands.said??null,tools:known?.tools??null,checkedAtMs:known?.checkedAtMs??null,own:[],
    };
  }
  list(){return {readAtMs:this.now(),servers:this.#all().filter(({environmentId})=>environmentId===null).map(server=>this.#described(server)),keysUnreadable:this.secrets.unreadable}}

  // ---- What is known of each
  #tellOf(id){const server=this.#server(id);if(server&&!this.#closed)this.tell({server:this.#described(server)})}
  /** What somebody learned of a server: {state, why, facts, said, tools}. A thread's word counts as a press's does. */
  learned(id,{state,why=null,facts={},said=null,tools=null}){
    if(!this.#server(id))return;
    this.#known.set(id,{state,why,facts,said,tools,checkedAtMs:this.now()});this.#tellOf(id);
  }
  /** What a session that used a server learned: how many tools it has, or the error it met. entry: the server as the session had it. */
  async learnedFrom(entry,{tools=null,error=null,last,printed}){
    const server=this.#server(entry.id);if(!server)return;
    if(!error)return this.learned(server.id,{state:"works",tools});
    const hasKey=Object.keys(entry.headers??{}).length>0;this.learned(server.id,await meant(error,{server,url:entry.url,last,printed,hasKey,cover:text=>this.cover(text),fetchFn:this.fetchFn}));
  }
  /** Asks a server now, unless it is off or lacks a variable. A question asked again while one is on its way takes its place. */
  async look(id){
    const server=this.#server(id),filled=server&&this.#filled(server);if(!server?.on||filled.missing||this.#closed){this.#asking.delete(id);return}
    const turn={};this.#asking.set(id,turn);this.#tellOf(id);
    const outcome=await this.#askNow(server,filled);
    if(this.#asking.get(id)!==turn)return;
    this.#asking.delete(id);this.learned(id,outcome);
  }
  #askNow(server,filled){
    const home=trebellHome(this.env),folder=filled.folder?placedHomeFolder(filled.folder):null,hasKey=server.kind==="web"&&server.headers.some(({value})=>value.includes("${"));
    return this.ask(server,{...filled,...(folder?{folder}:{})},{env:this.baseEnv(),folder:home,version:this.version,fetchFn:this.fetchFn,cover:text=>this.cover(text),hasKey})
      .catch(error=>{this.log("Could not ask an MCP server: "+this.cover(error?.message??error));return {state:"failed",why:"refused",facts:{},said:null,tools:null}});
  }
  /** Asks every server that is on, some at a time. */
  async lookAll(){
    const ids=this.#all().filter(({on,environmentId})=>on&&environmentId===null).map(({id})=>id);
    await Promise.all(Array.from({length:Math.min(AT_ONCE,ids.length)},async()=>{while(ids.length)await this.look(ids.shift())}));
  }

  // ---- What changes it
  /** After any change of the list: what was known or secret of a server that is gone goes with it, and the windows read the list again. */
  changed(){
    const ids=new Set(this.#all().map(({id})=>id));
    for(const id of this.#known.keys())if(!ids.has(id))this.#known.delete(id);
    for(const id of this.#asking.keys())if(!ids.has(id))this.#asking.delete(id);
    try{this.secrets.only(ids)}catch(error){this.log(error.message)}
    this.tell({list:true});
  }
  /** Saves a server's set-up with its secrets. Secrets that could not be kept change nothing of the list. */
  #save({list,server,secrets}){
    const before=this.secrets.of(server.id),names=server.variables.filter(({from})=>from==="secret").map(({name})=>name);
    this.secrets.keep(server.id,secrets,names);
    try{this.state.setServers(list)}catch(error){this.secrets.keep(server.id,before,Object.keys(before));throw error}
    this.changed();
  }
  #change(body){
    const {action,id}=body??{},list=this.#all();
    if(action==="add"){const added=withAdded(list,body.server);this.#save(added);void this.look(added.server.id);return {server:this.#described(added.server)}}
    if(action==="set"){
      const was=this.#server(id)?.on,next=withFields(list,id,body.fields);this.#save(next);
      if(next.setUp){this.#known.delete(id);this.#asking.delete(id)}
      if(next.setUp||next.server.on&&!was)void this.look(id);else this.#tellOf(id);
      return {server:this.#described(next.server)};
    }
    if(action==="remove"){this.state.setServers(withRemoved(list,id));this.changed();return {removed:id}}
    if(action==="entry"){
      const next=withEntry(list,{id:String(id??""),runtime:String(body.runtime??""),entry:body.entry??null});if(next!==list){this.state.setServers(next);this.changed()}
      return {mcpServers:this.state.settings().mcpServers};
    }
    throw new ConnectionRefused("no-change",null,"A change names what it changes.");
  }
  // A web service's key is tried before it is kept: with it the service answers, or it refuses, or nobody knows (SETTINGS-KEY-01).
  async #key({id,value}){
    const server=this.#server(id);if(!server)throw new ConnectionRefused("no-server",null,"This server is not in the list any more.");
    if(server.kind!=="web")throw new ConnectionRefused("no-change",null,"Only a web service takes a key by itself.");
    const kept=this.secrets.has(id,KEY);
    if(value===null){this.secrets.keep(id,{[KEY]:""},Object.keys(this.secrets.of(id)));this.#known.delete(id);this.#tellOf(id);return {status:200,value:{server:this.#described(server)}}}
    const key=String(value??"").trim().replace(/^Bearer\s+/i,"");if(!key)throw new ConnectionRefused("no-key","value","Type or paste the key.");
    // The key takes the place of whatever was sent as one.
    const named=new Set(server.headers.filter(({name})=>name.toLowerCase()==="authorization").flatMap(({value:text})=>[...text.matchAll(/\$\{(\w+)\}/g)].map(([,name])=>name)));
    const next={...server,headers:[...server.headers.filter(({name})=>name.toLowerCase()!=="authorization"),KEY_HEADER],variables:[...server.variables.filter(({name})=>name!==KEY&&!named.has(name)),{name:KEY,from:"secret"}]};
    const filled=this.#filled(next,{[KEY]:key});if(filled.missing)throw new ConnectionRefused("not-set","variables",`${filled.missing.join(", ")} is not set.`,{names:filled.missing});
    const outcome=await this.#askNow(next,filled),{status=null,why}=outcome,reason=outcome.said&&outcome.said.replaceAll(key,"[redacted]");
    if(outcome.state!=="works"){
      const refused=why==="key-refused"&&!NOT_TESTED.has(status);
      return refusal(refused?"key-refused":"key-not-tested",refused?`${server.name} refused this key${reason?": "+reason:"."}`:`Could not test this key, so it was not saved${reason?": "+reason:"."}`,{status,reason,kept});
    }
    // The list may have changed while the service answered: only this server's own fields do.
    const now=withFields(this.#all(),id,{});this.#save({list:now.list.map(item=>item.id===id?{...item,headers:next.headers,variables:next.variables}:item),server:next,secrets:{[KEY]:key}});this.learned(id,outcome);
    return {status:200,value:{server:this.#described(this.#server(id))}};
  }
  /** One change of one server, as POST /api/connections takes it: {status, value}. */
  async change(body){
    try{return body?.action==="key"?await this.#key(body):{status:200,value:this.#change(body)}}
    catch(error){
      if(error instanceof ConnectionRefused)return refusal(error.code,error.message,{field:error.field,facts:error.facts});
      if(error?.code==="keys-unreadable")return refusal(error.code,error.message);
      if(error instanceof SettingNotSaved)return {status:500,value:{error:error.message,code:error.code}};
      throw error;
    }
  }
  close(){this.#closed=true;this.#asking.clear();this.addresses.close()}
}
