export function normalizeCollaborationModes(items=[]){
  const seen=new Set(),out=[];
  for(const item of items||[]){
    const mode=String(item?.mode||"").trim();if(!mode||seen.has(mode))continue;
    seen.add(mode);out.push({...item,mode,name:String(item?.name||mode)});
  }
  return out;
}

// The collaboration mode a turn runs in is worked out with the rest of a message's parameters (collaborationModePayload,
// src/turn-start-params.mjs), which the new UI and the server's submit share.
export { collaborationModePayload } from "../../src/turn-start-params.mjs";
