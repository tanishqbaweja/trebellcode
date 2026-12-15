import { createHash, randomUUID } from "node:crypto";
import { NATIVE_ANTHROPIC_CONTENT, providerTurnToChat } from "./provider-turn.mjs";

export const ANTHROPIC_PRE_SERIALIZED_MESSAGES=Symbol.for("trebell.anthropic.pre-serialized-messages");
// The binding a request body was built for (anthropicPrefixBinding), which the provider manager puts on the reply it returns.
export const ANTHROPIC_THINKING_BINDING=Symbol.for("trebell.anthropic.thinking-binding");

// The output cap of a Native turn that names none (a relaxed retry after a cut, a final-answer-only turn): the loop's ordinary action
// ceiling (ACTION_TURN_MAX_OUTPUT_TOKENS in src/native-agent-loop.mjs), or the model's own output limit where that is lower. Anthropic
// requires max_tokens, and thinking counts toward it (claude-api skill, shared/model-migration.md, Migrating to Claude Opus 5.5,
// breaking change 1, step 3), so the 8,192 that 2.1.6 fell back to cut Claude Opus 5.5's thinking short. Every request in Anthropic's
// format that names no cap asks for it (chatToAnthropic), the Anthropic API's and a relay's alike. The documented limits are the
// Output limits table of the docs' thinking page (platform.claude.com/docs/en/build-with-claude/thinking, read 2026-11-15) and
// shared/models.md's Max Output column: 128K for every current model and Claude Mythos Preview, 64K for Claude Haiku 4.5 and for the
// older Claude Opus 4.5 and Sonnet 4.5. listedLimit is the model's own limit from Anthropic's model list (its max_tokens, which the
// provider manager keeps when it reads the list); the lower of the two counts. A model neither names gets the action ceiling too,
// never 8,192.
export const ANTHROPIC_ACTION_OUTPUT_TOKENS=65_536;
const ANTHROPIC_DOCUMENTED_OUTPUT_LIMITS=new Map([
  ...["claude-fable-5-2","claude-mythos-5-2","claude-fable-5-1","claude-mythos-5-1","claude-fable-5","claude-mythos-5","claude-mythos-preview","claude-opus-5-5","claude-opus-5","claude-opus-4-8","claude-opus-4-7","claude-opus-4-6","claude-sonnet-5-5","claude-sonnet-5","claude-sonnet-4-6","claude-haiku-5-5"].map(model=>[model,128_000]),
  ...["claude-haiku-4-5","claude-haiku-4-5-20251001","claude-opus-4-5","claude-opus-4-5-20251101","claude-sonnet-4-5","claude-sonnet-4-5-20250929"].map(model=>[model,64_000]),
]);
export function anthropicTurnOutputCap(model,listedLimit=null){
  const listed=Math.trunc(Number(listedLimit));
  const limits=[ANTHROPIC_DOCUMENTED_OUTPUT_LIMITS.get(String(model||"").trim().toLowerCase()),Number.isFinite(listed)&&listed>0?listed:null].filter(Boolean);
  return Math.min(ANTHROPIC_ACTION_OUTPUT_TOKENS,...limits);
}

// Whether a request to Anthropic runs with thinking: the thinking it names, else the model's own default. Claude 5 and later models
// and Claude Mythos Preview think when a request names none; Claude Opus 4.8 and the other Claude 4 models, and older ones, do not
// (docs: build-with-claude/thinking, "Configuring thinking", the table of what each model does with each thinking value). A model
// this does not know is taken to think, as the newest models do.
const ANTHROPIC_THINKING_OFF_BY_DEFAULT=/^claude-(?:(?:opus|sonnet|haiku)-4(?:$|[-.])|[1-3](?:$|[-.])|instant)/;
export function anthropicThinkingOn(model,thinking=null){
  if(thinking&&typeof thinking==="object")return String(thinking.type||"")!=="disabled";
  return !ANTHROPIC_THINKING_OFF_BY_DEFAULT.test(String(model||"").trim().toLowerCase());
}

// The thinking a Chat body asks of Anthropic (chatToAnthropic): adaptive at the body's reasoning effort, or none named. It is the only
// thinking Trebell sends Anthropic: no request of Trebell's names manual extended thinking (thinking.type "enabled").
function anthropicRequestThinking(body){
  return body?.reasoning_effort!=null&&String(body.reasoning_effort).trim()?{type:"adaptive"}:null;
}

