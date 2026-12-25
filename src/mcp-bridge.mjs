import { fileURLToPath } from "node:url";

// The small program that stands between a harness and a server where the harness cannot take the server itself (docs/ui-spec/18-connections.md CONNECT-REACH-01,
// S3-43): a web service for one that takes no addresses, and a program with a secret for one that would write it into files of its own. It is handed nothing
// but the server's address of Trebell Code's own (src/mcp-address.mjs), which is good for one session.
export const BRIDGE_ADDRESS="TREBELL_MCP_ADDRESS";
const entrypoint=fileURLToPath(new URL("./mcp-bridge-stdio.mjs",import.meta.url));
/** How a harness starts it for one address: {command, args, env}. */
export function bridgeFor(address,{execPath=process.execPath,electron=Boolean(process.versions?.electron)}={}){
  return {command:String(execPath),args:[entrypoint],env:[{name:BRIDGE_ADDRESS,value:address},...(electron?[{name:"ELECTRON_RUN_AS_NODE",value:"1"}]:[])]};
}
