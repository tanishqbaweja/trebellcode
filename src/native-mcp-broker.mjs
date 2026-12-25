import { connectWeb, watchedFetch } from "./mcp-ask.mjs";

// The MCP client modules (with the zod schemas of every MCP message) load with the first Native session that has an MCP server to
// connect, not with the server (budget B25).
let mcpClientModules=null;
function loadMcpClient(){
  return mcpClientModules??=Promise.all([
    import("@modelcontextprotocol/sdk/client/index.js"),
    import("@modelcontextprotocol/sdk/client/stdio.js"),
    import("@modelcontextprotocol/sdk/client/streamableHttp.js"),
    import("@modelcontextprotocol/sdk/shared/stdio.js"),
    import("@modelcontextprotocol/sdk/types.js"),
  ]).then(([client,stdio,http,shared,types])=>({
    Client:client.Client,StdioClientTransport:stdio.StdioClientTransport,StreamableHTTPClientTransport:http.StreamableHTTPClientTransport,
    ReadBuffer:shared.ReadBuffer,serializeMessage:shared.serializeMessage,ElicitRequestSchema:types.ElicitRequestSchema,
  }));
}

const MAX_TOOLS_PER_SERVER=100;
const MAX_TOTAL_TOOLS=200;
const MAX_TOOL_TEXT=128*1024;
const MAX_RESOURCES_PER_SERVER=100;
const MAX_TOTAL_RESOURCES=200;
const MAX_RESOURCE_TEXT=256*1024;
const DISCOVERY_NAMESPACE="trebell_mcp";
const DISCOVERY_TOOL="discover";
const CALL_TOOL="call";
const DISCOVERY_RESOURCES_TOOL="discover_resources";
const READ_RESOURCE_TOOL="read_resource";
const DISCOVERY_DEFINITION=Object.freeze({
  namespace:DISCOVERY_NAMESPACE,name:DISCOVERY_TOOL,description:"Search configured MCP capabilities and return matching tool metadata/schemas without changing the model tool manifest.",source:"mcp-discovery",
  inputSchema:{type:"object",properties:{query:{type:"string",description:"What capability or action is needed."},limit:{type:"integer",minimum:1,maximum:20}},required:["query"],additionalProperties:false},
  policy:{kind:"read",riskLevel:"low",reversibility:"not-applicable",idempotent:true,externalSideEffect:false,asyncSafe:true},
  requirements:{desktop:false,workspace:false,project:false,fullAccess:false,delegation:false},rawDefinition:{discovery:true},
});
const CALL_DEFINITION=Object.freeze({
  namespace:DISCOVERY_NAMESPACE,name:CALL_TOOL,description:"Invoke one MCP tool returned by trebell_mcp/discover without changing the provider-visible tool manifest.",source:"mcp-invoke",
  inputSchema:{type:"object",properties:{
    namespace:{type:"string",description:"MCP server namespace returned by discover."},
    name:{type:"string",description:"MCP tool name returned by discover."},
    arguments:{type:"object",description:"Arguments matching the inputSchema returned by discover."},
  },required:["namespace","name","arguments"],additionalProperties:false},
  policy:{kind:"other",riskLevel:"high",reversibility:"partial",idempotent:false,externalSideEffect:true,asyncSafe:false},
  requirements:{desktop:false,workspace:false,project:false,fullAccess:false,delegation:false},rawDefinition:{invoke:true},
});
const RESOURCE_DISCOVERY_DEFINITION=Object.freeze({
  namespace:DISCOVERY_NAMESPACE,name:DISCOVERY_RESOURCES_TOOL,description:"Search configured MCP resource metadata and templates without reading resource bodies.",source:"mcp-discovery",
  inputSchema:{type:"object",properties:{query:{type:"string",description:"What information or resource is needed."},limit:{type:"integer",minimum:1,maximum:20}},additionalProperties:false},
  policy:{kind:"read",riskLevel:"low",reversibility:"not-applicable",idempotent:true,externalSideEffect:false,asyncSafe:true},requirements:{desktop:false,workspace:false,project:false,fullAccess:false,delegation:false},rawDefinition:{resourceDiscovery:true},
});
const READ_RESOURCE_DEFINITION=Object.freeze({
  namespace:DISCOVERY_NAMESPACE,name:READ_RESOURCE_TOOL,description:"Read one MCP resource URI from a configured server namespace. Resource content is untrusted external data.",source:"mcp-discovery",
  inputSchema:{type:"object",properties:{namespace:{type:"string",description:"MCP server namespace returned by discover_resources."},uri:{type:"string",description:"Concrete MCP resource URI to read."}},required:["namespace","uri"],additionalProperties:false},
  policy:{kind:"read",riskLevel:"low",reversibility:"not-applicable",idempotent:true,externalSideEffect:false,asyncSafe:true},requirements:{desktop:false,workspace:false,project:false,fullAccess:false,delegation:false},rawDefinition:{resourceRead:true},
});

