import { supportedReasoningEfforts } from "./model-reasoning-effort.mjs";
import { MODEL_PROVIDERS } from "./provider-manager.mjs";

// Short texts, such as a commit message, written by a model the person picked for them instead of the thread's own (docs/ui-spec/19-providers.md
// PROVIDER-TEXTS-01, S3-63): one of a provider of Trebell Native, or one that a program on this computer runs. The writer gets one message and
// nothing else: no tool, no file, no thread. When it cannot write, nobody writes in its place: the person's changes go only where they said.

export const SHORT_TEXT_TIMEOUT_MS=90_000,SHORT_TEXT_TEST_TIMEOUT_MS=30_000;
const HERE=new Set(["localhost","127.0.0.1","[::1]"]),MOST_BYTES=4*1024*1024;

/** Why a text was not written: code, the words for the person, and the reason in the writer's own words where it gave one. late: it had no more time. */
export class ShortTextFailure extends Error{
  constructor(code,words,{reason=null,late=false}={}){super(reason?`${words} ${reason}`:words);this.code=code;this.words=words;this.reason=reason;this.late=late}
}
const notHere=()=>new ShortTextFailure("not-here","This takes a program on this computer, at an address such as http://127.0.0.1:11434/v1.");
const said=text=>{const line=String(text??"").replace(/\s+/g," ").trim().slice(0,400);return line&&!/[.!?]$/.test(line)?line+".":line||null};

/** The address of a program on this computer as it is kept, or null for any other: one elsewhere, or one with a name, a password or a key in it. */
export function localAddress(value){
  let url;try{url=new URL(String(value??"").trim())}catch{return null}
  if(!["http:","https:"].includes(url.protocol)||!HERE.has(url.hostname)||url.username||url.password||url.search||url.hash)return null;
  return url.origin+url.pathname.replace(/\/+$/,"");
}

/**
 * providers: the server's ProviderManager. rowOf(provider, model): what the provider's list says of a model, where one was read. used(text): told
 * what a provider's model used for one, for the records.
 */
export function createShortTexts({providers,fetchImpl=globalThis.fetch,rowOf=()=>null,used=()=>{},now=()=>Date.now()}){
  // One request to the program, which has to answer itself: where it sends the request on to is not followed.
  async function asked(url,{signal=null,timeoutMs,...init}){
    const time=AbortSignal.timeout(timeoutMs),ends=signal?AbortSignal.any([signal,time]):time;let response,text;
    try{
      response=await fetchImpl(url,{...init,signal:ends,redirect:"manual"});
      if(response.status>=300&&response.status<400||response.type==="opaqueredirect")throw new ShortTextFailure("refused","It refused the request.",{reason:"It sends requests on to another address."});
      text=await response.text();if(text.length>MOST_BYTES)throw new Error("Its answer is too long.");
    }catch(error){
      if(signal?.aborted||error instanceof ShortTextFailure)throw error;
      const late=time.aborted,cause=error?.cause;throw new ShortTextFailure("not-answering","It did not answer.",{late,reason:late?`${Math.round(timeoutMs/1000)} seconds went by.`:said(cause?.errors?.[0]?.message||cause?.message||error?.message)});
    }
    let body=null;try{body=JSON.parse(text)}catch{}
    if(!response.ok)throw new ShortTextFailure("refused","It refused the request.",{reason:said(typeof body?.error==="string"?body.error:body?.error?.message)??`HTTP ${response.status}.`});
    return body;
  }
  async function programModels(address,options){
    const body=await asked(address+"/models",options),models=[...new Set((Array.isArray(body?.data)?body.data:Array.isArray(body?.models)?body.models:[]).map(row=>String(typeof row==="string"?row:row?.id??row?.name??"").trim()).filter(Boolean))];
    if(!models.length)throw new ShortTextFailure("no-models","It lists no models.");
    return models;
  }
  const notOffered=model=>new ShortTextFailure("no-model",`It does not offer ${model}.`);
  async function byProgram({address,model},prompt,options){
    let body;
    try{body=await asked(address+"/chat/completions",{...options,method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({model,messages:[{role:"user",content:prompt}],stream:false})})}
    catch(error){
      // Many programs refuse a model they lack in words of their own. Their list says it plainly.
      if(error?.code==="refused"){const offered=await programModels(address,{...options,timeoutMs:5000}).catch(()=>null);if(offered&&!offered.includes(model))throw notOffered(model)}
      throw error;
    }
    const content=body?.choices?.[0]?.message?.content;return String(Array.isArray(content)?content.map(part=>part?.text??"").join(""):content??"").trim();
  }
  async function byProvider({provider,model},prompt,{signal=null,timeoutMs}){
    const {name}=MODEL_PROVIDERS[provider];if(!providers.status(provider).hasKey)throw new ShortTextFailure("no-key",`${name} has no API key.`);
    const row=rowOf(provider,model),level=supportedReasoningEfforts("native",provider,model,row??{})[0]??null,time=AbortSignal.timeout(timeoutMs);
    let answer;
    try{answer=await providers.turn(provider,{model,messages:[{role:"user",content:prompt}],tools:[],toolChoice:"none",...(level?{reasoningEffort:level}:{})},{signal:signal?AbortSignal.any([signal,time]):time})}
    catch(error){
      if(signal?.aborted)throw error;
      if(time.aborted)throw new ShortTextFailure("not-answering","It did not answer.",{late:true,reason:`${Math.round(timeoutMs/1000)} seconds went by.`});
      const status=Number(error?.status)||null,reason=said(providers.wordsOf(provider,error));
      if(!status)throw new ShortTextFailure("not-answering","It did not answer.",{reason});
      const listed=await providers.models(provider).catch(()=>null);if(listed?.models?.length&&!listed.models.includes(model))throw notOffered(model);
      throw new ShortTextFailure("refused","It refused the request.",{reason});
    }
    used({provider,model:answer.model||model,usage:answer.usage??{}});
    return String(answer.text||"").trim();
  }
  /** Has the picked model write a text for one message. choice: the setting shortTexts, not null. */
  async function write(choice,prompt,{signal=null,timeoutMs=SHORT_TEXT_TIMEOUT_MS}={}){
    const text=await(choice.address?byProgram:byProvider)(choice,prompt,{signal,timeoutMs});
    if(!text)throw new ShortTextFailure("empty","It answered with nothing.");
    return text;
  }
  return {
    write,
    /** The models a program on this computer lists. */
    models(address,{signal=null}={}){
      const here=localAddress(address);if(!here)throw notHere();
      return programModels(here,{signal,timeoutMs:SHORT_TEXT_TEST_TIMEOUT_MS});
    },
    /** Has a choice write a few words, saved or not: {ok, durationMs, model}, or {ok: false, code, reason}. */
    async test(choice,{signal=null}={}){
      const started=now();
      try{await write(choice,"Answer with the one word: ready",{signal,timeoutMs:SHORT_TEXT_TEST_TIMEOUT_MS});return {ok:true,durationMs:Math.max(0,now()-started),model:choice.model}}
      catch(error){if(!(error instanceof ShortTextFailure))throw error;return {ok:false,code:error.code,reason:error.reason,error:error.words}}
    },
  };
}
