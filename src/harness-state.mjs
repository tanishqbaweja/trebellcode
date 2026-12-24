import { CLAUDE_OWN_ENDPOINT } from "./harness-status-words.mjs";
import { redactSecretText } from "./secret-redactor.mjs";

// A harness's state (docs/ui-spec/17-harnesses.md HARNESS-STATE-01, S3-30): one of a few, with why where one state has several causes and a
// note where a ready harness has something to say. It is worked out from what a check found, never read out of a sentence. A check gives
// that beside its answer, as found:
//   version           why --version gave no version: missing, timeout, spawn (it could not start) or exit (it ran and ended with an error)
//   unfinished        its install never finished
//   account           why Codex's account could not be read: timeout or failed
//   list              why its models could not be listed: timeout, failed, password (a server of the profile's own refused it) or away
//   providers, models how many of each it named, where a check asks for them
//   seconds           the limit a check ran out of
//   said              the first line the program printed, or the reason it gave
//   keyNote           what became of an older key of Antigravity's
// None of it leaves the server but as the state.
const BAD_RELEASES=new Set(["broken","unsupported"]);
// The harnesses that can be ready without having said whether they are signed in.
const SAYS_NO_SIGN_IN=new Set(["claude","cursor","grok","muse"]);

/** What a harness printed or a provider said, as the window may show it: its first line, no key or token in it. */
export function saidLine(text){
  const line=String(text??"").replace(/\x1B\[[0-?]*[ -/]*[@-~]/g,"").split(/\r?\n/).map(part=>part.trim()).find(Boolean);
  return line?redactSecretText(line).slice(0,500):null;
}

/**
 * The state of a harness's profile. status: the last answer of its check with found, or null while there is none. off: the harness or the
 * profile is switched off. work: a slow action on its way, "installing" or "signing-in". keyRefused: what its provider said when it refused
 * the saved key.
 */
export function harnessState(status,{off=false,work=null,keyRefused=null}={}){
  const is=(state,why=null,more={})=>({state,why,note:null,...more});
  if(off)return is("off");
  if(work)return is(work);
  if(!status)return is("checking");
  const found=status.found||{},said=found.said?{said:saidLine(found.said)}:{},timedOut={seconds:found.seconds};
  if(found.unfinished)return is("not-installed","unfinished");
  if(status.installed===false)return is("not-installed",status.companionInstalled?"companion":null);
  if(BAD_RELEASES.has(status.compatibility?.status))return is("wrong-version",status.compatibility.why??null);
  if(status.keyMissing)return is("no-key");
  if(keyRefused)return is("key-refused",null,{said:saidLine(keyRefused)});
  if(status.serverStarting)return is("starting");
  // Nothing was read of a sign-in here, whatever the answer says of one.
  if(found.folder)return is("not-answering","no-folder");
  if(found.version==="spawn")return is("not-answering","cannot-start",said);
  if(found.version==="exit")return is("not-answering","ended",said);
  if(found.list==="password")return is("not-answering",/^2\./.test(String(status.compatibility?.version??""))?"server-password":"server-closed");
  if(found.providers===0)return is("signed-out","no-provider");
  if(status.authenticated===false||(status.kind==="muse"&&found.models===0&&status.authMethod!=="api-key"))return is("signed-out");
  // An account that answered after a version check ran out of time says the harness runs.
  if(found.version==="timeout"&&!status.account)return is("not-answering","timed-out",timedOut);
  if(found.account)return found.account==="timeout"?is("not-answering","timed-out",timedOut):is("not-answering","account-unread",said);
  if(found.list==="timeout")return is("not-answering","timed-out",timedOut);
  if(found.list==="away")return is("not-answering","server-away");
  if(found.list==="failed")return is("not-answering","models-unread",said);
  if(found.models===0)return is("no-models");
  return {state:"ready",why:null,...readyNote(status,found)};
}

function readyNote(status,found){
  if(status.account?.type===CLAUDE_OWN_ENDPOINT.type)return {note:"own-endpoint"};
  if(found.keyNote)return {note:"old-key"};
  if(status.authenticated===null&&status.kind==="codex"&&!status.account?.type)return {note:"own-provider"};
  if(status.authenticated===null&&status.authMethod!=="api-key"&&SAYS_NO_SIGN_IN.has(status.kind))return {note:"sign-in-unchecked"};
  return {note:null};
}

// The rows of Settings a harness has, by their ids there without "harness." and "profile.", so that a window decides none by a harness's
// name (SETTINGS-ROW-01). Install, update and a key's field show by the status.
const EVERY=["use","signIn"],OF_A_PROFILE=["profiles","name","colour","program","variables"];
const ROWS=Object.freeze({
  native:[],
  codex:[...EVERY,"runsOn","own","folder","signInFolder","options",...OF_A_PROFILE],
  claude:[...EVERY,"runsOn","chrome","folder","compactAt","options",...OF_A_PROFILE],
  cursor:[...EVERY,...OF_A_PROFILE],
  grok:[...EVERY,"runsOn",...OF_A_PROFILE],
  muse:[...EVERY,"runsOn",...OF_A_PROFILE],
  opencode:[...EVERY,"runsOn","server",...OF_A_PROFILE],
  antigravity:[...EVERY,"runsOn","wayIn",...OF_A_PROFILE],
});
export const harnessRows=kind=>ROWS[kind]??[];
