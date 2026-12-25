import { randomBytes } from "node:crypto";
import { normalizeMcpServers } from "./mcp-registry.mjs";
import { MASK } from "./people-secrets.mjs";
import { HARNESS_SENDERS } from "./relay-thread-view.mjs";
import { carriesCredentials } from "./runtime-environment.mjs";
import { isSecretCliArgument, isSecretCliFlag, isSecretEnvironmentName, redactSecretText } from "./secret-redactor.mjs";

// The person's MCP servers, one list for every harness (docs/ui-spec/18-connections.md CONNECT-SERVERS-01, CONNECT-SERVER-01, S3-40), kept as the
// setting agentServers. The classic UI reads and writes one entry for each harness (mcpServers). Those are a view that is made of the list here:
// what changes in the view changes the list, and what the view cannot say stays in it.
//
// A server: {id, name, kind: "program" or "web", environmentId: null for this computer, on, for, rest, variables: [{name, from, value?}]}, and
// {command, args, folder} of a program or {url, headers: [{name, value}]} of a web service. on is its switch for every harness. for names single
// harnesses: true, false, or null for one it was taken from. rest says it for all others, those of tomorrow too.

export const MOST_SERVERS=100;
const MOST_LINES=64,LONGEST_NAME=60;
/** The harnesses the classic UI knows servers for, in the order their entries stand in its view. */
const VIEWED=Object.freeze({program:["native","claude","cursor","grok","antigravity","muse"],web:["native"]});
const NAME=/^[A-Za-z_][A-Za-z0-9_]*$/,PLACE=/\$\{([A-Za-z_][A-Za-z0-9_]*)\}/g,BEARER=/^Bearer \$\{([A-Za-z_][A-Za-z0-9_]*)\}$/;
export const newServerId=()=>"mcp-"+randomBytes(6).toString("hex");

/** A change that cannot be made: which field is wrong, and what its sentence names. Neither ever holds a value. */
export class ConnectionRefused extends Error{
  constructor(code,field,message,facts={}){super(message);this.code=code;this.field=field;this.facts=facts}
}

// ---- Who gets a server
/** Whether a server stands for a harness at all, switched on there or off. */
export const standsFor=(server,harness)=>server.for[harness]===undefined?server.rest:server.for[harness]!==null;
/** Whether it is switched on for a harness. Its own switch counts besides. */
export const onFor=(server,harness)=>server.for[harness]===undefined?server.rest:server.for[harness]===true;
export const reaches=(server,harness)=>server.on&&onFor(server,harness);
const reachesNone=server=>!server.rest&&!Object.values(server.for).includes(true);
/** One harness's switch turned as the classic UI turns it: its entry is on or off, and no other harness's changes with it. */
function turned(server,harness,on){
  if(!on){
    const off={...server,for:{...server.for,[harness]:false}};
    // Off for the last one it is off altogether, and its switch then gives it back to that one.
    return reachesNone(off)?{...server,on:false}:off;
  }
  if(server.on)return {...server,for:{...server.for,[harness]:true}};
  const others=VIEWED[server.kind].filter(name=>standsFor(server,name));
  return {...server,on:true,rest:false,for:{...server.for,...Object.fromEntries(others.map(name=>[name,false])),[harness]:true}};
}

// ---- The view the classic UI reads and writes
const placesIn=text=>[...String(text).matchAll(PLACE)].map(([,name])=>name);
/** The variable of this computer that holds a web service's key, where its key is sent the way the classic UI sends one. */
function bearerOf(server){
  const name=server.headers.map(header=>header.name.toLowerCase()==="authorization"?BEARER.exec(header.value)?.[1]:null).find(Boolean);
  return server.variables.some(variable=>variable.name===name&&variable.from==="computer")?name:null;
}
function entryOf(server,harness,id){
  const {name,environmentId}=server,enabled=reaches(server,harness);
  return server.kind==="web"?{id,name,type:"http",runtime:harness,environmentId:null,enabled,url:server.url,bearerTokenEnv:bearerOf(server)}
    :{id,name,type:"stdio",runtime:harness,environmentId,enabled,command:server.command,args:[...server.args],env:server.variables.filter(({from})=>from==="value").map(({name,value})=>({name,value}))};
}
/** Each server's entries in the view, with the server and the harness each is of. */
const viewed=list=>list.flatMap(server=>{
  const harnesses=VIEWED[server.kind].filter(harness=>standsFor(server,harness));
  return harnesses.map(harness=>({server,harness,entry:entryOf(server,harness,harness==="native"||harnesses.length===1?server.id:`${server.id}:${harness}`)}));
});
export const entriesOf=list=>viewed(list).map(({entry})=>entry);

