// ACP agents send a tool call once (tool_call) and then partial updates (tool_call_update) that
// only carry the fields that changed. Every update is merged into
// the tool's last known state before Trebell maps it, so kind, title and rawInput survive later
// frames that omit them. The merged frame also carries normalized output fields the relay reads:
// aggregatedOutput / exitCode for commands and changes for file diffs.

const OUTPUT_LIMIT=256*1024;
const CHANGE_TEXT_LIMIT=16*1024;

function present(value){return value!==undefined&&value!==null}

export function mergeAcpToolUpdate(previous,update={}){
  const merged=previous&&typeof previous==="object"?{...previous}:{};
  for(const [key,value] of Object.entries(update||{}))if(present(value))merged[key]=value;
  return merged;
}

function decodeBytes(value){
  if(!Array.isArray(value)||!value.length||!value.every(byte=>Number.isInteger(byte)&&byte>=0&&byte<256))return null;
  return Buffer.from(value).toString("utf8");
}

// Command output in the shapes the ACP harnesses use: a plain string, Cursor's
// {stdout, stderr, exitCode}, Antigravity's {combinedOutput, exitCode} and Grok's Bash
// {output:[bytes], output_for_prompt, exit_code} or TaskOutput {Result:{output, exit_code}}.
export function acpToolOutputText(raw){
  if(typeof raw==="string")return raw;
  if(!raw||typeof raw!=="object"||Array.isArray(raw))return null;
  for(const key of ["combinedOutput","combined_output"])if(typeof raw[key]==="string")return raw[key];
  if(typeof raw.stdout==="string"||typeof raw.stderr==="string"){
    const out=typeof raw.stdout==="string"?raw.stdout:"",err=typeof raw.stderr==="string"?raw.stderr:"";
    return out&&err?(out.endsWith("\n")?out:out+"\n")+err:out||err;
  }
  if(typeof raw.output==="string")return raw.output;
  const bytes=decodeBytes(raw.output);if(bytes!=null)return bytes;
  if(typeof raw.output_for_prompt==="string")return raw.output_for_prompt;
  if(raw.Result&&typeof raw.Result==="object"&&typeof raw.Result.output==="string")return raw.Result.output;
  return null;
}

export function acpToolExitCode(raw){
  if(!raw||typeof raw!=="object")return null;
  for(const value of [raw.exitCode,raw.exit_code,raw.Result?.exitCode,raw.Result?.exit_code])if(Number.isInteger(value))return value;
  return null;
}

function bounded(value){
  const text=String(value??"");
  return text.length>CHANGE_TEXT_LIMIT?text.slice(0,CHANGE_TEXT_LIMIT)+"\n[truncated]":text;
}

// ACP diff content: {type:"diff", path, oldText, newText}; oldText is absent for a new file.
export function acpDiffChanges(content){
  if(!Array.isArray(content))return [];
  return content.filter(entry=>entry?.type==="diff"&&String(entry.path||"").trim()).map(entry=>({
    path:String(entry.path),
    kind:present(entry.oldText)?"update":"add",
    ...(present(entry.oldText)?{oldText:bounded(entry.oldText)}:{}),
    newText:bounded(entry.newText),
  }));
}

// ---- Grok Build's MCP calls
// Grok calls a tool of an MCP server (the ones Trebell gives it, its repository tools among them) through its own use_tool tool: the
// call is marked so in its _meta ("x.ai/tool" named use_tool) and its input is {tool_name: "<server>__<tool>", tool_input: the tool's
// arguments}, which later frames carry as {variant: "UseTool", ...}. Its result comes wrapped as {type: "MCP", output: {OkayOutput:
// text}} or {output: {Error: text}}, which Grok can still report as completed. The row shows the call as Trebell shows an MCP tool's
// call of Native's: the server as its namespace, the tool's own name and arguments and the text it answered with, and a call the
// tool answered with an error as failed.
const GROK_TOOL_META="x.ai/tool",GROK_MCP_SEPARATOR="__";
function grokMcpTool(merged){
  const input=merged?.rawInput;
  if(merged?._meta?.[GROK_TOOL_META]?.name!=="use_tool"&&input?.variant!=="UseTool")return null;
  const name=typeof input?.tool_name==="string"?input.tool_name:"",at=name.indexOf(GROK_MCP_SEPARATOR);
  if(at<=0||at+GROK_MCP_SEPARATOR.length>=name.length)return null;
  const args=input.tool_input&&typeof input.tool_input==="object"&&!Array.isArray(input.tool_input)?input.tool_input:{};
  return {server:name.slice(0,at),tool:name.slice(at+GROK_MCP_SEPARATOR.length),args};
}
const wrappedText=value=>typeof value==="string"?value:JSON.stringify(value);
function grokMcpResult(raw){
  if(!raw||typeof raw!=="object"||raw.type!=="MCP"||!raw.output||typeof raw.output!=="object")return null;
  if(Object.hasOwn(raw.output,"Error"))return {text:wrappedText(raw.output.Error),failed:true};
  if(Object.hasOwn(raw.output,"OkayOutput"))return {text:wrappedText(raw.output.OkayOutput),failed:raw.is_error===true};
  return null;
}
function grokMcpFrame(frame){
  const call=grokMcpTool(frame),result=grokMcpResult(frame.rawOutput);
  if(!call&&!result)return frame;
  const unwrapped={...frame};
  if(call)Object.assign(unwrapped,{namespace:call.server,tool:call.tool,title:`${call.server} / ${call.tool}`,rawInput:call.args});
  if(result){unwrapped.rawOutput=result.text;if(result.failed&&unwrapped.status==="completed")unwrapped.status="failed"}
  return unwrapped;
}

// What a call says as text of its content.
function contentText(content){
  const said=(Array.isArray(content)?content:[]).map(entry=>entry?.type==="content"&&entry.content?.type==="text"?entry.content.text:null).filter(text=>typeof text==="string"&&text);
  return said.length?said.join("\n"):null;
}
// Why an edit failed, for one whose raw output says it in an object.
const failureText=raw=>[raw?.error?.message,raw?.error,raw?.message].find(value=>typeof value==="string"&&value)??null;
const CHANGES_FILES=new Set(["edit","delete","move"]);

// Adds the normalized fields to a merged tool frame. Plain-string rawOutput is left to the relay. An agent need give no raw output: what a
// command printed, and why an edit failed, can come as the text of the call's content alone (Antigravity's do).
export function acpToolFrame(state){
  const merged=grokMcpFrame(state),frame={...merged};
  if(typeof merged.rawOutput!=="string"){
    const text=acpToolOutputText(merged.rawOutput);
    const said=text??(merged.kind==="execute"?contentText(merged.content):null);if(said!=null)frame.aggregatedOutput=said.slice(0,OUTPUT_LIMIT);
    if(merged.status==="failed"&&CHANGES_FILES.has(merged.kind)){const why=failureText(merged.rawOutput)??text??contentText(merged.content);if(why)frame.rawOutput=why.slice(0,OUTPUT_LIMIT)}
  }
  const exitCode=acpToolExitCode(merged.rawOutput);if(exitCode!=null)frame.exitCode=exitCode;
  const changes=acpDiffChanges(merged.content);if(changes.length)frame.changes=changes;
  return frame;
}
