import { randomBytes, randomUUID } from "node:crypto";
import { watchedFetch } from "./mcp-ask.mjs";

// An address of Trebell Code's own for one server of the person's list in one session (docs/ui-spec/18-connections.md CONNECT-REACH-01, S3-43). What a
// harness sends to a web service there goes on to the service with its headers, message by message and both ways, so the harness holds neither a key nor a
// sign-in, and one that is renewed cuts nothing off. The small program (mcp-bridge.mjs) also gets the set-up of a program by it.

let modules=null;
const load=()=>modules??=Promise.all([
  import("@modelcontextprotocol/sdk/server/streamableHttp.js"),import("@modelcontextprotocol/sdk/client/streamableHttp.js"),import("@modelcontextprotocol/sdk/client/sse.js"),
]).then(all=>Object.assign({},...all));

const PATH="/mcp/",HERE=new Set(["127.0.0.1","::1","::ffff:127.0.0.1"]),MOST_BYTES=32*1024*1024;
// A server that listens on an address of this computer's own network is called from that same address.
const fromHere=({remoteAddress,localAddress})=>HERE.has(remoteAddress)||remoteAddress!==undefined&&remoteAddress===localAddress;
export const isMcpAddress=pathname=>pathname.startsWith(PATH);
const isRequest=message=>typeof message?.method==="string"&&message.id!==undefined,isAnswer=message=>message?.method===undefined&&message?.id!==undefined;
const refuse=(res,status,message)=>{res.writeHead(status,{"content-type":"application/json"});res.end(JSON.stringify({jsonrpc:"2.0",id:null,error:{code:-32000,message}}))};
async function bodyOf(req){
  const parts=[];let size=0;
  for await(const part of req){size+=part.length;if(size>MOST_BYTES)throw Object.assign(new Error("The message is too long."),{status:413});parts.push(part)}
  try{return JSON.parse(Buffer.concat(parts).toString("utf8"))}catch{throw Object.assign(new Error("The message is no JSON."),{status:400})}
}