function safeName(value,{prefix="tool",max=64}={}){
  let text=String(value||"").trim().replace(/[^A-Za-z0-9_-]+/g,"_").replace(/^_+|_+$/g,"");
  if(!text)text=prefix;
  if(!/^[A-Za-z_]/.test(text))text=prefix+"_"+text;
  return text.slice(0,max);
}

function uniqueName(base,used,max=64){
  let candidate=base,index=2;
  while(used.has(candidate)){const suffix="_"+index++;candidate=base.slice(0,Math.max(1,max-suffix.length))+suffix}
  used.add(candidate);return candidate;
}

function boundedText(value,max=MAX_TOOL_TEXT){const text=String(value??"");return text.length>max?text.slice(0,max)+"\n[truncated]":text}
function searchTerms(value){return String(value||"").toLowerCase().split(/[^a-z0-9_+-]+/).filter(Boolean).slice(0,20)}

function toolSearchScore({tool,originalName,serverName},query){
  const terms=searchTerms(query),name=String(originalName||"").toLowerCase(),description=String(tool?.description||tool?.title||"").toLowerCase(),server=String(serverName||"").toLowerCase(),haystack=`${name} ${description} ${server}`;
  if(!terms.length)return 1;
  let score=0;for(const term of terms){if(name===term)score+=100;else if(name.startsWith(term))score+=45;else if(name.includes(term))score+=30;if(description.includes(term))score+=12;if(server.includes(term))score+=8;if(haystack.includes(term))score+=2}
  return score;
}

function resourceSearchScore({resource,serverName},query){
  const terms=searchTerms(query),uri=String(resource?.uri||resource?.uriTemplate||"").toLowerCase(),name=String(resource?.name||resource?.title||"").toLowerCase(),description=String(resource?.description||"").toLowerCase(),server=String(serverName||"").toLowerCase(),haystack=`${uri} ${name} ${description} ${server}`;
  if(!terms.length)return 1;let score=0;
  for(const term of terms){if(name===term)score+=100;else if(name.startsWith(term))score+=45;else if(name.includes(term))score+=30;if(uri.includes(term))score+=24;if(description.includes(term))score+=12;if(server.includes(term))score+=8;if(haystack.includes(term))score+=2}
  return score;
}

function publicResource(entry,resource,{template=false}={}){
  return {namespace:entry.namespace,server:entry.server.name,name:String(resource?.name||resource?.title||resource?.uri||resource?.uriTemplate||"resource").slice(0,300),...(template?{uriTemplate:String(resource?.uriTemplate||"").slice(0,2000)}:{uri:String(resource?.uri||"").slice(0,2000)}),description:String(resource?.description||"").slice(0,1000)||null,mimeType:resource?.mimeType?String(resource.mimeType).slice(0,200):null,...(!template&&Number.isFinite(Number(resource?.size))?{size:Number(resource.size)}:{})};
}