// Whether Anthropic refuses, with HTTP 400, a forced tool call (tool_choice "any", or "tool" with a name) in a request to this model
// with this thinking. The docs (build-with-claude/thinking, read 2026-11-15, "Thinking with tool use" item 1 and "Response prefill and
// forced tool use"): Claude Opus 5.5, Sonnet 5.5, Fable 5.2, Mythos 5.2, Fable 5.1 and Mythos 5.1 refuse forced tool use on every
// request (matched with a date after the name too, should a dated ID appear: the docs give them dateless IDs only); manual extended
// thinking takes only auto or none, on every model; adaptive thinking, also on the models that think by default, takes a forced call
// on the others, whose reply then starts with the call and has no thinking block. ANTHROPIC_FORCED_CALL_WITH_THINKING names the models
// the docs say take it while they think. Any other model is taken to refuse it when the request thinks (anthropicThinkingOn): one this
// code does not know, as the newest models refuse it, and Claude Opus 4.5, Sonnet 4.5, Haiku 4.5 and older models, whose only thinking
// is manual (the docs' "Configuring thinking" table refuses adaptive on them). A request that does not think keeps a forced call on
// every model but those six.
const ANTHROPIC_FORCED_CALL_REFUSED=/^claude-(?:opus-5-5|sonnet-5-5|fable-5-[12]|mythos-5-[12])(?:-\d{8})?$/;
const ANTHROPIC_FORCED_CALL_WITH_THINKING=new Set(["claude-opus-5","claude-sonnet-5","claude-haiku-5-5","claude-fable-5","claude-mythos-5","claude-mythos-preview","claude-opus-4-8","claude-opus-4-7","claude-opus-4-6","claude-sonnet-4-6"]);
export function anthropicForcedToolChoiceRefused(model,thinking=null){
  const id=String(model||"").trim().toLowerCase();
  if(ANTHROPIC_FORCED_CALL_REFUSED.test(id))return true;
  if(thinking&&typeof thinking==="object"&&String(thinking.type||"")==="enabled")return true;
  return anthropicThinkingOn(id,thinking)&&!ANTHROPIC_FORCED_CALL_WITH_THINKING.has(id);
}

function textContent(content){
  if(typeof content==="string")return content;
  if(!Array.isArray(content))return "";
  return content.map(part=>{
    if(typeof part==="string")return part;
    if(part?.type==="text")return part.text||"";
    return "";
  }).join("");
}

function anthropicToolResultContent(content){
  if(typeof content==="string")return content;
  if(!Array.isArray(content))return textContent(content);
  const blocks=[];
  for(const part of content){
    if(typeof part==="string"){if(part)blocks.push({type:"text",text:part});continue}
    if(["text","input_text","output_text"].includes(part?.type)&&typeof part.text==="string"){blocks.push({type:"text",text:part.text});continue}
    const url=part?.type==="image_url"?part.image_url?.url:part?.type==="input_image"?part.image_url:null;
    if(typeof url!=="string"||!url)continue;
    const match=url.match(/^data:([^;]+);base64,(.+)$/s);
    if(match)blocks.push({type:"image",source:{type:"base64",media_type:match[1],data:match[2]}});
    else blocks.push({type:"text",text:`Image result: ${url}`});
  }
  return blocks.length?blocks:"";
}

function safeJson(value){
  if(value&&typeof value==="object")return value;
  try{return JSON.parse(String(value||"{}"))}catch{return{}}
}

function pushMessage(messages,role,content){
  if(!content?.length)return;
  const previous=messages.at(-1);
  if(previous?.role===role&&Array.isArray(previous.content)){
    previous.content.push(...content);
    return;
  }
  messages.push({role,content});
}

// Trebell's system and developer messages that come before the conversation's first user, assistant or tool message are the
// request's system text. One that Trebell adds later in the conversation (a recovery, a checkpoint, a changed permission profile, a
// compaction prompt) goes where it is, as user text: moved into the system text it would change the start of every request after
// it, so the prompt cache wrote the whole conversation again, and after the model's reply it left the request ending on an
// assistant message, which the models without prefill (Claude Opus 5.5 and others) refuse with HTTP 400. Its first line says it
// comes from Trebell, not from the person.
export const TREBELL_NOTE_LEAD="Note from Trebell, the app running this session (not a message from the person):";

function trebellNoteBlock(text){
  return {type:"text",text:TREBELL_NOTE_LEAD+"\n\n"+text};
}

// Anthropic's rule for the user message after an assistant message with tool calls: its tool results come first, before any other
// block (text before a tool result is refused with HTTP 400). So a tool result that answers a call of the assistant message just
// before goes after that user message's leading tool results, ahead of a Trebell note or any text that joined it earlier. When the
// results come before everything else, as they do without a note, this appends, as pushMessage does.
function pushToolResult(messages,block){
  const previous=messages.at(-1),assistant=messages.at(-2);
  if(previous?.role==="user"&&Array.isArray(previous.content)&&assistant?.role==="assistant"&&Array.isArray(assistant.content)&&assistant.content.some(item=>item?.type==="tool_use"&&item.id===block.tool_use_id)){
    let at=0;while(at<previous.content.length&&previous.content[at]?.type==="tool_result")at++;
    previous.content.splice(at,0,block);return;
  }
  pushMessage(messages,"user",[block]);
}

// An instruction message's place: the system text while the conversation has not started, else a note in the conversation.
function appendInstruction(state,text){
  if(!text)return;
  if(state.open){state.system.push(text);return}
  pushMessage(state.messages,"user",[trebellNoteBlock(text)]);
}

function anthropicBuildState(){return {system:[],messages:[],open:true}}

function canonicalUserContent(content){
  if(typeof content==="string")return content?[{type:"text",text:content}]:[];
  if(!Array.isArray(content))return [];
  const blocks=[];
  for(const part of content){
    if(typeof part==="string"){if(part)blocks.push({type:"text",text:part});continue}
    if(["text","input_text","output_text"].includes(part?.type)&&typeof part.text==="string"){blocks.push({type:"text",text:part.text});continue}
    const url=part?.type==="image_url"?part.image_url?.url:part?.type==="input_image"?part.image_url:null;
    if(typeof url!=="string"||!url)continue;
    const match=url.match(/^data:([^;]+);base64,(.+)$/s);if(match)blocks.push({type:"image",source:{type:"base64",media_type:match[1],data:match[2]}});
  }
  return blocks;
}