export class McpAddresses{
  #tickets=new Map();
  /**
   * base(): where this server answers. entryOf(id): the set-up of a server as it is at this moment, with every variable in its place ({url, headers} or
   * {command, args, folder, env}), or null. told(id, {tools} or {error, last, entry}): what somebody learned of it. cover(text): hides the secrets of the servers.
   */
  constructor({base,entryOf,fetchFn=fetch,told=()=>{},cover=text=>text,log=()=>{}}){Object.assign(this,{base,entryOf,fetchFn,told,cover,log})}
  /** An address for one server in one session. It is good until close(). */
  issue(id){
    const ticket=randomBytes(32).toString("hex");this.#tickets.set(ticket,{id,links:new Map()});
    return {url:this.base()+PATH+ticket,close:()=>this.#end(ticket)};
  }
  #end(ticket){
    const held=this.#tickets.get(ticket);this.#tickets.delete(ticket);
    for(const link of held?[...held.links.values()]:[])void link.close();
  }
  close(){for(const ticket of [...this.#tickets.keys()])this.#end(ticket)}

  async handle(req,res,pathname){
    const [ticket,what=""]=pathname.slice(PATH.length).split("/"),held=this.#tickets.get(ticket);
    // Only a harness of this computer has a ticket. A page in a browser names where it comes from, and has no business here.
    if(!held||!fromHere(req.socket)||req.headers.origin!==undefined)return refuse(res,403,"This address is not good any more.");
    try{
      if(what==="program"){
        const entry=this.entryOf(held.id);if(req.method!=="GET"||!entry?.command)return refuse(res,404,"This is no program.");
        res.writeHead(200,{"content-type":"application/json","cache-control":"no-store"});res.end(JSON.stringify(entry));return;
      }
      const message=req.method==="POST"?await bodyOf(req):undefined,session=req.headers["mcp-session-id"];
      let link=session===undefined?null:held.links.get(session);
      // One that is gone is told so by the protocol's own status, and the harness begins anew.
      if(session!==undefined&&!link)return refuse(res,404,"This session has ended.");
      if(!link){if(message?.method!=="initialize")return refuse(res,400,"A session begins with initialize.");link=await this.#link(held)}
      await link.transport.handleRequest(req,res,message);
    }catch(error){
      this.log("An MCP server's address: "+this.cover(error?.message??error));
      if(!res.headersSent)refuse(res,error?.status??500,error?.status?error.message:"Trebell Code could not pass this on.");else res.end();
    }
  }

  // One session of a harness with the service. The first message opens the service, in the protocol's form of today or the one before it.
  async #link(held){
    const {StreamableHTTPServerTransport}=await load(),waiting=new Map();let service=null,closed=false;
    const transport=new StreamableHTTPServerTransport({sessionIdGenerator:randomUUID,onsessioninitialized:id=>{held.links.set(id,link)}});
    const send=(message,options)=>transport.send(message,options).catch(error=>this.log("An MCP server's answer went nowhere: "+this.cover(error?.message??error)));
    const fail=(message,error)=>{waiting.delete(message.id);return send({jsonrpc:"2.0",id:message.id,error:{code:-32000,message:this.cover(String(error?.message??error)).slice(0,500)}})};
    // What the service says beside an answer goes out with the request it belongs to: the one whose progress it tells, or the only one that waits.
    const belongs=({params})=>{
      const named=params?.progressToken===undefined?undefined:[...waiting].find(([,{progress}])=>progress===params.progressToken)?.[0];
      return named??(waiting.size===1?waiting.keys().next().value:undefined);
    };
    const heard=message=>{
      if(!isAnswer(message))return void send(message,{relatedRequestId:belongs(message)});
      const asked=waiting.get(message.id);waiting.delete(message.id);
      if(asked?.method==="initialize"&&message.result)service?.setProtocolVersion?.(message.result.protocolVersion);
      if(asked?.method==="tools/list"&&asked.whole&&Array.isArray(message.result?.tools)&&!message.result.nextCursor)this.told(held.id,{tools:message.result.tools.length});
      void send(message);
    };
    const link={transport,close:async()=>{
      if(closed)return;closed=true;held.links.delete(transport.sessionId);
      await service?.terminateSession?.().catch(()=>{});await service?.close().catch(()=>{});await transport.close().catch(()=>{});
    }};
    transport.onclose=()=>void link.close();
    transport.onmessage=async message=>{
      if(isRequest(message))waiting.set(message.id,{method:message.method,progress:message.params?._meta?.progressToken,whole:message.params?.cursor===undefined});
      try{
        if(service)await service.send(message);
        else service=await this.#reach(held.id,message,{heard,opened:opening=>{service=opening}});
      }catch(error){
        if(message.method==="initialize"){service=null;this.told(held.id,{error,last:error?.last,entry:this.entryOf(held.id)})}
        if(isRequest(message))await fail(message,error);
      }
    };
    await transport.start();return link;
  }
  async #reach(id,first,{heard,opened}){
    const {StreamableHTTPClientTransport,SSEClientTransport}=await load(),entry=this.entryOf(id);
    if(!entry?.url)throw new Error("This server is not set up any more.");
    const {go,last}=watchedFetch(this.fetchFn),address=new URL(entry.url);
    // Each request takes the headers as they are then.
    const now=(input,init={})=>{const headers=new Headers(init.headers);for(const [name,value] of Object.entries(this.entryOf(id)?.headers??{}))headers.set(name,value);return go(input,{...init,headers})};
    const open=async transport=>{
      transport.onmessage=heard;transport.onerror=error=>this.log("An MCP server's connection: "+this.cover(error?.message??error));opened(transport);
      await transport.start();await transport.send(first);return transport;
    };
    const today=new StreamableHTTPClientTransport(address,{fetch:now});
    try{return await open(today)}
    catch(error){
      await today.close().catch(()=>{});error.last={...last};if(![400,404,405].includes(error?.code))throw error;
      const before=new SSEClientTransport(address,{fetch:now});
      try{return await open(before)}catch{await before.close().catch(()=>{});throw error}
    }
  }
}
