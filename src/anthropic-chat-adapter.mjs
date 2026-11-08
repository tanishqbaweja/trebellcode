import { randomUUID } from "node:crypto";
import { providerTurnToChat } from "./provider-turn.mjs";

export const ANTHROPIC_PRE_SERIALIZED_MESSAGES=Symbol.for("trebell.anthropic.pre-serialized-messages");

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
  return {ref:message,role:message?.role,content:message?.content,calls,toolCallId:message?.toolCallId||message?.tool_call_id||null};
}

function sameCanonicalMessageSnapshot(snapshot,message){
  if(!snapshot||snapshot.ref!==message||snapshot.role!==message?.role||snapshot.content!==message?.content)return false;
  if(snapshot.calls!==(message?.toolCalls||message?.tool_calls||null))return false;
  return snapshot.toolCallId===(message?.toolCallId||message?.tool_call_id||null);
}

function stableCanonicalAnthropicMessage(message){
  if(message?.role!=="assistant")return true;
  for(const call of message.toolCalls||message.tool_calls||[])if(!String(call?.id||call?.call_id||"").trim())return false;
  return true;
}

function appendCanonicalAnthropicMessage(state,message,{allowGeneratedToolIds=true}={}){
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
export function createAnthropicMessageProjector(){
  let sourceRef=null,processed=0,snapshots=[],state=anthropicBuildState(),messageJsonParts=[],messageJsonInner="",disabled=false;
  const reset=source=>{sourceRef=source;processed=0;snapshots=[];state=anthropicBuildState();messageJsonParts=[];messageJsonInner="";disabled=false};
  return input=>{
    const source=Array.isArray(input)?input:[];
    if(source!==sourceRef||source.length<processed)reset(source);
    if(!disabled&&processed){for(let index=0;index<processed;index++)if(!sameCanonicalMessageSnapshot(snapshots[index],source[index])){reset(source);break}}
    if(disabled)return null;
    const {system,messages}=state;
    for(let index=processed;index<source.length;index++){
      const message=source[index];if(!stableCanonicalAnthropicMessage(message)){disabled=true;return null}
      const previousLength=messages.length;
      if(!appendCanonicalAnthropicMessage(state,message,{allowGeneratedToolIds:false})){disabled=true;return null}
      if(messages.length>previousLength){const part=JSON.stringify(messages.at(-1));messageJsonParts.push(part);messageJsonInner+=messageJsonInner?","+part:part}
      else if(messages.length){messageJsonParts[messageJsonParts.length-1]=JSON.stringify(messages.at(-1));messageJsonInner=messageJsonParts.join(",")}
      snapshots.push(canonicalMessageSnapshot(message));processed++;
    }
    return {messages,messagesJson:`[${messageJsonInner}]`,system:system.length?system.join("\n\n"):null};
  };
}

export function providerTurnToAnthropic(request={},{stream=false,scaffold=null,messageProjector=null}={}){
  const resolvedScaffold=scaffold&&typeof scaffold==="object"?scaffold:chatToAnthropic(providerTurnToChat({...request,messages:[]})),projected=typeof messageProjector==="function"?messageProjector(request.messages):null,state=anthropicBuildState(),{system,messages}=state;
  if(!projected)for(const message of Array.isArray(request.messages)?request.messages:[])appendCanonicalAnthropicMessage(state,message);
  const out={model:resolvedScaffold.model,max_tokens:resolvedScaffold.max_tokens,messages:projected?.messages||messages,stream:Boolean(stream)};
  if(projected?.messagesJson)try{Object.defineProperty(out,ANTHROPIC_PRE_SERIALIZED_MESSAGES,{value:projected.messagesJson,enumerable:false,configurable:true})}catch{}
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

export function providerTurnAnthropicScaffold(request={}){
  return chatToAnthropic(providerTurnToChat({...request,messages:[]}));
}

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
    max_tokens:Number.isFinite(body.max_tokens)?body.max_tokens:8192,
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
    if(body.tool_choice==="auto")out.tool_choice={type:"auto"};
    else if(body.tool_choice==="required")out.tool_choice={type:"any"};
    else if(body.tool_choice?.type==="function"&&body.tool_choice.function?.name)out.tool_choice={type:"tool",name:body.tool_choice.function.name};
  }
  if(typeof body.temperature==="number")out.temperature=body.temperature;
  if(typeof body.top_p==="number")out.top_p=body.top_p;
  if(Array.isArray(body.stop))out.stop_sequences=body.stop;
  if(body.reasoning_effort!=null&&String(body.reasoning_effort).trim()){
    out.thinking={type:"adaptive"};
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

export function anthropicSseToChatStream(source,{model=""}={}){
  const decoder=new TextDecoder();
  const encoder=new TextEncoder();
  const id=`chatcmpl_${randomUUID()}`;
  const reader=source.getReader();
  let cancelled=false;
  let buffer="";
  let finishReason=null;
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

  const line=(value)=>encoder.encode(`data: ${JSON.stringify(value)}\n\n`);
  return new ReadableStream({
    async start(controller){
      try{
        for(;;){
          const {done,value}=await reader.read();
          if(done||cancelled)break;
          buffer+=decoder.decode(value,{stream:true});
          const blocks=buffer.split(/\r?\n\r?\n/);
          buffer=blocks.pop()||"";
          for(const block of blocks){
            const dataLines=block.split(/\r?\n/).filter(v=>v.startsWith("data:"));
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
              const delta=event.delta||{};
              if(delta.type==="text_delta"&&delta.text){
                controller.enqueue(line(openAiChunk({id,model,delta:{content:delta.text}})));
              }else if(delta.type==="input_json_delta"){
                const toolIndex=toolIndexes.get(event.index)??0;
                controller.enqueue(line(openAiChunk({id,model,delta:{tool_calls:[{index:toolIndex,function:{arguments:delta.partial_json||""}}]}})));
              }
            }else if(event.type==="message_delta"){
              finishReason=mapStopReason(event.delta?.stop_reason)||finishReason;
              readUsage(event.usage);
            }
          }
        }
        if(cancelled)return;
        controller.enqueue(line(openAiChunk({id,model,delta:{},finish_reason:finishReason||"stop",usage:chatUsage(usage)})));
        controller.enqueue(encoder.encode("data: [DONE]\n\n"));
        controller.close();
      }catch(error){if(!cancelled)controller.error(error)}
      finally{reader.releaseLock()}
    },
    async cancel(reason){cancelled=true;try{await reader.cancel(reason)}catch{}},
  });
}

export function anthropicMessageToChatCompletion(message={},fallbackModel=""){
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
  return {
    id:message.id||`chatcmpl_${randomUUID()}`,
    object:"chat.completion",
    created:Math.floor(Date.now()/1000),
    model:message.model||fallbackModel,
    choices:[{
      index:0,
      message:{role:"assistant",content:content.join(""),...(tool_calls.length?{tool_calls}:{})},
      finish_reason:mapStopReason(message.stop_reason)||"stop",
    }],
    usage,
  };
}

export async function adaptAnthropicResponse(upstream,{stream,model}={}){
  if(!upstream.ok)return upstream;
  const contentType=upstream.headers.get("content-type")||"";
  if(stream&&upstream.body&&!contentType.includes("application/json")){
    return new Response(anthropicSseToChatStream(upstream.body,{model}),{
      status:upstream.status,
      headers:{"content-type":"text/event-stream; charset=utf-8","cache-control":"no-cache","connection":"keep-alive"},
    });
  }
  const json=await upstream.json();
  const converted=anthropicMessageToChatCompletion(json,model);
  if(stream){
    const encoder=new TextEncoder();
    const text=converted.choices?.[0]?.message?.content||"";
    const calls=converted.choices?.[0]?.message?.tool_calls||[];
    const id=converted.id;
    const streamBody=new ReadableStream({start(controller){
      if(text)controller.enqueue(encoder.encode(`data: ${JSON.stringify(openAiChunk({id,model:converted.model,delta:{content:text}}))}\n\n`));
      if(calls.length)controller.enqueue(encoder.encode(`data: ${JSON.stringify(openAiChunk({id,model:converted.model,delta:{tool_calls:calls.map((call,index)=>({...call,index}))}}))}\n\n`));
      controller.enqueue(encoder.encode(`data: ${JSON.stringify(openAiChunk({id,model:converted.model,delta:{},finish_reason:converted.choices?.[0]?.finish_reason||"stop",usage:converted.usage}))}\n\n`));
      controller.enqueue(encoder.encode("data: [DONE]\n\n"));
      controller.close();
    }});
    return new Response(streamBody,{status:200,headers:{"content-type":"text/event-stream; charset=utf-8"}});
  }
  return Response.json(converted,{status:upstream.status});
}