function canonicalToolResultContent(content){
  if(typeof content==="string")return content;
  if(!Array.isArray(content))return textContent(content);
  const blocks=[];
  for(const part of content){
    if(typeof part==="string"){if(part)blocks.push({type:"text",text:part});continue}
    if(["text","input_text","output_text"].includes(part?.type)&&typeof part.text==="string"){blocks.push({type:"text",text:part.text});continue}
    const url=part?.type==="image_url"?part.image_url?.url:part?.type==="input_image"?part.image_url:null;
    if(typeof url!=="string"||!url)continue;
    const match=url.match(/^data:([^;]+);base64,(.+)$/s);
    if(match)blocks.push({type:"image",source:{type:"base64",media_type:match[1],data:match[2]}});else blocks.push({type:"text",text:`Image result: ${url}`});
  }
  return blocks.length?blocks:"";
}

function canonicalAssistantText(content){
  if(typeof content==="string")return content;
  if(!Array.isArray(content))return "";
  return content.map(part=>typeof part==="string"?part:["text","input_text","output_text"].includes(part?.type)?String(part.text||""):"").join("");
}

function canonicalToolName(call={}){
  const source=call?.function||call,raw=String(source?.name||call?.name||"tool"),namespace=String(call?.namespace||"").trim();
  if(namespace)return namespace+"__"+String(call?.name||source?.name||"tool");
  return raw;
}

function canonicalMessageSnapshot(message){
  const calls=message?.toolCalls||message?.tool_calls||null;
  return {ref:message,role:message?.role,content:message?.content,calls,toolCallId:message?.toolCallId||message?.tool_call_id||null,kept:message?.[NATIVE_ANTHROPIC_CONTENT]||null};
}

function sameCanonicalMessageSnapshot(snapshot,message){
  if(!snapshot||snapshot.ref!==message||snapshot.role!==message?.role||snapshot.content!==message?.content)return false;
  if(snapshot.calls!==(message?.toolCalls||message?.tool_calls||null))return false;
  if(snapshot.kept!==(message?.[NATIVE_ANTHROPIC_CONTENT]||null))return false;
  return snapshot.toolCallId===(message?.toolCallId||message?.tool_call_id||null);
}

// Keeping the model's thinking. Anthropic's rule for tool-use loops with adaptive thinking: pass each assistant turn's thinking blocks
// back unmodified (claude-api skill, shared/model-migration.md, Migrating to Claude Opus 5.5, breaking change 1, step 4, and its
// checklist), and on Claude Opus 5.5 and the other models with preserved thinking, a block's signature records the request that
// produced it: the top-level system text, the tools and every message before it (shared/preserved-thinking-migration.md, the opening
// paragraph). A block sent back after any of those changed fails that check: an HTTP 400 on an enforced account, which is every
// account created on or after 2026-08-31 (shared/model-migration.md, Claude Fable 5.1 from Claude Fable 5, breaking change 3). Native
// keeps its Anthropic history append-only, so a reply goes back exactly as it came (the assistant content as received,
// shared/preserved-thinking-migration.md Step 3, "Store and echo wire bytes"), with three guards:
// - The binding: each kept reply records the digest of the system text and tools of the request that produced it. Where a request is
//   built for other tools or system text (a request that offers one tool only, a compaction's brief, which offers none), the replies
//   bound to something else lose their thinking, and so does every reply before the last of them: the thinking a request carries is
//   then always a run that ends at the newest reply, which the check accepts (blocks may be dropped from the front, never from the
//   middle: shared/preserved-thinking-migration/causes.md, keep list).
// - The reply must still be what Native holds: its text blocks join to the message's text and its tool_use blocks are the message's
//   calls (id, name and input), else (a call the loop repaired, a text Native rewrote) it goes back as 2.1.6 built it, without
//   thinking. A reply that never went back with its thinking never has it, so no later block depends on it.
// - Only text, tool_use, thinking (with a signature) and redacted_thinking blocks are kept (anthropicKeptContent).
function anthropicReplayContent(message,binding){
  const kept=message?.[NATIVE_ANTHROPIC_CONTENT];
  if(!binding||!kept||kept.binding!==binding||!Array.isArray(kept.content)||!kept.content.length)return null;
  let text="";const uses=[];
  for(const block of kept.content){
    if(block?.type==="text"){if(typeof block.text!=="string")return null;text+=block.text}
    else if(block?.type==="tool_use")uses.push(block);
    else if(block?.type!=="thinking"&&block?.type!=="redacted_thinking")return null;
  }
  if(text!==canonicalAssistantText(message.content))return null;
  const calls=message.toolCalls||message.tool_calls||[];
  if(calls.length!==uses.length)return null;
  for(let index=0;index<calls.length;index++){
    const call=calls[index],source=call?.function||call,use=uses[index];
    if(String(call?.id||call?.call_id||"")!==String(use.id||"")||canonicalToolName(call)!==use.name)return null;
    let same=false;try{same=JSON.stringify(safeJson(source?.arguments??call?.arguments))===JSON.stringify(use.input??{})}catch{}
    if(!same)return null;
  }
  return kept.content.slice();
}

