import { MODEL_PROVIDERS, providerErrorMessage } from "./provider-manager.mjs";

// A Trebell Native turn that a model provider refused ends with the provider manager's "<provider> HTTP <status>: <body>", whose
// body is whatever the provider sent: often JSON (a relay's Cloudflare page, Meta's {"error":{...}}). People read it in plain
// words instead: what happened, the provider's own reason (the message its body gives, never the body), and what to do next.
// Any other text is left as it is.
const NAMES=Object.values(MODEL_PROVIDERS).map(provider=>provider.name);

// A failure a provider reports inside a stream it had begun (an error event after its 200) has no HTTP status, only its type:
// Anthropic's overloaded_error (its 529 in a stream) and api_error (its 500), Meta's server_error and server_shutting_down, a rate
// limit. It is said as the same failure with a status is, and so is one its stream marked as a failure of the provider's own
// servers (serverFailure).
const SERVER_ERROR_TYPES=new Set(["api_error","server_error","server_shutting_down","service_unavailable","backend_unavailable"]);

// What a provider's failed answer means for a person, the same on the turn's retry rows (nativeProviderBusyWaitMessage in
// agent-relay.mjs) as in the words the turn ends with. An answer from the provider's own servers is a server error; a timeout or
// a gateway that could not get through to them (502, 503, 504, Cloudflare's 52x) is a provider that cannot be reached.
export function providerFailureKind(status,{code="",serverFailure=false}={}){
  if(!status){
    const type=String(code||"").trim().toLowerCase();
    if(type.startsWith("rate_limit"))return "limited";
    if(type.includes("overloaded"))return "overloaded";
    return serverFailure===true||SERVER_ERROR_TYPES.has(type)?"server":null;
  }
  if(status===401)return "key";
  if(status===402)return "balance";
  if(status===429)return "limited";
  // Anthropic's 529: it answered, overloaded (Native waits it out first, SERVER_RETRY_DELAYS_MS in native-agent-loop.mjs).
  if(status===529)return "overloaded";
  if(status===408||status===502||status===503||status===504||status>=520&&status<=530)return "unreachable";
  return status>=500?"server":"refused";
}
const LEADS=Object.freeze({key:"refused the API key",balance:"refused the request because of the account's balance or plan",limited:"is limiting requests right now",overloaded:"is overloaded right now",unreachable:"cannot be reached right now",server:"answered with a server error",refused:"refused the request"});
const NEXT=Object.freeze({key:"Check the key in Settings, Agents & models.",limited:"Try again in a minute.",overloaded:"Try again in a few minutes.",unreachable:"Try again in a few minutes.",server:"Try again in a few minutes."});
// The retry row's words, while Native waits for the provider (agent-relay.mjs).
const WAITS=Object.freeze({overloaded:"is overloaded",unreachable:"cannot be reached",server:"answered with a server error"});
export function providerWaitWords(status,failure={}){return WAITS[providerFailureKind(status,failure)]||WAITS.server}

// What a Native turn says while its provider has not answered a request for a while (the relay's providerWaits).
export function providerWaitNotice(providerId){
  const id=String(providerId||"");
  return `Still waiting for ${Object.hasOwn(MODEL_PROVIDERS,id)?MODEL_PROVIDERS[id].name:"the model provider"} to answer.`;
}

// stream: the provider's name and the error's type (code) and serverFailure mark, for a failure that came from inside its stream.
export function plainProviderFailure(message,stream=null){
  const text=String(message??""),name=NAMES.find(item=>text.startsWith(item+" HTTP "));
  const match=name?/^ HTTP (\d{3}): ?([\s\S]*)$/.exec(text.slice(name.length)):null;
  if(match){const status=Number(match[1]);return said(name,status,providerErrorMessage(match[2],{maxChars:600}),providerFailureKind(status))}
  const kind=stream?.provider&&!name?providerFailureKind(0,stream):null;
  return kind?said(stream.provider,null,providerErrorMessage(text,{maxChars:600}),kind):text;
}
// A model provider's failure that a harness passes on with only the HTTP status of the provider's reply, and maybe a reason (OpenCode's
// "<none>" error): told as a Native provider's refusal is, of "The model provider", without Native's next step, since the harness
// keeps the provider's keys and limits itself.
export function providerStatusFailure(status,reason=""){
  return said("The model provider",status,String(reason||"").trim(),providerFailureKind(status)||"refused",{next:false});
}
function said(name,status,reason,kind,{next:withNext=true}={}){
  const next=withNext&&NEXT[kind]||"";
  return `${name} ${LEADS[kind]}${status?` (HTTP ${status})`:""}${reason?": "+(/[.!?]$/.test(reason)?reason:reason+"."):"."}${next?" "+next:""}`;
}
