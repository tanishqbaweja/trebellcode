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

// Tool results lead the user turn they are in: Anthropic refuses one whose text comes before them, so results that follow a note
// sent in place (instructionInPlace) go in front of it.
function pushMessage(messages,role,content){
  if(!content?.length)return;
  const previous=messages.at(-1);
  if(previous?.role===role&&Array.isArray(previous.content)){
    const at=content[0]?.type==="tool_result"?previous.content.findIndex(block=>block?.type!=="tool_result"):-1;
    if(at>=0)previous.content.splice(at,0,...content);else previous.content.push(...content);
    return;
  }
  messages.push({role,content});
}

// The system and developer messages a conversation starts with are the request's system prompt. One that comes once the conversation
// has started (a change of access level, a step of Trebell's own, the compaction instruction) is sent where it stands, as user text,
// as the Responses input keeps a developer message in place: the system prompt, and the cache of everything after it, stay as they
// were, and a request never ends on the assistant's reply, which current Claude models refuse as a prefill (HTTP 400).
function instructionInPlace(system,messages,text){
  if(!text)return;
  if(messages.length)pushMessage(messages,"user",[{type:"text",text}]);else system.push(text);
}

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

function appendCanonicalAnthropicMessage(system,messages,message,{allowGeneratedToolIds=true}={}){
  if(!message||typeof message!=="object")return true;
  if(message.role==="system"||message.role==="developer"){
    instructionInPlace(system,messages,canonicalAssistantText(message.content).trim());return true;
  }
  if(message.role==="tool"){
    pushMessage(messages,"user",[{type:"tool_result",tool_use_id:String(message.toolCallId||message.tool_call_id||""),content:canonicalToolResultContent(message.content)}]);return true;
  }
  if(message.role==="assistant"){
    const blocks=[],text=canonicalAssistantText(message.content);if(text)blocks.push({type:"text",text});
    for(const call of message.toolCalls||message.tool_calls||[]){const source=call?.function||call,id=String(call?.id||call?.call_id||"");if(!id&&!allowGeneratedToolIds)return false;blocks.push({type:"tool_use",id:id||`toolu_${randomUUID()}`,name:canonicalToolName(call),input:safeJson(source?.arguments??call?.arguments)})}
    pushMessage(messages,"assistant",blocks);return true;
  }
  if(message.role==="user")pushMessage(messages,"user",canonicalUserContent(message.content));
  return true;
}

export function createAnthropicMessageProjector(){
  let sourceRef=null,processed=0,snapshots=[],system=[],messages=[],messageJsonParts=[],messageJsonInner="",disabled=false;
  const reset=source=>{sourceRef=source;processed=0;snapshots=[];system=[];messages=[];messageJsonParts=[];messageJsonInner="";disabled=false};
  return input=>{
    const source=Array.isArray(input)?input:[];
    if(source!==sourceRef||source.length<processed)reset(source);
    if(!disabled&&processed){for(let index=0;index<processed;index++)if(!sameCanonicalMessageSnapshot(snapshots[index],source[index])){reset(source);break}}
    if(disabled)return null;
    for(let index=processed;index<source.length;index++){
      const message=source[index];if(!stableCanonicalAnthropicMessage(message)){disabled=true;return null}
      const previousLength=messages.length,systemLength=system.length;
      if(!appendCanonicalAnthropicMessage(system,messages,message,{allowGeneratedToolIds:false})){disabled=true;return null}
      if(messages.length>previousLength){const part=JSON.stringify(messages.at(-1));messageJsonParts.push(part);messageJsonInner+=messageJsonInner?","+part:part}
      else if(messages.length&&system.length===systemLength){messageJsonParts[messageJsonParts.length-1]=JSON.stringify(messages.at(-1));messageJsonInner=messageJsonParts.join(",")}
      snapshots.push(canonicalMessageSnapshot(message));processed++;
    }
    return {messages,messagesJson:`[${messageJsonInner}]`,system:system.length?system.join("\n\n"):null};
  };
}

export function providerTurnToAnthropic(request={},{stream=false,scaffold=null,messageProjector=null}={}){
  const resolvedScaffold=scaffold&&typeof scaffold==="object"?scaffold:chatToAnthropic(providerTurnToChat({...request,messages:[]})),projected=typeof messageProjector==="function"?messageProjector(request.messages):null,system=[],messages=[];
  if(!projected)for(const message of Array.isArray(request.messages)?request.messages:[])appendCanonicalAnthropicMessage(system,messages,message);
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
  const system=[];
  const messages=[];
  for(const message of Array.isArray(body.messages)?body.messages:[]){
    if(!message||typeof message!=="object")continue;
    if(message.role==="system"||message.role==="developer"){
      instructionInPlace(system,messages,textContent(message.content).trim());
      continue;
    }
    if(message.role==="tool"){
      pushMessage(messages,"user",[{
        type:"tool_result",
        tool_use_id:String(message.tool_call_id||""),
        content:anthropicToolResultContent(message.content),
      }]);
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

function mapStopReason(reason){
  if(reason==="tool_use")return"tool_calls";
  if(reason==="max_tokens")return"length";
  return reason?"stop":null;
}

// An error event inside a 200 stream retries as the same error does as an HTTP status: overloaded (529) and api (500) errors are
// transient and a rate limit (429) is back-pressure. Its type becomes the error code; no status is set.
function anthropicStreamError(providerError={}){
  const error=new Error(providerError?.message||"Anthropic provider stream error"),type=String(providerError?.type||"").trim();
  if(type)error.code=type;
  if(type==="rate_limit_error"){error.retryable=true;error.rateLimited=true}
  else if(type==="overloaded_error"||type==="api_error")error.retryable=true;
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
  let inputTokens=0;
  let cacheReadTokens=0;
  let cacheWriteTokens=0;
  let outputTokens=0;
  // usage.speed, which fast mode's responses carry: "fast", or "standard" for a request that ran at standard speed.
  let speed=null;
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
              inputTokens=Number(event.message?.usage?.input_tokens||0)||0;
              cacheReadTokens=Number(event.message?.usage?.cache_read_input_tokens||0)||0;
              cacheWriteTokens=Number(event.message?.usage?.cache_creation_input_tokens||0)||0;
              speed=usageSpeed(event.message?.usage)||speed;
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
              outputTokens=Number(event.usage?.output_tokens||outputTokens)||outputTokens;
              speed=usageSpeed(event.usage)||speed;
            }
          }
        }
        if(cancelled)return;
        controller.enqueue(line(openAiChunk({
          id,model,delta:{},finish_reason:finishReason||"stop",
          usage:{
            prompt_tokens:inputTokens+cacheReadTokens+cacheWriteTokens,
            completion_tokens:outputTokens,
            total_tokens:inputTokens+cacheReadTokens+cacheWriteTokens+outputTokens,
            prompt_tokens_details:{cached_tokens:cacheReadTokens,cache_write_tokens:cacheWriteTokens},
            ...(speed?{speed}:{}),
          },
        })));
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
  const fresh=Number(message.usage?.input_tokens||0)||0,cacheRead=Number(message.usage?.cache_read_input_tokens||0)||0,cacheWrite=Number(message.usage?.cache_creation_input_tokens||0)||0;
  const prompt=fresh+cacheRead+cacheWrite;
  const completion=Number(message.usage?.output_tokens||0)||0,speed=usageSpeed(message.usage);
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
    usage:{prompt_tokens:prompt,completion_tokens:completion,total_tokens:prompt+completion,prompt_tokens_details:{cached_tokens:cacheRead,cache_write_tokens:cacheWrite},...(speed?{speed}:{})},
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