const setUpOf=entry=>JSON.stringify(entry.type==="http"?[entry.name,entry.url,entry.bearerTokenEnv]:[entry.name,entry.command,entry.args,entry.env]);
const asRead=entry=>normalizeMcpServers([entry])[0]??null;
/** What an entry says of a server itself. before: the server it was, whose variables the view does not show stay. */
function setUpFrom(entry,before=null){
  if(entry.type==="http"){
    const kept=(before?.headers??[]).filter(header=>header.name.toLowerCase()!=="authorization"||!bearerOf(before)),variable=entry.bearerTokenEnv;
    return {
      url:entry.url,headers:[...kept,...(variable?[{name:"Authorization",value:`Bearer \${${variable}}`}]:[])],
      variables:[...(before?.variables??[]).filter(({name})=>name!==variable&&name!==(before&&bearerOf(before))),...(variable?[{name:variable,from:"computer"}]:[])],
    };
  }
  const names=new Set(entry.env.map(({name})=>name));
  return {command:entry.command,args:[...entry.args],folder:before?.folder??null,variables:[...(before?.variables??[]).filter(({name,from})=>from!=="value"&&!names.has(name)),...entry.env.map(({name,value})=>({name,from:"value",value}))]};
}
/** A new entry in the list: one more harness of the server that has the same name and set-up there, else a server of its own. */
function withNew(list,entry){
  const at=list.findIndex(server=>!standsFor(server,entry.runtime)&&server.environmentId===entry.environmentId&&(server.kind==="web")===(entry.type==="http")&&setUpOf(asRead(entryOf(server,entry.runtime,"-"))??{})===setUpOf(entry));
  if(at>=0){
    const server=list[at],next=entry.enabled?turned(server,entry.runtime,true):{...server,for:{...server.for,[entry.runtime]:false}};
    // Trebell Native's model sees a server's tools under the id of its entry, so that one stays the server's.
    return list.with(at,entry.runtime==="native"?{...next,id:entry.id}:next);
  }
  return [...list,{id:entry.id,name:entry.name,kind:entry.type==="http"?"web":"program",environmentId:entry.environmentId,on:entry.enabled,for:{[entry.runtime]:true},rest:false,...setUpFrom(entry)}];
}

/**
 * The first list, made once from the entries the classic UI kept. Entries of one name and set-up in the same place become one server, for the
 * harnesses they stood for and no other. Trebell Native's servers keep the order they had, as its model sees their tools in it.
 */
