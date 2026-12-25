import { once } from "node:events";
import spawn from "cross-spawn";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import { BRIDGE_ADDRESS } from "./mcp-bridge.mjs";
import { placedCommand } from "./command-on-path.mjs";
import { placedHomeFolder } from "./local-home-path.mjs";

// The small program itself (src/mcp-bridge.mjs). It says nothing but what the server says, and why it ends where it cannot go on.
const address=process.env[BRIDGE_ADDRESS]??"";
const end=(message,code=1)=>{console.error(message);process.exit(code)};
if(!address)end("Trebell Code starts this program by itself.");

const answer=await fetch(address+"/program").catch(error=>end("Trebell Code cannot be reached: "+(error.cause?.code??error.message)));
if(answer.status===403)end("This address is not good any more. Trebell Code gives a new one with the next session.");
if(answer.ok){
  // A program of the person's own, started with its variables, which the harness never had. Its words pass by untouched.
  const {command,args,folder,env}=await answer.json(),own={...process.env,...Object.fromEntries(env.map(({name,value})=>[name,value]))};
  for(const name of [BRIDGE_ADDRESS,"ELECTRON_RUN_AS_NODE"])if(!env.some(item=>item.name===name))delete own[name];
  const child=spawn(placedCommand(command,own),args,{cwd:folder?placedHomeFolder(folder):undefined,env:own,stdio:["pipe","inherit","inherit"],windowsHide:true});
  child.once("error",error=>end(error.code==="ENOENT"?`${command} is not on this computer.`:error.message,127));
  // It is told of the harness's end as it would be without this program between them.
  process.stdin.pipe(child.stdin);child.stdin.on("error",()=>{});
  for(const signal of ["SIGINT","SIGTERM","SIGHUP"])process.on(signal,()=>child.kill(signal));
  const [code,signal]=await once(child,"exit");process.exit(signal?1:code??1);
}
// A web service: each message goes on to its address and each answer back.
const harness=new StdioServerTransport(),service=new StreamableHTTPClientTransport(new URL(address)),waiting=new Map();
const say=message=>harness.send(message).catch(()=>{});
service.onmessage=message=>{
  if(message.method===undefined){
    if(waiting.get(message.id)==="initialize"&&message.result)service.setProtocolVersion(message.result.protocolVersion);
    waiting.delete(message.id);
  }
  void say(message);
};
service.onerror=error=>console.error(error.message);
harness.onmessage=async message=>{
  const asks=message.method!==undefined&&message.id!==undefined;if(asks)waiting.set(message.id,message.method);
  try{await service.send(message)}
  catch(error){if(asks&&waiting.delete(message.id))await say({jsonrpc:"2.0",id:message.id,error:{code:-32000,message:error.message}})}
};
const leave=async()=>{await service.terminateSession().catch(()=>{});process.exit(0)};
process.stdin.once("end",leave);process.stdin.once("close",leave);
await service.start();await harness.start();
