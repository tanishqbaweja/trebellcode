// An MCP server as a program (mcp-stand-ins.mjs). What it does goes by its words: "ends <text>": it prints the text and ends; "silent": it never answers;
// "speaks <text>": it answers with something that is no MCP; "prints": it prints a megabyte beside its answers; "writes <file>": it writes the
// variables it got to a file. Else it works, with two tools.
import { writeFileSync } from "node:fs";
import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { CallToolRequestSchema, ListToolsRequestSchema } from "@modelcontextprotocol/sdk/types.js";

const [does="works",text=""]=process.argv.slice(2);
if(does==="writes")writeFileSync(text,JSON.stringify({env:process.env,args:process.argv.slice(2),cwd:process.cwd()}));
if(does==="ends"){console.error(text);process.exit(3)}
else if(does==="silent"){console.error("Still starting");setInterval(()=>{},1000)}
else if(does==="speaks"){process.stdin.on("data",()=>process.stdout.write(text+"\n"))}
else{
  if(does==="prints")process.stderr.write("x".repeat(99)+"\n".repeat(1)+"y".repeat(1024*1024));
  const server=new Server({name:"stand-in-program",version:"1.0.0"},{capabilities:{tools:{}}});
  server.setRequestHandler(ListToolsRequestSchema,async()=>({tools:["read","write"].map(name=>({name,description:"Does "+name,inputSchema:{type:"object",properties:{}}}))}));
  server.setRequestHandler(CallToolRequestSchema,async({params})=>({content:[{type:"text",text:"called "+params.name}]}));
  await server.connect(new StdioServerTransport());
}