export function listFrom(entries){
  const given=normalizeMcpServers(entries),list=given.reduce(withNew,[]),order=given.filter(({runtime})=>runtime==="native").map(({id})=>id);
  const natives=order.map(id=>list.find(server=>server.id===id));let next=0;
  return list.map(server=>order.includes(server.id)?natives[next++]:server);
}
/** The list with one entry of the view changed, added or, with entry null, taken away. runtime says which harness is meant, whatever the id ends in. */
export function withEntry(list,{id,runtime,entry}){
  const found=viewed(list).find(item=>item.harness===runtime&&[item.entry.id,item.server.id,`${item.server.id}:${runtime}`].includes(id)),next=entry&&asRead({...entry,id,runtime});
  if(entry&&!next)throw entry.type==="http"?new ConnectionRefused("bad-address","url","Use a plain http:// or https:// address without a user name, a password or a key in it."):new ConnectionRefused("no-command","command","Name the server and its program.");
  if(!found){
    if(!next)return list;
    const longer=withNew(list,next);if(longer.length>Math.max(MOST_SERVERS,list.length))throw tooMany();
    return longer;
  }
  const {server}=found,at=list.indexOf(server);
  if(!next){
    const without={...server,for:{...server.for,[runtime]:null}};
    // It goes from the list with the last harness it stands for.
    if(!without.rest&&!Object.values(without.for).some(on=>on!==null))return list.toSpliced(at,1);
    return list.with(at,without.on&&reachesNone(without)?{...without,on:false,for:Object.fromEntries(Object.entries(without.for).map(([name,on])=>[name,on===false?true:on]))}:without);
  }
  const before=asRead(found.entry);let changed=server;
  if(!before||setUpOf(before)!==setUpOf(next)){
    const setUp=setUpFrom(next,server);
    // An option the view shows with a variable in it comes back as it was read. Only one that was changed is another one.
    if(before&&JSON.stringify(before.args)===JSON.stringify(next.args))setUp.args=server.args;
    changed={...server,...setUp,name:next.name};
  }
  return list.with(at,next.enabled===found.entry.enabled?changed:turned(changed,runtime,next.enabled));
}
/** The list after the whole view was sent back, as a classic window of before sends it: each entry that differs from the view is a change. */
export function withView(list,entries){
  const next=normalizeMcpServers(entries),before=normalizeMcpServers(entriesOf(list)),keyOf=({id,runtime})=>runtime+"\0"+id,left=new Map(next.map(entry=>[keyOf(entry),entry]));
  let changed=list;
  for(const entry of before){
    const now=left.get(keyOf(entry));left.delete(keyOf(entry));
    if(!now)changed=withEntry(changed,{id:entry.id,runtime:entry.runtime,entry:null});
    else if(JSON.stringify(now)!==JSON.stringify(entry))changed=withEntry(changed,{id:entry.id,runtime:entry.runtime,entry:now});
  }
  for(const entry of left.values())changed=withEntry(changed,{id:entry.id,runtime:entry.runtime,entry});
  return changed;
}

// ---- What a server is, as it is typed
const tooMany=()=>new ConnectionRefused("too-many",null,`The list takes ${MOST_SERVERS} servers at most.`);
const record=value=>value!==null&&typeof value==="object"&&!Array.isArray(value);
/** Whether Trebell Code would cover something in a text before it showed it. What stands for a variable (${NAME}) is no secret. */
const covers=text=>redactSecretText(String(text).replace(PLACE,""),{forPeople:true}).includes(MASK);
const secretValue=value=>carriesCredentials(value)||covers(value);
const secretHeader=name=>/^(?:authorization|proxy-authorization|cookie)$/i.test(name)||isSecretEnvironmentName(name.replace(/-/g,"_"));
/** How a text names a variable in place of a secret, for a sentence that says how to write it. */
const placeFor=name=>`\${${name.replace(/^-+/,"").replace(/[^A-Za-z0-9]+/g,"_").replace(/^(?=\d)|^_+|_+$/g,"").toUpperCase()||"KEY"}}`;
const reserved=name=>/^trebell(?:_|$)/i.test(name.trim());

