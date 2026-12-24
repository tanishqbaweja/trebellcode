import { attachedPathOf } from "./attachment-line.mjs";
import { normalizeRuntimeReasoningEffort } from "./model-reasoning-effort.mjs";

// What Codex's app-server says of a thread, a message and a failure, read the same way by the server and by both UIs. The classic's first
// bundle holds this module, so it imports only what that bundle has.

// The settings Codex reports for a thread: thread/resume ({model, reasoningEffort, serviceTier}) and
// thread/settings/updated ({threadSettings:{model, effort, serviceTier}}).
export function codexThreadSettings(threadId,source={}){
  const id=String(threadId||"").trim(),settings=source?.threadSettings&&typeof source.threadSettings==="object"?source.threadSettings:source;
  const model=String(settings?.model||"").trim();
  if(!id||!model)return null;
  const effort=Object.prototype.hasOwnProperty.call(settings,"effort")?settings.effort:settings.reasoningEffort;
  return {threadId:id,model,effort:normalizeRuntimeReasoningEffort("codex",effort),serviceTier:String(settings?.serviceTier||"").trim()||null};
}

// A Codex message's text as the person typed it and the paths of the files it went with, so a queued follow-up is edited as the
// draft it was and a thread opened again shows its messages' files. The lines that name attachments at the end of the text come
// off: the ones codexTurnInput writes, and the earlier wording older threads hold, where a blank line parted every line
// (attachedPathOf reads both). One blank line, the one before the first attachment, goes with them. A text without such lines
// comes back as it is.
export function splitCodexAttachmentText(text){
  const whole=String(text??""),lines=whole.split("\n"),paths=[];
  let kept=lines.length;
  for(let index=lines.length-1;index>=0;index--){
    if(lines[index]==="")continue;
    const path=attachedPathOf(lines[index]);
    if(path===null)break;
    paths.unshift(path);kept=index;
  }
  if(!paths.length)return {text:whole,paths};
  const typed=lines.slice(0,kept);
  if(typed.at(-1)==="")typed.pop();
  return {text:typed.join("\n"),paths};
}

// The variant a Codex error names (TurnError.codexErrorInfo), or null: Codex writes a variant without data as its camel-case
// name ("usageLimitExceeded") and one with data as an object whose one key is that name ({httpConnectionFailed:{...}}).
export function codexErrorVariant(info){
  switch(typeof info){
    case "string":return info===""?null:info;
    case "object":{
      if(info===null)return null;
      const [variant=null]=Object.keys(info);
      return variant;
    }
    default:return null;
  }
}

// How far Codex has got trying a request again, as its error's message counts it: "Reconnecting... 2/5" is try 2 of
// five ("Reconnecting... waiting for network" counts none). The count is the first slash with a whole number on each side, blanks
// allowed between: {attempt, maxAttempts}, or null without one or when it holds a 0.
export function codexRetryCount(message){
  const text=String(message??"");
  for(const {index:slash} of text.matchAll(/\//g)){
    const attempt=wholeNumberBeside(text,slash,-1);
    if(attempt===null)continue;
    const maxAttempts=wholeNumberBeside(text,slash,1);
    if(maxAttempts===null)continue;
    return attempt>0&&maxAttempts>0?{attempt,maxAttempts}:null;
  }
  return null;
}
// The whole number written next to the character at `slash`, before it (side -1) or after it (side 1), blanks between them
// skipped: a run of digits with no letter, digit or "_" right beyond it ("v2" and "5x" are words). null without one.
const BLANK=/\s/,WORD_CHARACTER=/\w/;
function wholeNumberBeside(text,slash,side){
  const inText=at=>at>=0&&at<text.length;
  let at=slash+side;
  while(inText(at)&&BLANK.test(text[at]))at+=side;
  const near=at;
  while(inText(at)&&text[at]>="0"&&text[at]<="9")at+=side;
  if(at===near||(inText(at)&&WORD_CHARACTER.test(text[at])))return null;
  return Number(side<0?text.slice(at+1,near+1):text.slice(near,at));
}

function errorText(error){
  return String(error?.additionalDetails??"").trim()||String(error?.message??"").trim();
}

// A Codex `error` notification ({error:{message, codexErrorInfo, additionalDetails}, willRetry, threadId, turnId}), read so:
// the text is additionalDetails or message, usage and rate limits are usage-limit failures, http* and
// responseStream* are transport failures, and willRetry means Codex is still working on the turn. Retries that ran out
// (responseTooManyFailedAttempts) say why only by the last attempt's HTTP status: a 429 is a usage limit, any other status a
// provider error.
export function codexErrorNotice(params={}){
  const error=params?.error&&typeof params.error==="object"?params.error:null;
  const message=errorText(error)||String(params?.message??"").trim()||"Agent error";
  const code=codexErrorVariant(error?.codexErrorInfo);
  const kind=code==="usageLimitExceeded"||code==="rateLimitExceeded"||error?.codexErrorInfo?.responseTooManyFailedAttempts?.httpStatusCode===429?"usage_limit"
    :code==="unauthorized"?"auth"
    :code?.startsWith("http")||code?.startsWith("responseStream")?"transport"
    :"provider";
  const hint=kind==="usage_limit"?"See Usage for your Codex limits.":kind==="auth"?"Sign in to Codex again from Agents & models, or run codex login.":"";
  const willRetry=params?.willRetry===true;
  const retry=willRetry?codexRetryCount(error?.message||message):null;
  // waiting: Trebell Native still waiting for its provider to answer, which is no retry (agent-relay providerWaits).
  const title=willRetry
    ?params?.waiting===true?message:`Retrying${retry?` (${retry.attempt}/${retry.maxAttempts})`:""}: ${message}`
    :(hint?`${message} · ${hint}`:message);
  return {message,code,kind,hint,willRetry,retry,title};
}

// The failure of a Codex turn that ended with status "failed" (Turn.error is only set then), or null.
export function codexTurnFailure(turn){
  if(turn?.status!=="failed")return null;
  const error=turn.error&&typeof turn.error==="object"?turn.error:null;
  return codexErrorNotice({error:error||{message:"The turn failed."}});
}