// The system text the request's leading instructions make (appendInstruction while the conversation has not started).
function anthropicLeadingSystemText(messages){
  const parts=[];
  for(const message of Array.isArray(messages)?messages:[]){
    if(!message||typeof message!=="object")continue;
    if(message.role==="system"||message.role==="developer"){const text=canonicalAssistantText(message.content).trim();if(text)parts.push(text);continue}
    if(["tool","assistant","user"].includes(message.role))break;
  }
  return parts.join("\n\n");
}

// The digest of what a thinking block is bound to besides the messages before it: the request's system text and its tools, in order
// (a reordering counts as a change, which only ever drops thinking the check would have kept).
const toolsJsonCache=new WeakMap();
export function anthropicPrefixBinding(system,tools){
  let toolsJson="[]";
  if(Array.isArray(tools)&&tools.length){toolsJson=toolsJsonCache.get(tools);if(toolsJson===undefined){toolsJson=JSON.stringify(tools);toolsJsonCache.set(tools,toolsJson)}}
  return createHash("sha256").update(String(system||"")).update("\0").update(toolsJson).digest("hex");
}

// The index from which kept replies go back with their thinking: past the last reply bound to another system text or other tools.
function anthropicThinkingWindowStart(source,binding){
  for(let index=source.length-1;index>=0;index--){const kept=source[index]?.[NATIVE_ANTHROPIC_CONTENT];if(kept&&kept.binding!==binding)return index+1}
  return 0;
}

function stableCanonicalAnthropicMessage(message){
  if(message?.role!=="assistant")return true;
  for(const call of message.toolCalls||message.tool_calls||[])if(!String(call?.id||call?.call_id||"").trim())return false;
  return true;
}

function appendCanonicalAnthropicMessage(state,message,{allowGeneratedToolIds=true,thinkingBinding=null}={}){
  if(!message||typeof message!=="object")return true;
  const {messages}=state;
  if(message.role==="system"||message.role==="developer"){
    appendInstruction(state,canonicalAssistantText(message.content).trim());return true;
  }
  if(message.role==="tool"){
    state.open=false;
    pushToolResult(messages,{type:"tool_result",tool_use_id:String(message.toolCallId||message.tool_call_id||""),content:canonicalToolResultContent(message.content)});return true;
  }
  if(message.role==="assistant"){
    state.open=false;
    const replay=anthropicReplayContent(message,thinkingBinding);if(replay){pushMessage(messages,"assistant",replay);return true}
    const blocks=[],text=canonicalAssistantText(message.content);if(text)blocks.push({type:"text",text});
    for(const call of message.toolCalls||message.tool_calls||[]){const source=call?.function||call,id=String(call?.id||call?.call_id||"");if(!id&&!allowGeneratedToolIds)return false;blocks.push({type:"tool_use",id:id||`toolu_${randomUUID()}`,name:canonicalToolName(call),input:safeJson(source?.arguments??call?.arguments)})}
    pushMessage(messages,"assistant",blocks);return true;
  }
  if(message.role==="user"){state.open=false;pushMessage(messages,"user",canonicalUserContent(message.content))}
  return true;
}

// The projector keeps one build per conversation and serializes each message once; only the last message, the one a later message
// can still join (a tool result, a user message, a Trebell note), is serialized again. Instructions in the conversation's leading
// block are system text and add nothing to the messages, so a conversation with no later instruction sends what it sent before.
// A kept reply goes back with its thinking only when the request is built for the binding it was produced under and it lies past the
// last reply bound to anything else (anthropicThinkingWindowStart); a change of either rebuilds the whole conversation.
export function createAnthropicMessageProjector(){
  let sourceRef=null,processed=0,snapshots=[],state=anthropicBuildState(),messageJsonParts=[],messageJsonInner="",disabled=false,builtBinding=null,builtWindow=0;
  const reset=source=>{sourceRef=source;processed=0;snapshots=[];state=anthropicBuildState();messageJsonParts=[];messageJsonInner="";disabled=false};
  return (input,{thinkingBinding=null}={})=>{
    const source=Array.isArray(input)?input:[];
    if(source!==sourceRef||source.length<processed)reset(source);
    if(!disabled&&processed){for(let index=0;index<processed;index++)if(!sameCanonicalMessageSnapshot(snapshots[index],source[index])){reset(source);break}}
    const window=thinkingBinding?anthropicThinkingWindowStart(source,thinkingBinding):Infinity;
    if(processed&&(thinkingBinding!==builtBinding||window!==builtWindow))reset(source);
    builtBinding=thinkingBinding;builtWindow=window;
    if(disabled)return null;
    const {system,messages}=state;
    for(let index=processed;index<source.length;index++){
      const message=source[index];if(!stableCanonicalAnthropicMessage(message)){disabled=true;return null}
      const previousLength=messages.length;
      if(!appendCanonicalAnthropicMessage(state,message,{allowGeneratedToolIds:false,thinkingBinding:index>=window?thinkingBinding:null})){disabled=true;return null}
      if(messages.length>previousLength){const part=JSON.stringify(messages.at(-1));messageJsonParts.push(part);messageJsonInner+=messageJsonInner?","+part:part}
      else if(messages.length){messageJsonParts[messageJsonParts.length-1]=JSON.stringify(messages.at(-1));messageJsonInner=messageJsonParts.join(",")}
      snapshots.push(canonicalMessageSnapshot(message));processed++;
    }
    return {messages,messagesJson:`[${messageJsonInner}]`,system:system.length?system.join("\n\n"):null};
  };
}