function nameFrom(value,list,id){
  const name=String(value??"").trim().slice(0,LONGEST_NAME);
  if(!name)throw new ConnectionRefused("no-name","name","A server needs a name.");
  if(reserved(name))throw new ConnectionRefused("name-own","name","Trebell Code uses this name itself.");
  if(list.some(server=>server.id!==id&&server.environmentId===null&&server.name.toLowerCase()===name.toLowerCase()))throw new ConnectionRefused("name-taken","name","Another server has this name.");
  return name;
}
function addressFrom(value){
  const url=String(value??"").trim().slice(0,4000);let parsed;
  // A variable in an address stands in it as it is written, which no address would.
  try{parsed=new URL(url.replace(PLACE,"x"))}catch{throw new ConnectionRefused("bad-address","url","This is not a web address.")}
  if(!["http:","https:"].includes(parsed.protocol))throw new ConnectionRefused("bad-address","url","This is not a web address.");
  const secret=refused=>new ConnectionRefused("address-has-key","url",`The address has a secret in it. Save it under Variables, and write ${refused} in its place.`,{example:refused});
  if(parsed.username||parsed.password)throw secret("${KEY}");
  for(const part of (url.split("?")[1]??"").split("#")[0].split("&")){
    const [name,...rest]=part.split("="),given=rest.join("=").replace(PLACE,"");
    if(given&&(/(?:token|key|secret|password|credential|authorization|cookie)/i.test(name)||covers(part)))throw secret(placeFor(name));
  }
  if(covers(url))throw secret("${KEY}");
  return url;
}
function optionsFrom(value){
  const args=(Array.isArray(value)?value:[]).slice(0,MOST_LINES).map(arg=>String(arg??"").slice(0,4000)).filter(Boolean);
  args.forEach((arg,at)=>{
    const flag=/^--?[^\s=]+/.exec(arg)?.[0]??null,own=isSecretCliArgument(arg)&&arg.includes("=")&&arg.slice(arg.indexOf("=")+1).replace(PLACE,"");
    const follows=at>0&&isSecretCliFlag(args[at-1])&&arg.replace(PLACE,"");
    if(!own&&!follows&&!covers(arg))return;
    const option=follows?args[at-1]:flag??(at>0&&/^-/.test(args[at-1])?args[at-1]:arg.split(/[\s:=]/)[0]),example=placeFor(option);
    throw new ConnectionRefused("option-secret","args",`${option} has a secret in it. Save it under Variables, and write ${example} in its place.`,{option,example});
  });
  return args;
}
function headersFrom(value){
  const headers=(Array.isArray(value)?value:[]).slice(0,MOST_LINES).map(header=>({name:String(header?.name??"").trim().slice(0,200),value:String(header?.value??"").trim().slice(0,4000)})).filter(({name})=>name);
  const secrets=headers.filter(({name,value})=>value.replace(/^(?:Bearer|Basic|Token)\s+/i,"").replace(PLACE,"").trim()&&(secretHeader(name)||covers(value))).map(({name})=>name);
  if(secrets.length){
    const example=placeFor(secrets[0]);
    throw new ConnectionRefused("header-secret","headers",`${secrets.join(", ")} has a secret in it. Save it under Variables, and write ${example} in its place.`,{names:secrets,example});
  }
  return headers;
}
/** The variables as they are kept, and the values of the secrets among them, which are kept elsewhere. A secret with no value named keeps the one it has. */
function variablesFrom(value){
  const variables=[],secrets={},wrong={"bad-variable":[],"name-needs-secret":[],"value-needs-secret":[]},seen=new Set();
  for(const item of (Array.isArray(value)?value:[]).slice(0,MOST_LINES)){
    const name=String(item?.name??"").trim(),from=item?.from;if(!name&&!item?.value)continue;
    if(!NAME.test(name)||seen.has(name)||!["value","computer","secret"].includes(from)){wrong["bad-variable"].push(name);continue}
    seen.add(name);
    if(from==="secret"){variables.push({name,from});if(typeof item.value==="string"&&item.value!=="")secrets[name]=item.value.slice(0,12_000);continue}
    if(from==="computer"){variables.push({name,from});continue}
    const text=String(item.value??"").slice(0,12_000);
    if(isSecretEnvironmentName(name))wrong["name-needs-secret"].push(name);else if(secretValue(text))wrong["value-needs-secret"].push(name);
    variables.push({name,from,value:text});
  }
  const words={"bad-variable":names=>`${names} cannot be a name. Use letters, digits and _, with no digit first.`,"name-needs-secret":names=>`${names} looks like a secret. Switch on “Secret” for it.`,"value-needs-secret":names=>`The value of ${names} has a secret in it. Switch on “Secret” for it.`};
  for(const [code,names] of Object.entries(wrong))if(names.length)throw new ConnectionRefused(code,"variables",words[code](names.join(", ")),{names});
  return {variables,secrets};
}
/** Refuses a ${NAME} that no variable of the server has. */
function checkPlaces(server){
  const known=new Set(server.variables.map(({name})=>name)),fields=server.kind==="web"?[["url",[server.url]],["headers",server.headers.map(({value})=>value)]]:[["args",server.args]];
  for(const [field,texts] of fields){
    const names=[...new Set(texts.flatMap(placesIn))].filter(name=>!known.has(name));
    if(names.length)throw new ConnectionRefused("no-variable",field,`${names.join(", ")} is used here and does not stand under Variables.`,{names});
  }
}

