// MCP servers that stand in for real ones: a web service in this process, in the protocol's form of today or the one before it, and a program
// (mcp-program.mjs). Each can do otherwise in the ways a real one does. Nothing outside this computer is reached.
import { createServer } from "node:http";
import { fileURLToPath } from "node:url";
import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { SSEServerTransport } from "@modelcontextprotocol/sdk/server/sse.js";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import { CallToolRequestSchema, ListToolsRequestSchema } from "@modelcontextprotocol/sdk/types.js";

const PROGRAM=fileURLToPath(new URL("./mcp-program.mjs",import.meta.url));
/** A server's set-up that starts the stand-in. does: the words it takes (see mcp-program.mjs). */
export const programDoing=(...does)=>({kind:"program",command:process.execPath,args:[PROGRAM,...does]});

function speaker(tools){
  const server=new Server({name:"stand-in",version:"1.0.0"},{capabilities:{tools:{}}});
  server.setRequestHandler(ListToolsRequestSchema,async({params})=>{const at=Number(params?.cursor??0),page=tools.slice(at,at+2);return {tools:page.map(name=>({name,description:"Does "+name,inputSchema:{type:"object",properties:{}}})),...(at+2<tools.length?{nextCursor:String(at+2)}:{})}});
  server.setRequestHandler(CallToolRequestSchema,async({params})=>({content:[{type:"text",text:"called "+params.name}]}));
  return server;
}
/**
 * bearer: the key it takes; without one it takes every request. older: it speaks the form before today's (SSE) alone. answers({req, times}): a status with
 * its text and headers in place of the usual, or null. signIn: a refusal names a page to sign in. Gives {url, asked, on, close}; on can be changed.
 */
export async function mcpWeb({bearer=null,older=false,tools=["read","write","search"],answers=()=>null,signIn=false}={}){
  const asked=[],open=new Map(),on={bearer,answers,tools};let url="";
  const server=createServer(async(req,res)=>{
    asked.push({method:req.method,url:req.url,headers:req.headers});const other=on.answers({req,times:asked.length});
    if(other){res.writeHead(other.status,other.headers??{"content-type":"text/plain"});res.end(other.text??"");return}
    if(signIn&&req.url.startsWith("/.well-known/oauth-protected-resource")){res.writeHead(200,{"content-type":"application/json"});res.end(JSON.stringify({resource:url,authorization_servers:["https://sign-in.example.com"]}));return}
    if(!req.url.startsWith("/mcp")&&!req.url.startsWith("/messages")){res.writeHead(404);res.end();return}
    if(on.bearer&&req.headers.authorization!==`Bearer ${on.bearer}`){res.writeHead(401,{"content-type":"application/json"});res.end(JSON.stringify({error:"invalid key"}));return}
    let text="";for await(const chunk of req)text+=chunk;const body=text?JSON.parse(text):undefined;
    if(older){
      if(req.method==="GET"){const transport=new SSEServerTransport("/messages",res);open.set(transport.sessionId,transport);await speaker(on.tools).connect(transport);return}
      const transport=open.get(new URL(req.url,"http://a").searchParams.get("sessionId"));if(!transport){res.writeHead(404);res.end();return}
      await transport.handlePostMessage(req,res,body);return;
    }
    if(req.method!=="POST"){res.writeHead(405);res.end();return}
    const one=speaker(on.tools),transport=new StreamableHTTPServerTransport({sessionIdGenerator:undefined});
    res.on("close",()=>{void transport.close();void one.close()});await one.connect(transport);await transport.handleRequest(req,res,body);
  });
  await new Promise(resolve=>server.listen(0,"127.0.0.1",resolve));url=`http://127.0.0.1:${server.address().port}/mcp`;
  return {url,asked,on,close:()=>new Promise(resolve=>{server.closeAllConnections();server.close(resolve)})};
}