// thinkingReplay: send kept replies with their thinking (the Anthropic API lane, src/provider-manager.mjs); off, every reply is built as
// 2.1.6 built it.
export function providerTurnToAnthropic(request={},{stream=false,scaffold=null,messageProjector=null,thinkingReplay=false}={}){
  const resolvedScaffold=scaffold&&typeof scaffold==="object"?scaffold:providerTurnAnthropicScaffold(request);
  const thinkingBinding=thinkingReplay===true?anthropicPrefixBinding(anthropicLeadingSystemText(request.messages),resolvedScaffold.tools):null;
  const projected=typeof messageProjector==="function"?messageProjector(request.messages,{thinkingBinding}):null,state=anthropicBuildState(),{system,messages}=state;
  if(!projected){
    const source=Array.isArray(request.messages)?request.messages:[],window=thinkingBinding?anthropicThinkingWindowStart(source,thinkingBinding):Infinity;
    for(let index=0;index<source.length;index++)appendCanonicalAnthropicMessage(state,source[index],{thinkingBinding:index>=window?thinkingBinding:null});
  }
  const out={model:resolvedScaffold.model,max_tokens:resolvedScaffold.max_tokens,messages:projected?.messages||messages,stream:Boolean(stream)};
  if(projected?.messagesJson)try{Object.defineProperty(out,ANTHROPIC_PRE_SERIALIZED_MESSAGES,{value:projected.messagesJson,enumerable:false,configurable:true})}catch{}
  if(thinkingBinding)try{Object.defineProperty(out,ANTHROPIC_THINKING_BINDING,{value:thinkingBinding,enumerable:false,configurable:true})}catch{}
  const systemText=projected?.system??(system.length?system.join("\n\n"):null);if(systemText)out.system=systemText;
  if(Array.isArray(resolvedScaffold.tools)&&resolvedScaffold.tools.length)out.tools=resolvedScaffold.tools;
  if(resolvedScaffold.tool_choice)out.tool_choice=resolvedScaffold.tool_choice;
  if(typeof resolvedScaffold.temperature==="number")out.temperature=resolvedScaffold.temperature;
  if(typeof resolvedScaffold.top_p==="number")out.top_p=resolvedScaffold.top_p;
  if(Array.isArray(resolvedScaffold.stop_sequences))out.stop_sequences=resolvedScaffold.stop_sequences;
  if(resolvedScaffold.thinking)out.thinking=resolvedScaffold.thinking;
  if(resolvedScaffold.output_config)out.output_config=resolvedScaffold.output_config;
  return out;
}

// The Anthropic API's request scaffold for a Native turn: chatToAnthropic's, so a turn that names no output cap asks for the turn cap
// (anthropicTurnOutputCap) there too.
export function providerTurnAnthropicScaffold(request={}){
  return chatToAnthropic(providerTurnToChat({...request,messages:[]}));
}

// Every request in Anthropic's format is built here: the Anthropic API's (through providerTurnAnthropicScaffold) and a relay's that
// speaks it, JustWorker's claude-opus-4-8, so the relay follows the Anthropic lane's fixes made here, as intended: a company's models
// belong to its lane (tests/justworker-anthropic-format.test.mjs says which fixes it follows and which stay the Anthropic API's own).
// Among them, a request that names no output cap asks for the turn cap (anthropicTurnOutputCap), never 8,192: the relay's relaxed
// retry after a cut was cut again at 8,192, as thinking counts toward max_tokens.
export function chatToAnthropic(body={}){
  const state=anthropicBuildState(),{system,messages}=state;
  for(const message of Array.isArray(body.messages)?body.messages:[]){
    if(!message||typeof message!=="object")continue;
    if(message.role==="system"||message.role==="developer"){
      appendInstruction(state,textContent(message.content).trim());
      continue;
    }
    state.open=false;
    if(message.role==="tool"){
      pushToolResult(messages,{
        type:"tool_result",
        tool_use_id:String(message.tool_call_id||""),
        content:anthropicToolResultContent(message.content),
      });
      continue;
    }
    if(message.role==="assistant"){
      const blocks=[];
      const text=textContent(message.content);
      if(text)blocks.push({type:"text",text});
      for(const call of Array.isArray(message.tool_calls)?message.tool_calls:[]){
        if(call?.type!=="function")continue;
        blocks.push({
          type:"tool_use",
          id:String(call.id||`toolu_${randomUUID()}`),
          name:String(call.function?.name||"tool"),
          input:safeJson(call.function?.arguments),
        });
      }
      pushMessage(messages,"assistant",blocks);
      continue;
    }
    const blocks=[];
    if(typeof message.content==="string"){
      if(message.content)blocks.push({type:"text",text:message.content});
    }else if(Array.isArray(message.content)){
      for(const part of message.content){
        if(part?.type==="text"&&typeof part.text==="string")blocks.push({type:"text",text:part.text});
        else if(part?.type==="image_url"&&typeof part.image_url?.url==="string"){
          const match=part.image_url.url.match(/^data:([^;]+);base64,(.+)$/s);
          if(match)blocks.push({type:"image",source:{type:"base64",media_type:match[1],data:match[2]}});
        }
      }
    }
    pushMessage(messages,"user",blocks);
  }

  const out={
    model:body.model,
    max_tokens:Number.isFinite(body.max_tokens)?body.max_tokens:anthropicTurnOutputCap(body.model),
    messages,
    stream:body.stream!==false,
  };
  if(system.length)out.system=system.join("\n\n");
  if(Array.isArray(body.tools)&&body.tools.length){
    out.tools=body.tools.filter(t=>t?.type==="function"&&t.function?.name).map(t=>({
      name:t.function.name,
      description:t.function.description||"",
      input_schema:t.function.parameters||{type:"object",properties:{}},
    }));
  }
  if(body.tool_choice){
    // A forced call ("required", or one named function) goes as Anthropic's auto only where Anthropic would refuse it with HTTP 400
    // (anthropicForcedToolChoiceRefused): the instruction that asked for the call then does the asking, the docs' way on those models
    // (tool_choice auto, with the prompt saying when to use the tool). Every other request sends it as 2.1.6 did: "any", or "tool"
    // with the name, also while the model thinks.
    const forced=body.tool_choice==="required"||(body.tool_choice?.type==="function"&&Boolean(body.tool_choice.function?.name));
    if(body.tool_choice==="auto"||(forced&&anthropicForcedToolChoiceRefused(body.model,anthropicRequestThinking(body))))out.tool_choice={type:"auto"};
    else if(body.tool_choice==="required")out.tool_choice={type:"any"};
    else if(body.tool_choice?.type==="function"&&body.tool_choice.function?.name)out.tool_choice={type:"tool",name:body.tool_choice.function.name};
  }
  if(typeof body.temperature==="number")out.temperature=body.temperature;
  if(typeof body.top_p==="number")out.top_p=body.top_p;
  if(Array.isArray(body.stop))out.stop_sequences=body.stop;
  const thinking=anthropicRequestThinking(body);
  if(thinking){
    out.thinking=thinking;
    out.output_config={effort:String(body.reasoning_effort).trim()};
  }
  return out;
}