const SET_UP={program:["command","args","folder"],web:["url","headers"]};
/** Fields as they were typed, kept: {server, secrets}. before: the server they change; fields that are not named stay. */
function made(before,typed,list){
  const server={...before},secrets={};
  if(Object.hasOwn(typed,"name")||!server.name)server.name=nameFrom(typed.name,list,server.id);
  if(Object.hasOwn(typed,"variables")){const next=variablesFrom(typed.variables);server.variables=next.variables;Object.assign(secrets,next.secrets)}
  if(server.kind==="web"){
    if(Object.hasOwn(typed,"url")||server.url===undefined)server.url=addressFrom(typed.url);
    if(Object.hasOwn(typed,"headers"))server.headers=headersFrom(typed.headers);
  }else{
    if(Object.hasOwn(typed,"command")||server.command===undefined)server.command=String(typed.command??"").trim().slice(0,4000);
    if(!server.command)throw new ConnectionRefused("no-command","command","Name the program.");
    if(Object.hasOwn(typed,"args"))server.args=optionsFrom(typed.args);
    if(Object.hasOwn(typed,"folder"))server.folder=String(typed.folder??"").trim().slice(0,4000)||null;
  }
  checkPlaces(server);
  return {server,secrets};
}
/** Adds a server for this computer: {list, server, secrets}. project: it counts there alone, so its own switch is off. */
export function withAdded(list,typed,{id=newServerId(),project=null}={}){
  if(!record(typed)||!["program","web"].includes(typed.kind))throw new ConnectionRefused("nothing-found",null,"This is neither a web address, nor a command, nor the JSON of a server.");
  if(list.length>=MOST_SERVERS)throw tooMany();
  const empty={id,name:"",kind:typed.kind,environmentId:null,on:project===null,for:{},rest:true,...(typed.kind==="web"?{headers:[]}:{args:[],folder:null}),variables:[]};
  const {server,secrets}=made(empty,Object.fromEntries(["name","variables",...SET_UP[typed.kind]].filter(field=>Object.hasOwn(typed,field)).map(field=>[field,typed[field]])),list);
  return {list:[...list,server],server,secrets};
}
/** Changes one server's fields: its set-up, its switch, or a harness's under for. {list, server, secrets, setUp: whether what it runs on changed}. */
export function withFields(list,id,fields){
  const at=list.findIndex(server=>server.id===id&&server.environmentId===null);if(at<0)throw gone();
  if(!record(fields))throw new ConnectionRefused("no-change",null,"A change names what it changes.");
  const before=list[at],typed=Object.fromEntries(Object.entries(fields).filter(([field])=>["name","variables",...SET_UP[before.kind]].includes(field))),{server,secrets}=made(before,typed,list);
  if(Object.hasOwn(fields,"on")){if(typeof fields.on!=="boolean")throw new ConnectionRefused("no-change","on","A server is switched on or off.");server.on=fields.on}
  if(Object.hasOwn(fields,"for")){
    const known=name=>HARNESS_SENDERS.includes(name)||/^[a-z0-9][a-z0-9-]{0,79}$/.test(name);
    if(!record(fields.for)||!Object.entries(fields.for).every(([name,on])=>known(name)&&typeof on==="boolean"))throw new ConnectionRefused("no-change","for","A harness gets a server or it does not.");
    server.for={...server.for,...fields.for};
  }
  return {list:list.with(at,server),server,secrets,setUp:Object.keys(typed).some(field=>field!=="name")||Object.keys(secrets).length>0};
}
export function withRemoved(list,id){
  const at=list.findIndex(server=>server.id===id&&server.environmentId===null);if(at<0)throw gone();
  return list.toSpliced(at,1);
}
const gone=()=>new ConnectionRefused("no-server",null,"This server is not in the list any more.");

