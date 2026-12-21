import { StringDecoder } from "node:string_decoder";
import { boundDiagnosticText } from "./diagnostic-bounds.mjs";
import { redactCommandOutput } from "./secret-redactor.mjs";

export const LIVE_TOOL_OUTPUT_LIMIT=256*1024;
export const nativeRun=item=>item?.type==="dynamicToolCall"&&item.namespace==="trebell_terminal"&&item.tool==="run";

// The command's display is a separate reader of the pipes. It never writes into the executor's stdout or stderr, which
// go through the shared gateway and the provider's normal tool result shaping. Each pipe has its own byte budget and may
// split a UTF-8 character across writes. A piece ends only when the other pipe contributes decoded text.
export function nativeCommandOutput({maxOutput,environment,send}){
  const pipe=()=>({decoder:new StringDecoder("utf8"),left:maxOutput,clipped:false});
  const pipes={stdout:pipe(),stderr:pipe()},chunks=[];
  let previous="",timer=null,ended=false;
  function append(stream,text){
    const last=chunks.at(-1);
    if(last?.stream===stream)last.text+=text;
    else chunks.push({stream,text});
  }
  function flush(partial=true){
    clearTimeout(timer);timer=null;
    if(!chunks.length)return;
    try{
      let text=redactCommandOutput(chunks,{environment,partial:stream=>partial||stream.clipped});
      // The bound counts UTF-16 units. In Unicode mode this range matches only halves left alone by either cut.
      if(text.length>LIVE_TOOL_OUTPUT_LIMIT)text=boundDiagnosticText(text,LIVE_TOOL_OUTPUT_LIMIT).replace(/[\uD800-\uDFFF]/gu,"");
      if(text!==previous){send(text);previous=text}
    }catch{}
  }
  return {
    write(name,chunk){
      if(ended)return;
      const stream=pipes[name],bytes=Buffer.isBuffer(chunk)?chunk:Buffer.from(chunk);
      if(bytes.length>stream.left)stream.clipped=true;
      if(!stream.left)return;
      const part=bytes.subarray(0,stream.left);stream.left-=part.length;
      const decoded=stream.decoder.write(part);if(!decoded)return;
      append(stream,decoded);
      // Batch bursts as the relay batches reply text, without waiting for a newline or the command's exit.
      if(!timer){timer=setTimeout(flush,50);timer.unref?.()}
    },
    end({interrupted=false}={}){
      if(ended)return;ended=true;
      for(const stream of Object.values(pipes)){
        const tail=stream.decoder.end();if(stream.left&&tail&&!interrupted)append(stream,tail);
      }
      // Only a clean end can release a harmless suffix that was still ambiguous at the last timer.
      flush(interrupted);
    },
  };
}

// A run keeps its existing call id and answer. Only windows with streamIdentity see its extra display text, including in
// turn/completed, a thread or a page of history. Leave the store's shared objects and every other kind of item alone.
function plainItem(item){
  if(!nativeRun(item)||!Object.hasOwn(item,"aggregatedOutput"))return item;
  const {aggregatedOutput,...plain}=item;return plain;
}
function project(list,read){
  if(!Array.isArray(list))return list;
  let next=list;
  for(let i=0;i<list.length;i++){
    const value=read(list[i]);if(value===list[i])continue;
    if(next===list)next=list.slice();next[i]=value;
  }
  return next;
}
function plainTurn(turn){
  const items=project(turn?.items,plainItem);return items===turn?.items?turn:{...turn,items};
}
function plainEntry(entry){
  const item=plainItem(entry?.item);return item===entry?.item?entry:{...entry,item};
}
export function withoutNativeCommandOutput(method,value){
  if(!value||typeof value!=="object")return value;
  let next=plainEntry(value);
  const turns=project(value.thread?.turns,plainTurn);
  if(turns!==value.thread?.turns)next={...next,thread:{...value.thread,turns}};
  for(const key of ["turn","liveTurn"]){
    const turn=plainTurn(value[key]);if(turn!==value[key])next={...next,[key]:turn};
  }
  const data=method==="thread/items/list"?project(value.data,plainEntry):method==="thread/turns/list"?project(value.data,plainTurn):value.data;
  return data===value.data?next:{...next,data};
}