function openAiChunk({id,model,delta={},finish_reason=null,usage}={}){
  return {
    id,
    object:"chat.completion.chunk",
    created:Math.floor(Date.now()/1000),
    model:model||"",
    choices:[{index:0,delta,finish_reason}],
    ...(usage?{usage}:{}),
  };
}

function usageSpeed(usage){
  const speed=typeof usage?.speed==="string"?usage.speed.trim().toLowerCase():"";
  return speed||null;
}

// The content of a reply that Native keeps to send back (NATIVE_ANTHROPIC_CONTENT in src/provider-turn.mjs): every block as received, when
// it holds a thinking or redacted_thinking block and nothing but text, tool_use and those. A thinking block without its signature, or a
// redacted one without its data, cannot be sent back (a block whose signature does not verify is always refused,
// shared/model-migration.md, breaking change 3), so such a reply is not kept. A reply Anthropic stopped (stop_reason "refusal") is not
// kept either: its output may be cut off anywhere and is discarded (shared/model-migration.md, refusal stop reason).
function anthropicKeptContent(content,stopReason){
  if(!Array.isArray(content)||!content.length||stopReason==="refusal")return null;
  let thinking=false;
  for(const block of content){
    if(block?.type==="thinking"){if(typeof block.thinking!=="string"||typeof block.signature!=="string"||!block.signature)return null;thinking=true}
    else if(block?.type==="redacted_thinking"){if(typeof block.data!=="string"||!block.data)return null;thinking=true}
    else if(block?.type!=="text"&&block?.type!=="tool_use")return null;
  }
  return thinking?content:null;
}

// "refusal" stays its own finish reason: the provider stopped the response (its safety check, or the model declining), so what it
// holds may be cut off anywhere, a tool call's arguments too. The Anthropic lane's loop drops such a response and runs none of its
// calls (providerRefusalRecovery, src/native-configuration.mjs nativeProviderLoopOptions); a lane without it reads it as an end.
function mapStopReason(reason){
  if(reason==="tool_use")return"tool_calls";
  if(reason==="max_tokens")return"length";
  if(reason==="refusal")return"refusal";
  return reason?"stop":null;
}

// Anthropic's usage in OpenAI chat terms: the prompt counts the input read from and written to the cache too, and the thinking the
// model reports (output_tokens_details.thinking_tokens, which its output tokens include) is its reasoning. usage.speed, which fast
// mode's responses carry ("fast", or "standard" for a request that ran at standard speed), stays with it.
// This is the one place a reply's thinking tokens are counted (completion_tokens_details.reasoning_tokens, which provider-turn reads as
// reasoningOutputTokens), so a cost report can split thinking from visible output (claude-api skill, shared/cost-optimization.md, "Two
// fields sharpen it"). Thinking is output, limited by max_tokens together with the reply's text (shared/model-migration.md: Migrating to
// Claude Opus 5.5, breaking change 1, step 3; "max_tokens is a hard limit on total output (thinking + response text)" under Claude
// Sonnet 5), so the count is a part of output_tokens, never added to them: output tokens and their price are unchanged. A reply without
// the field records none: no estimate is made, as under the default display the thinking text is empty and the signature is opaque.
function chatUsage({input=0,cacheRead=0,cacheWrite=0,output=0,thinking=null,speed=null}={}){
  const prompt=input+cacheRead+cacheWrite;
  return {prompt_tokens:prompt,completion_tokens:output,total_tokens:prompt+output,prompt_tokens_details:{cached_tokens:cacheRead,cache_write_tokens:cacheWrite},...(thinking==null?{}:{completion_tokens_details:{reasoning_tokens:thinking}}),...(speed?{speed}:{})};
}
const tokenCount=value=>value==null||value===""||!Number.isFinite(Number(value))?null:Math.max(0,Math.trunc(Number(value)));