/** The saved list as it can be used, or null where there is none yet. A server that is not whole is left out. */
export function normalizeServers(value){
  if(!Array.isArray(value))return null;
  const ids=new Set(),texts=list=>(Array.isArray(list)?list:[]).filter(item=>typeof item==="string"),known=["value","computer","secret"];
  return value.flatMap(raw=>{
    if(!record(raw)||typeof raw.id!=="string"||!raw.id||ids.has(raw.id)||typeof raw.name!=="string"||!["program","web"].includes(raw.kind)||typeof (raw.kind==="web"?raw.url:raw.command)!=="string")return [];
    ids.add(raw.id);
    const variables=(Array.isArray(raw.variables)?raw.variables:[]).filter(item=>record(item)&&NAME.test(item.name)&&known.includes(item.from)).map(({name,from,value})=>from==="value"?{name,from,value:String(value??"")}:{name,from});
    const chosen=Object.fromEntries(Object.entries(record(raw.for)?raw.for:{}).filter(([,on])=>on===null||typeof on==="boolean"));
    const same={id:raw.id,name:raw.name,kind:raw.kind,environmentId:typeof raw.environmentId==="string"&&raw.environmentId?raw.environmentId:null,on:raw.on!==false,for:chosen,rest:raw.rest===true};
    return [raw.kind==="web"?{...same,url:raw.url,headers:(Array.isArray(raw.headers)?raw.headers:[]).filter(item=>record(item)&&typeof item.name==="string").map(({name,value})=>({name,value:String(value??"")})),variables}
      :{...same,command:raw.command,args:texts(raw.args),folder:typeof raw.folder==="string"&&raw.folder?raw.folder:null,variables}];
  });
}

// ---- What a harness is given
/** A server with every variable in its place, or the names it lacks: {missing} or {command, args, folder, env} or {url, headers}. */
export function filledIn(server,{env=process.env,secrets={}}={}){
  const values=new Map(server.variables.map(({name,from,value})=>[name,from==="value"?value:(from==="computer"?env[name]:secrets[name])??""])),missing=server.variables.filter(({name,from})=>from!=="value"&&!values.get(name)).map(({name})=>name);
  if(missing.length)return {missing};
  const fill=text=>text.replace(PLACE,(whole,name)=>values.get(name)??whole);
  return server.kind==="web"?{url:fill(server.url),headers:Object.fromEntries(server.headers.map(({name,value})=>[name,fill(value)]))}
    :{command:server.command,args:server.args.map(fill),folder:server.folder,env:[...values].map(([name,value])=>({name,value}))};
}
/**
 * The entries of the view as sessions take them, each with its variables in their places. One that lacks a variable is left out, never started
 * without it. secretsOf(id): the secrets of a server.
 */
export function sessionEntries(list,{env=process.env,secretsOf=()=>({})}={}){
  return viewed(list).flatMap(({server,entry})=>{
    if(!server.variables.some(({from})=>from!=="value")&&server.kind!=="web")return [server.args.some(arg=>PLACE.test(arg))?{...entry,args:filledIn(server,{env}).args}:entry];
    const filled=filledIn(server,{env,secrets:secretsOf(server.id)});if(filled.missing)return [];
    return [server.kind==="web"?{...entry,url:filled.url,bearerTokenEnv:null,...(server.headers.length?{headers:filled.headers}:{})}:{...entry,args:filled.args,env:filled.env}];
  });
}