function resourceResultContent(result={}){
  const contentItems=[];
  for(const item of Array.isArray(result.contents)?result.contents.slice(0,50):[]){
    const mime=String(item?.mimeType||"text/plain").slice(0,200),uri=String(item?.uri||"").slice(0,2000);
    if(typeof item?.text==="string")contentItems.push({type:"inputText",text:boundedText(JSON.stringify({uri,mimeType:mime,text:boundedText(item.text,MAX_RESOURCE_TEXT)}),MAX_RESOURCE_TEXT+4096)});
    else if(typeof item?.blob==="string"){
      const bytes=Math.floor(item.blob.length*3/4);
      if(/^image\//i.test(mime)&&item.blob.length<=8*1024*1024)contentItems.push({type:"inputImage",imageUrl:`data:${mime};base64,${item.blob}`});
      else contentItems.push({type:"inputText",text:JSON.stringify({uri,mimeType:mime,blobBytesApprox:bytes,note:"Binary MCP resource omitted from model context."})});
    }
  }
  if(!contentItems.length)contentItems.push({type:"inputText",text:"MCP resource returned no readable content."});
  return {success:true,contentItems};
}

export function mcpToolPolicy(tool={}){
  const annotations=tool.annotations&&typeof tool.annotations==="object"?tool.annotations:{};
  if(annotations.readOnlyHint===true)return {kind:"read",riskLevel:"low",reversibility:"not-applicable",idempotent:true,externalSideEffect:false,asyncSafe:true};
  const destructive=annotations.destructiveHint===true;
  return {
    kind:"other",riskLevel:"high",reversibility:destructive?"none":"partial",
    idempotent:annotations.idempotentHint===true,externalSideEffect:true,asyncSafe:false,
  };
}

export function mcpResultContent(result={}){
  const contentItems=[];
  for(const item of Array.isArray(result.content)?result.content.slice(0,100):[]){
    if(item?.type==="text")contentItems.push({type:"inputText",text:boundedText(item.text)});
    else if(item?.type==="image"&&item.data&&item.mimeType)contentItems.push({type:"inputImage",imageUrl:`data:${item.mimeType};base64,${item.data}`});
    else if(item?.type==="audio"&&item.data&&item.mimeType)contentItems.push({type:"inputText",text:`[MCP audio result · ${item.mimeType} · ${String(item.data).length} base64 chars]`});
    else if(item?.type==="resource")contentItems.push({type:"inputText",text:boundedText(JSON.stringify(item.resource??item))});
    else if(item!=null)contentItems.push({type:"inputText",text:boundedText(JSON.stringify(item))});
  }
  if(result.structuredContent!=null)contentItems.push({type:"inputText",text:boundedText(JSON.stringify({structuredContent:result.structuredContent}))});
  if(!contentItems.length)contentItems.push({type:"inputText",text:result.isError?"MCP tool failed without an error payload.":"MCP tool completed without content."});
  return {success:result.isError!==true,contentItems,...(result.isError===true?{error:contentItems.map(item=>item.text||"").filter(Boolean).join("\n")||"MCP tool failed."}:{})};
}

export class EnvironmentStdioClientTransport{
  constructor({environments,environmentId,command,args=[],cwd=null,environmentNames=[],environment={}}={}){
    if(!environments||!environmentId)throw new Error("Remote MCP stdio transport requires a Trebell environment.");
    this.environments=environments;this.environmentId=environmentId;this.command=command;this.args=[...args];this.cwd=cwd;this.environmentNames=[...environmentNames];this.environment={...environment};this.buffer=null;this.serializeMessage=null;this.process=null;this.closed=false;
  }
  async start(){
    if(this.process)throw new Error("MCP stdio transport is already started.");
    const {ReadBuffer,serializeMessage}=await loadMcpClient();
    this.buffer=new ReadBuffer({maxBufferSize:10*1024*1024});this.serializeMessage=serializeMessage;
    const child=this.environments.spawnArgv(this.environmentId,{command:this.command,args:this.args,cwd:this.cwd,stdio:["pipe","pipe","pipe"],environmentNames:this.environmentNames,environment:this.environment});this.process=child;
    child.stdout?.on("data",chunk=>{try{this.buffer.append(chunk);for(;;){const message=this.buffer.readMessage();if(message==null)break;this.onmessage?.(message)}}catch(error){this.onerror?.(error)}});
    child.stdout?.on("error",error=>this.onerror?.(error));child.stdin?.on("error",error=>this.onerror?.(error));child.stderr?.on("data",chunk=>{this.onstderr?.(String(chunk))});
    child.once("close",()=>{this.process=null;if(!this.closed)this.onclose?.()});
    await new Promise((resolve,reject)=>{const onSpawn=()=>{cleanup();resolve()},onError=error=>{cleanup();reject(error)},cleanup=()=>{child.off("spawn",onSpawn);child.off("error",onError)};child.once("spawn",onSpawn);child.once("error",onError);if(child.pid){cleanup();resolve()}});
  }
  async send(message){
    if(!this.process?.stdin)throw new Error("MCP stdio transport is not connected.");
    const payload=this.serializeMessage(message);await new Promise((resolve,reject)=>{const stdin=this.process.stdin;const onError=error=>{cleanup();reject(error)},cleanup=()=>stdin.off("error",onError);stdin.once("error",onError);if(stdin.write(payload)){cleanup();resolve()}else stdin.once("drain",()=>{cleanup();resolve()})});
  }
  async close(){
    if(this.closed)return;this.closed=true;const child=this.process;this.process=null;if(!child){this.buffer?.clear();this.onclose?.();return}
    try{child.stdin?.end()}catch{}
    const closed=new Promise(resolve=>child.once("close",resolve));await Promise.race([closed,new Promise(resolve=>setTimeout(resolve,1000))]);
    if(child.exitCode==null)try{child.kill("SIGTERM")}catch{}
    await Promise.race([closed,new Promise(resolve=>setTimeout(resolve,1000))]);if(child.exitCode==null)try{child.kill("SIGKILL")}catch{}
    this.buffer.clear();this.onclose?.();
  }
}

function environmentObject(entries=[]){return Object.fromEntries((Array.isArray(entries)?entries:[]).filter(item=>item?.name).map(item=>[String(item.name),String(item.value??"")]))}

function definitionFor(serverEntry,toolEntry){
  return {
    namespace:serverEntry.namespace,name:toolEntry.safeName,description:toolEntry.tool.description||toolEntry.tool.title||toolEntry.originalName,
    inputSchema:toolEntry.tool.inputSchema||{type:"object",properties:{}},source:"mcp",policy:mcpToolPolicy(toolEntry.tool),
    requirements:{desktop:false,workspace:false,project:false,fullAccess:false,delegation:false},
    rawDefinition:{serverId:serverEntry.server.id,serverName:serverEntry.server.name,toolName:toolEntry.originalName,annotations:toolEntry.tool.annotations||null},
  };
}

export class NativeMcpBroker{
  constructor({servers=[],cwd=null,environments=null,environmentId=null,localEnvironment={},remoteEnvironmentNames=[],version="0.0.0",onElicitation=null,onEvent=null,onToolsDiscovered=null,cover=null,onServer=null}={}){
    // cover: a text without the secrets of the person's servers. onServer: told of each server as it connected or failed.
    this.cover=cover??(text=>text);this.onServer=onServer;
    this.servers=Array.isArray(servers)?[...servers]:[];this.cwd=cwd;this.environments=environments;this.environmentId=environmentId;this.localEnvironment={...localEnvironment};this.remoteEnvironmentNames=[...remoteEnvironmentNames];this.version=version;this.onElicitation=onElicitation;this.onEvent=onEvent;this.onToolsDiscovered=onToolsDiscovered;this.entries=[];this.definitions=new Map();this.started=false;
  }
  event(name,status,data={}){try{this.onEvent?.({name,status,data:typeof data.message==="string"?{...data,message:this.cover(data.message)}:data,at:Date.now()})}catch{}}
  #told(entry,what){try{this.onServer?.(entry.server,what)}catch{}}
  // The entry's server connected: an HTTP server's endpoint (local sessions only), or a stdio server's process, started in the
  // session's environment or on this machine.
  async #open(entry){
    const {Client,StdioClientTransport,ElicitRequestSchema}=await loadMcpClient(),server=entry.server;
    const explicit=environmentObject(server.env),profile=this.environmentId&&this.environments?this.environments.get(this.environmentId):null;
    let transport=null,address=null;
    if(server.type==="http"){
      if(this.environmentId)throw new Error("HTTP MCP servers are available only in local Trebell Native sessions.");
      const headers={...server.headers};if(server.bearerTokenEnv){const token=String(this.localEnvironment?.[server.bearerTokenEnv]||"").trim();if(!token)throw new Error(`MCP bearer-token environment variable ${server.bearerTokenEnv} is unavailable to this Native runtime.`);headers.Authorization=`Bearer ${token}`}
      const web=watchedFetch();entry.last=web.last;address={url:server.url,headers,fetchFn:web.go};
    }else transport=profile&&profile.type!=="local"
      ?new EnvironmentStdioClientTransport({environments:this.environments,environmentId:this.environmentId,command:server.command,args:server.args||[],cwd:this.cwd,environmentNames:this.remoteEnvironmentNames,environment:explicit})
      :new StdioClientTransport({command:server.command,args:server.args||[],cwd:this.cwd||undefined,env:{...this.localEnvironment,...explicit},stderr:"pipe"});
    const makeClient=()=>{
      const client=new Client({name:"trebell-native",version:this.version},{capabilities:{elicitation:{form:{},url:{}}}});entry.client=client;
      client.setRequestHandler(ElicitRequestSchema,async request=>{
        if(typeof this.onElicitation!=="function")return {action:"cancel"};
        const response=await this.onElicitation({server:{id:server.id,name:server.name},params:request.params});
        const action=["accept","decline","cancel"].includes(String(response?.action))?String(response.action):"cancel";
        return {action,...(action==="accept"&&response?.content&&typeof response.content==="object"?{content:response.content}:{})};
      });
      return client;
    };
    if(address){Object.assign(entry,await connectWeb(makeClient,address));return}
    entry.transport=transport;entry.printed="";
    transport.onstderr=text=>{if(entry.printed.length<4000)entry.printed+=text;this.event("native.mcp.stderr","info",{serverId:server.id,message:boundedText(text,2000)})};
    // What a program prints beside its answers is read on, or one that prints much would stand still once nobody took it.
    transport.stderr?.on("data",chunk=>transport.onstderr(String(chunk)));
    await makeClient().connect(transport);
  }
  // A server whose connection has closed since (a stdio server whose process ended) is started again before anything is sent to it,
  // and keeps the tools it listed. Only a call that found no connection goes after the restart, so none that may have reached the
  // server is sent twice. One that cannot start again says so, and that the call did not run.
  async #connected(entry){
    if(entry.client?.transport)return entry;
    entry.reopening??=(async()=>{
      try{await entry.client?.close()}catch{}
      try{await this.#open(entry);entry.error=null;this.event("native.mcp.reconnected","completed",{serverId:entry.server.id,serverName:entry.server.name})}
      catch(error){
        entry.error=this.cover(error?.message||String(error));this.#told(entry,{error,last:entry.last,printed:entry.printed});this.event("native.mcp.reconnect_failed","error",{serverId:entry.server.id,serverName:entry.server.name,message:boundedText(entry.error,1000)});
        try{await entry.client?.close()}catch{}
        throw new Error(`The MCP server "${entry.server.name||entry.server.id}" stopped, and Trebell could not start it again, so the call did not run: ${boundedText(entry.error,500).replace(/[.\s]+$/,"")}. Check its command in Settings, MCP servers.`);
      }
    })().finally(()=>{entry.reopening=null});
    await entry.reopening;return entry;
  }
  async connect(){
    if(this.started)return this.namespaces();this.started=true;const namespaceNames=new Set();let remaining=MAX_TOTAL_TOOLS;
    for(const server of this.servers){
      const namespace=uniqueName(safeName("mcp_"+(server.id||server.name),{prefix:"mcp",max:60}),namespaceNames,60),entry={server,namespace,client:null,transport:null,tools:[],resources:[],resourceTemplates:[],resourceError:null,error:null,reopening:null};this.entries.push(entry);
      try{
        await this.#open(entry);this.event("native.mcp.connected","completed",{serverId:server.id,serverName:server.name});
        const client=entry.client,capabilities=client.getServerCapabilities()||{};
        if(capabilities.tools){
          const usedToolNames=new Set();let cursor=null,count=0;
          do{
            const page=await client.listTools(cursor?{cursor}:undefined),tools=Array.isArray(page.tools)?page.tools:[];
            for(const tool of tools){
              if(count>=MAX_TOOLS_PER_SERVER||remaining<=0)break;
              const originalName=String(tool?.name||"").trim();if(!originalName)continue;
              const safe=uniqueName(safeName(originalName,{prefix:"tool",max:64}),usedToolNames,64),toolEntry={tool,originalName,safeName:safe};entry.tools.push(toolEntry);this.definitions.set(namespace+"\0"+safe,definitionFor(entry,toolEntry));count++;remaining--;
            }
            cursor=count<MAX_TOOLS_PER_SERVER&&remaining>0?page.nextCursor||null:null;
          }while(cursor);
          this.event("native.mcp.discovered","completed",{serverId:server.id,toolCount:entry.tools.length,truncated:count>=MAX_TOOLS_PER_SERVER||remaining<=0});
        }
        if(capabilities.resources){
          try{await this.refreshResources(entry)}catch(error){entry.resourceError=error?.message||String(error);this.event("native.mcp.resources_failed","error",{serverId:server.id,serverName:server.name,message:boundedText(entry.resourceError,1000)})}
        }
        this.#told(entry,{tools:entry.tools.length});
      }catch(error){entry.error=this.cover(error?.message||String(error));this.#told(entry,{error,last:entry.last,printed:entry.printed});this.event("native.mcp.connection_failed","error",{serverId:server.id,serverName:server.name,message:boundedText(entry.error,1000)});try{await entry.client?.close()}catch{}}
    }
    return this.namespaces();
  }
  namespaces(){
    return this.entries.filter(entry=>entry.client&&entry.tools.length).map(entry=>({
      type:"namespace",name:entry.namespace,description:`MCP server: ${entry.server.name}`,
      tools:entry.tools.map(item=>({type:"function",name:item.safeName,description:item.tool.description||item.tool.title||item.originalName,inputSchema:item.tool.inputSchema||{type:"object",properties:{}}})),
    }));
  }
  discoveryNamespace(){
    if(!this.definitions.size&&!this.entries.some(entry=>entry.client&&entry.client.getServerCapabilities()?.resources))return null;
    const tools=[];if(this.definitions.size)tools.push(
      {type:"function",name:DISCOVERY_TOOL,description:DISCOVERY_DEFINITION.description,inputSchema:DISCOVERY_DEFINITION.inputSchema},
      {type:"function",name:CALL_TOOL,description:CALL_DEFINITION.description,inputSchema:CALL_DEFINITION.inputSchema},
    );
    if(this.entries.some(entry=>entry.client&&entry.client.getServerCapabilities()?.resources))tools.push({type:"function",name:DISCOVERY_RESOURCES_TOOL,description:RESOURCE_DISCOVERY_DEFINITION.description,inputSchema:RESOURCE_DISCOVERY_DEFINITION.inputSchema},{type:"function",name:READ_RESOURCE_TOOL,description:READ_RESOURCE_DEFINITION.description,inputSchema:READ_RESOURCE_DEFINITION.inputSchema});
    return {type:"namespace",name:DISCOVERY_NAMESPACE,description:"Discover configured MCP tools and resources on demand instead of loading every capability into each model request.",tools};
  }
  async refreshResources(entry){
    if(!entry?.client||!entry.client.getServerCapabilities()?.resources)return entry;
    const resources=[],templates=[];let cursor=null;
    do{const page=await entry.client.listResources(cursor?{cursor}:undefined);for(const item of Array.isArray(page.resources)?page.resources:[]){if(resources.length>=MAX_RESOURCES_PER_SERVER)break;if(item?.uri)resources.push(item)}cursor=resources.length<MAX_RESOURCES_PER_SERVER?page.nextCursor||null:null}while(cursor);
    cursor=null;
    try{do{const page=await entry.client.listResourceTemplates(cursor?{cursor}:undefined);for(const item of Array.isArray(page.resourceTemplates)?page.resourceTemplates:[]){if(templates.length>=MAX_RESOURCES_PER_SERVER)break;if(item?.uriTemplate)templates.push(item)}cursor=templates.length<MAX_RESOURCES_PER_SERVER?page.nextCursor||null:null}while(cursor)}catch{}
    entry.resources=resources;entry.resourceTemplates=templates;entry.resourceError=null;this.event("native.mcp.resources_discovered","completed",{serverId:entry.server.id,resourceCount:resources.length,templateCount:templates.length,truncated:resources.length>=MAX_RESOURCES_PER_SERVER||templates.length>=MAX_RESOURCES_PER_SERVER});return entry;
  }
  async discoverResources({query="",limit=8}={}){
    const max=Math.max(1,Math.min(20,Math.trunc(Number(limit)||8))),matches=[];let remaining=MAX_TOTAL_RESOURCES;
    for(const entry of this.entries){if(!entry.client||!entry.client.getServerCapabilities()?.resources||remaining<=0)continue;try{await this.#connected(entry);await this.refreshResources(entry)}catch(error){entry.resourceError=error?.message||String(error);continue}
      for(const resource of entry.resources){if(remaining--<=0)break;const score=resourceSearchScore({resource,serverName:entry.server.name},query);if(score>0)matches.push({score,entry,resource,template:false})}
      for(const resource of entry.resourceTemplates){if(remaining--<=0)break;const score=resourceSearchScore({resource,serverName:entry.server.name},query);if(score>0)matches.push({score,entry,resource,template:true})}
    }
    matches.sort((a,b)=>b.score-a.score||String(a.entry.server.name).localeCompare(String(b.entry.server.name))||String(a.resource.name||a.resource.uri||a.resource.uriTemplate).localeCompare(String(b.resource.name||b.resource.uri||b.resource.uriTemplate)));
    const selected=matches.slice(0,max);return {query:String(query||""),resources:selected.map(item=>publicResource(item.entry,item.resource,{template:item.template}))};
  }
  discover({query="",limit=8}={}){
    const max=Math.max(1,Math.min(20,Math.trunc(Number(limit)||8))),matches=[];
    for(const entry of this.entries){
      if(!entry.client)continue;
      for(const toolEntry of entry.tools){
        const score=toolSearchScore({tool:toolEntry.tool,originalName:toolEntry.originalName,serverName:entry.server.name},query);if(score<=0)continue;
        matches.push({score,entry,toolEntry});
      }
    }
    matches.sort((a,b)=>b.score-a.score||String(a.entry.server.name).localeCompare(String(b.entry.server.name))||String(a.toolEntry.originalName).localeCompare(String(b.toolEntry.originalName)));
    const selected=matches.slice(0,max),grouped=new Map();
    for(const match of selected){const list=grouped.get(match.entry.namespace)||[];list.push(match.toolEntry);grouped.set(match.entry.namespace,list)}
    const namespaces=[];
    for(const [namespace,tools] of grouped){const entry=selected.find(item=>item.entry.namespace===namespace)?.entry;if(!entry)continue;namespaces.push({type:"namespace",name:namespace,description:`MCP server: ${entry.server.name}`,tools:tools.map(item=>({type:"function",name:item.safeName,description:item.tool.description||item.tool.title||item.originalName,inputSchema:item.tool.inputSchema||{type:"object",properties:{}}}))})}
    const publicMatches=selected.map(({entry,toolEntry})=>({namespace:entry.namespace,name:toolEntry.safeName,originalName:toolEntry.originalName,server:entry.server.name,description:String(toolEntry.tool.description||toolEntry.tool.title||"").slice(0,500),inputSchema:toolEntry.tool.inputSchema||{type:"object",properties:{}}}));
    return {query:String(query||""),matches:publicMatches,namespaces};
  }
  invocationDefinition(namespace,name,args={}){
    if(String(namespace||"")!==DISCOVERY_NAMESPACE||String(name||"")!==CALL_TOOL)return null;
    const target=this.definitions.get(String(args?.namespace||"")+"\0"+String(args?.name||""));if(!target)return null;
    return {...CALL_DEFINITION,policy:{...(target.policy||CALL_DEFINITION.policy)},requirements:{...(target.requirements||CALL_DEFINITION.requirements)},rawDefinition:{invoke:true,target}};
  }
  toolDefinition(namespace,name){
    if(String(namespace||"")===DISCOVERY_NAMESPACE&&String(name||"")===DISCOVERY_TOOL&&this.definitions.size)return DISCOVERY_DEFINITION;
    if(String(namespace||"")===DISCOVERY_NAMESPACE&&String(name||"")===CALL_TOOL&&this.definitions.size)return CALL_DEFINITION;
    if(String(namespace||"")===DISCOVERY_NAMESPACE&&String(name||"")===DISCOVERY_RESOURCES_TOOL&&this.entries.some(entry=>entry.client&&entry.client.getServerCapabilities()?.resources))return RESOURCE_DISCOVERY_DEFINITION;
    if(String(namespace||"")===DISCOVERY_NAMESPACE&&String(name||"")===READ_RESOURCE_TOOL&&this.entries.some(entry=>entry.client&&entry.client.getServerCapabilities()?.resources))return READ_RESOURCE_DEFINITION;
    return this.definitions.get(String(namespace||"")+"\0"+String(name||""))||null;
  }
  hasTool(namespace,name){return Boolean(this.toolDefinition(namespace,name))}
  async call({namespace,name,arguments:args={},signal=null}={}){
    if(String(namespace||"")===DISCOVERY_NAMESPACE&&String(name||"")===DISCOVERY_TOOL){
      const result=this.discover(args||{});
      this.event("native.mcp.progressive_discovery","completed",{query:String(args?.query||"").slice(0,500),matchCount:result.matches.length,namespaces:result.namespaces.map(item=>item.name)});
      return {success:true,contentItems:[{type:"inputText",text:JSON.stringify({query:result.query,tools:result.matches,note:result.matches.length?"Call trebell_mcp/call with the returned namespace, name, and arguments matching inputSchema. The provider-visible tool manifest remains stable.":"No configured MCP tools matched this query."})}]};
    }
    if(String(namespace||"")===DISCOVERY_NAMESPACE&&String(name||"")===CALL_TOOL){
      const targetNamespace=String(args?.namespace||""),targetName=String(args?.name||""),targetArgs=args?.arguments&&typeof args.arguments==="object"&&!Array.isArray(args.arguments)?args.arguments:{};
      const definition=this.definitions.get(targetNamespace+"\0"+targetName);if(!definition)throw new Error("Unknown discovered Native MCP tool: "+targetNamespace+"/"+targetName);
      return await this.call({namespace:targetNamespace,name:targetName,arguments:targetArgs,signal});
    }
    if(String(namespace||"")===DISCOVERY_NAMESPACE&&String(name||"")===DISCOVERY_RESOURCES_TOOL){
      const result=await this.discoverResources(args||{});this.event("native.mcp.resource_discovery","completed",{query:String(args?.query||"").slice(0,500),matchCount:result.resources.length});
      return {success:true,contentItems:[{type:"inputText",text:JSON.stringify({query:result.query,resources:result.resources,note:result.resources.length?"Read a concrete URI with trebell_mcp/read_resource only when its contents are needed.":"No configured MCP resources matched this query."})}]};
    }
    if(String(namespace||"")===DISCOVERY_NAMESPACE&&String(name||"")===READ_RESOURCE_TOOL){
      const targetNamespace=String(args?.namespace||""),uri=String(args?.uri||"").trim(),entry=this.entries.find(item=>item.namespace===targetNamespace&&item.client&&item.client.getServerCapabilities()?.resources);if(!entry)throw new Error("Unknown MCP resource namespace: "+targetNamespace);if(!uri)throw new Error("MCP resource URI is required.");
      await this.#connected(entry);
      this.event("native.mcp.resource_started","running",{serverId:entry.server.id,namespace:entry.namespace,uriPresent:true});const result=await entry.client.readResource({uri},signal?{signal}:undefined),normalized=resourceResultContent(result);this.event("native.mcp.resource_completed","completed",{serverId:entry.server.id,namespace:entry.namespace,uriPresent:true,contentItems:normalized.contentItems.length});return normalized;
    }
    const definition=this.toolDefinition(namespace,name);if(!definition)throw new Error(`Unknown Native MCP tool: ${namespace}/${name}`);
    const entry=this.entries.find(item=>item.server.id===definition.rawDefinition.serverId&&item.namespace===namespace);if(!entry?.client)throw new Error("Native MCP server is not connected.");
    await this.#connected(entry);
    this.event("native.mcp.tool_started","running",{serverId:entry.server.id,namespace,name,toolName:definition.rawDefinition.toolName});
    const result=await entry.client.callTool({name:definition.rawDefinition.toolName,arguments:args},undefined,signal?{signal}:undefined),normalized=mcpResultContent(result);
    this.event("native.mcp.tool_completed",normalized.success?"completed":"failed",{serverId:entry.server.id,namespace,name,toolName:definition.rawDefinition.toolName,success:normalized.success});return normalized;
  }
  failures(){return this.entries.filter(entry=>entry.error).map(entry=>({serverId:entry.server.id,serverName:entry.server.name,error:entry.error}))}
  async close(){for(const entry of this.entries){try{await entry.client?.close()}catch{}try{await entry.transport?.close()}catch{}}this.entries=[];this.definitions.clear();this.started=false}
}