// An error event inside a 200 stream retries as the same error does as an HTTP status: overloaded (529) and api (500) errors are
// transient, failures of Anthropic's own servers (serverFailure, which a Native turn waits out), and a rate limit (429) is
// back-pressure. Its type becomes the error code; no status is set.
function anthropicStreamError(providerError={}){
  const error=new Error(providerError?.message||"Anthropic provider stream error"),type=String(providerError?.type||"").trim();
  if(type)error.code=type;
  if(type==="rate_limit_error"){error.retryable=true;error.rateLimited=true}
  else if(type==="overloaded_error"||type==="api_error"){error.retryable=true;error.serverFailure=true}
  return error;
}

// anthropicApi: the stream comes from Anthropic's own API (the anthropic provider), whose replies keep their thinking; a relay that speaks
// the same format keeps none (its thinking tokens are counted as every reply's are, in chatUsage). The stream's blocks are put together
// as they come (content_block_start, then its deltas: text_delta, input_json_delta, and thinking_delta and signature_delta, whose string fields are
// added to the block's fields of the same name; shared/preserved-thinking-migration/causes.md names a parser that loses the
// signature_delta as a cause of broken thinking), and the kept content goes out on the last chunk as anthropic_content.
// thinking: each thinking delta's words also go out as a chunk of their own (anthropic_thinking), for a Native call whose stream an
// observer reads (the provider manager's stream sink passes them on as reasoning); the reply the chunks add up to is the same without.
export function anthropicSseToChatStream(source,{model="",anthropicApi=false,thinking=false}={}){
  const decoder=new TextDecoder();
  const encoder=new TextEncoder();
  const id=`chatcmpl_${randomUUID()}`;
  const reader=source.getReader();
  let cancelled=false;
  let buffer="";
  let finishReason=null;
  let stopReason=null;
  // message_start gives the input counts and message_delta the output's, each count in a message_delta the whole so far (the input's
  // too, when one carries them), so the last one read is the final count. usage.speed (fast mode's) is kept from whichever names it.
  const usage={input:0,cacheRead:0,cacheWrite:0,output:0,thinking:null,speed:null};
  const readUsage=value=>{
    for(const [field,name] of [["input","input_tokens"],["cacheRead","cache_read_input_tokens"],["cacheWrite","cache_creation_input_tokens"],["output","output_tokens"]]){const count=tokenCount(value?.[name]);if(count!=null)usage[field]=count}
    const thinking=tokenCount(value?.output_tokens_details?.thinking_tokens);if(thinking!=null)usage.thinking=thinking;
    usage.speed=usageSpeed(value)||usage.speed;
  };
  const toolIndexes=new Map();
  let nextToolIndex=0;
  // Anthropic's own API only: the blocks as they come, by index, and each tool_use block's input JSON so far.
  const blocks=anthropicApi===true?new Map():null,toolJson=new Map();
  const addFields=(block,delta)=>{for(const [key,value] of Object.entries(delta||{}))if(key!=="type"&&typeof value==="string")block[key]=(typeof block[key]==="string"?block[key]:"")+value};

  const line=(value)=>encoder.encode(`data: ${JSON.stringify(value)}\n\n`);
  return new ReadableStream({
    async start(controller){
      try{
        for(;;){
          const {done,value}=await reader.read();
          if(done||cancelled)break;
          buffer+=decoder.decode(value,{stream:true});
          const parts=buffer.split(/\r?\n\r?\n/);
          buffer=parts.pop()||"";
          for(const part of parts){
            const dataLines=part.split(/\r?\n/).filter(v=>v.startsWith("data:"));
            if(!dataLines.length)continue;
            const raw=dataLines.map(v=>v.slice(5).trimStart()).join("\n");
            if(!raw||raw==="[DONE]")continue;
            let event;try{event=JSON.parse(raw)}catch{continue}
            if(event.type==="error")throw anthropicStreamError(event.error);
            if(event.type==="message_start"){
              readUsage(event.message?.usage);
              if(event.message?.model)model=event.message.model;
            }else if(event.type==="content_block_start"){
              const blockValue=event.content_block||{};
              if(blocks&&blockValue&&typeof blockValue==="object")blocks.set(event.index,JSON.parse(JSON.stringify(blockValue)));
              if(blockValue.type==="text"&&blockValue.text){
                controller.enqueue(line(openAiChunk({id,model,delta:{content:blockValue.text}})));
              }else if(blockValue.type==="tool_use"){
                const toolIndex=nextToolIndex++;
                toolIndexes.set(event.index,toolIndex);
                controller.enqueue(line(openAiChunk({id,model,delta:{tool_calls:[{
                  index:toolIndex,
                  id:blockValue.id||`call_${randomUUID()}`,
                  type:"function",
                  function:{name:blockValue.name||"tool",arguments:""},
                }]}})));
              }
            }else if(event.type==="content_block_delta"){
              const delta=event.delta||{},block=blocks?.get(event.index);
              if(delta.type==="text_delta"&&delta.text){
                if(block)block.text=(typeof block.text==="string"?block.text:"")+delta.text;
                controller.enqueue(line(openAiChunk({id,model,delta:{content:delta.text}})));
              }else if(delta.type==="input_json_delta"){
                if(block)toolJson.set(event.index,(toolJson.get(event.index)||"")+(delta.partial_json||""));
                const toolIndex=toolIndexes.get(event.index)??0;
                controller.enqueue(line(openAiChunk({id,model,delta:{tool_calls:[{index:toolIndex,function:{arguments:delta.partial_json||""}}]}})));
              }else if(delta.type==="thinking_delta"||delta.type==="signature_delta"){
                if(block)addFields(block,delta);
                if(thinking===true&&delta.type==="thinking_delta"&&typeof delta.thinking==="string"&&delta.thinking)controller.enqueue(line(openAiChunk({id,model,delta:{anthropic_thinking:delta.thinking}})));
              }
            }else if(event.type==="message_delta"){
              stopReason=event.delta?.stop_reason||stopReason;
              finishReason=mapStopReason(event.delta?.stop_reason)||finishReason;
              readUsage(event.usage);
            }
          }
        }
        if(cancelled)return;
        let kept=null;
        if(blocks){
          let complete=true;
          const content=[...blocks.entries()].sort((a,b)=>a[0]-b[0]).map(([index,block])=>{
            if(block.type!=="tool_use"||!toolJson.has(index))return block;
            try{return {...block,input:JSON.parse(toolJson.get(index)||"{}")}}catch{complete=false;return block}
          });
          kept=complete?anthropicKeptContent(content,stopReason):null;
        }
        controller.enqueue(line({...openAiChunk({id,model,delta:{},finish_reason:finishReason||"stop",usage:chatUsage(usage)}),...(kept?{anthropic_content:kept}:{})}));
        controller.enqueue(encoder.encode("data: [DONE]\n\n"));
        controller.close();
      }catch(error){if(!cancelled)controller.error(error)}
      finally{reader.releaseLock()}
    },
    async cancel(reason){cancelled=true;try{await reader.cancel(reason)}catch{}},
  });
}

export function anthropicMessageToChatCompletion(message={},fallbackModel="",{anthropicApi=false}={}){
  const content=[];
  const tool_calls=[];
  for(const block of Array.isArray(message.content)?message.content:[]){
    if(block?.type==="text"&&typeof block.text==="string")content.push(block.text);
    else if(block?.type==="tool_use"){
      tool_calls.push({
        id:block.id||`call_${randomUUID()}`,
        type:"function",
        function:{name:block.name||"tool",arguments:JSON.stringify(block.input||{})},
      });
    }
  }
  const used=message.usage,usage=chatUsage({input:tokenCount(used?.input_tokens)??0,cacheRead:tokenCount(used?.cache_read_input_tokens)??0,cacheWrite:tokenCount(used?.cache_creation_input_tokens)??0,output:tokenCount(used?.output_tokens)??0,thinking:tokenCount(used?.output_tokens_details?.thinking_tokens),speed:usageSpeed(used)});
  const kept=anthropicApi===true?anthropicKeptContent(message.content,message.stop_reason):null;
  return {
    id:message.id||`chatcmpl_${randomUUID()}`,
    object:"chat.completion",
    created:Math.floor(Date.now()/1000),
    model:message.model||fallbackModel,
    choices:[{
      index:0,
      message:{role:"assistant",content:content.join(""),...(tool_calls.length?{tool_calls}:{}),...(kept?{anthropic_content:kept}:{})},
      finish_reason:mapStopReason(message.stop_reason)||"stop",
    }],
    usage,
  };
}

export async function adaptAnthropicResponse(upstream,{stream,model,anthropicApi=false,thinking=false}={}){
  if(!upstream.ok)return upstream;
  const contentType=upstream.headers.get("content-type")||"";
  if(stream&&upstream.body&&!contentType.includes("application/json")){
    return new Response(anthropicSseToChatStream(upstream.body,{model,anthropicApi,thinking}),{
      status:upstream.status,
      headers:{"content-type":"text/event-stream; charset=utf-8","cache-control":"no-cache","connection":"keep-alive"},
    });
  }
  const json=await upstream.json();
  const converted=anthropicMessageToChatCompletion(json,model,{anthropicApi});
  if(stream){
    const encoder=new TextEncoder();
    const text=converted.choices?.[0]?.message?.content||"";
    const calls=converted.choices?.[0]?.message?.tool_calls||[];
    const kept=converted.choices?.[0]?.message?.anthropic_content||null;
    const id=converted.id;
    const streamBody=new ReadableStream({start(controller){
      if(text)controller.enqueue(encoder.encode(`data: ${JSON.stringify(openAiChunk({id,model:converted.model,delta:{content:text}}))}\n\n`));
      if(calls.length)controller.enqueue(encoder.encode(`data: ${JSON.stringify(openAiChunk({id,model:converted.model,delta:{tool_calls:calls.map((call,index)=>({...call,index}))}}))}\n\n`));
      controller.enqueue(encoder.encode(`data: ${JSON.stringify({...openAiChunk({id,model:converted.model,delta:{},finish_reason:converted.choices?.[0]?.finish_reason||"stop",usage:converted.usage}),...(kept?{anthropic_content:kept}:{})})}\n\n`));
      controller.enqueue(encoder.encode("data: [DONE]\n\n"));
      controller.close();
    }});
    return new Response(streamBody,{status:200,headers:{"content-type":"text/event-stream; charset=utf-8"}});
  }
  return Response.json(converted,{status:upstream.status});
}
