// Which releases of a harness Trebell Code knows to work, and what it makes of the rest. Settings flags a release that is known
// not to work or that is newer than any Trebell Code can run, and an install or update goes only to a release that works.
// A harness with no entry here is not judged by its release. And which models a harness has only from a release on (HARNESS_MODELS).
// Both tables come with Trebell Code: nothing is asked over the network for them.
import { museVersionCore, museVersionIn } from "./muse-maintenance.mjs";

// One entry: the harness's name as Settings shows it; `from`, the first release that works, as [major, minor, patch]; `upTo`,
// where there is one, the first release past what Trebell Code can run; what a release before `from` (`older`) or at or
// past `upTo` (`newer`) counts as; and `faults`, single releases known to fail, each with the one to install in its place. A
// release in between counts as "supported", and a version line with no release in it as "unknown".
export function entry(name,from,{upTo=null,older,newer=null,faults={}}){
  return Object.freeze({name,from:Object.freeze(from),upTo:upTo&&Object.freeze(upTo),older,newer,faults:Object.freeze({...faults})});
}
export const HARNESS_RELEASES=Object.freeze({
  // OpenCode's notes for 1.14.19 fix compiled binaries that failed to start (a circular session schema dependency) and its managed
  // install on Windows, and Trebell Code's own tests start at that release. Trebell Code has a client for OpenCode's 1.x server
  // and one for its 2.x server (opencode-agent-session.mjs, opencode2-agent-session.mjs), and none for a 3.x.
  opencode:entry("OpenCode",[1,14,19],{upTo:[3,0,0],older:"broken",newer:"unsupported"}),
  // Muse Code 1.4.8 is the first release whose session protocol has everything Trebell Code's Muse client sends and reads, by
  // Meta's changelog: permissionProfile on session/start (1.4.6) and on session/resume (1.4.8), and the model's narration as
  // agentMessage items (1.4.8). Trebell Code's recordings were made with 1.4.14 and its tests run 1.4.13. An older Muse Code is
  // not refused, only not known to work. Muse Code's builds are X.Y.Z-R<revision>; the revision plays no part.
  muse:entry("Muse Code",[1,4,8],{older:"unknown"}),
  // Codex 0.117.0 is the first release whose app-server takes --ws-auth, without which it lets any program of this computer in and
  // Trebell Code does not start it: its own README names the option from that release on (codex-rs/app-server/README.md at
  // rust-v0.116.0 and rust-v0.117.0, read on 2026-12-25). An older one stops at once with "unexpected argument".
  codex:entry("Codex",[0,117,0],{older:"broken"}),
  // Claude Code 2.1.276 is the release that Trebell Code's own part for it, Anthropic's Agent SDK 0.3.276, was made with (its
  // package.json, claudeCodeVersion). An older Claude Code lacks some of what that asks for and is not refused, only not known to work.
  claude:entry("Claude Code",[2,1,276],{older:"unknown"}),
});
// The models a harness has only from a release on, as its maker writes it: code.claude.com/docs/en/model-config ("Use Claude Code
// v2.1.354 or later with Opus 5.6 and Sonnet 5.6", "Fable 5.2 requires Claude Code v2.1.321 or later") and learn.chatgpt.com/docs/models
// ("GPT-6.1 Terra requires Codex CLI 0.159.0 or later"), read on 2026-12-25. Each stands with the name its harness gives it.
export const HARNESS_MODELS=Object.freeze({
  codex:Object.freeze([{id:"gpt-6.1-terra",name:"GPT-6.1 Terra",from:"0.159.0"}]),
  claude:Object.freeze([{id:"claude-opus-5-6",name:"Opus 5.6",from:"2.1.354"},{id:"claude-sonnet-5-6",name:"Sonnet 5.6",from:"2.1.354"},{id:"claude-fable-5-2",name:"Fable 5.2",from:"2.1.321"}]),
});
const entryFor=(kind,releases=HARNESS_RELEASES)=>{const id=String(kind??"").trim().toLowerCase();return Object.hasOwn(releases,id)?[id,releases[id]]:[id,null]};

const TERMINAL_CODES=/\x1B\[[0-?]*[ -/]*[@-~]/g;
// The release a version line names, as [major, minor, patch]: the first X.Y.Z with no digit or dot just before it and no digit,
// dot or dash just after it, a v before it allowed ("opencode v2.0.24"). For Muse Code, the X.Y.Z of the build its line names. A program
// somebody built from its source calls itself 0.0.0, as Codex does, which says nothing of its release.
function releaseNamed(kind,said){
  let text=String(said??"").replace(TERMINAL_CODES,"");
  if(kind==="muse")text=museVersionCore(museVersionIn(text)||"")||"";
  const found=/(?<![\d.])v?(\d+)\.(\d+)\.(\d+)(?![\d.-])/i.exec(text);
  const release=found?found.slice(1,4).map(Number):null;return release?.some(part=>part>0)?release:null;
}
// Negative when release a comes before release b, 0 for the same release, positive after.
const releaseOrder=(a,b)=>a[0]-b[0]||a[1]-b[1]||a[2]-b[2];
const releaseText=release=>release.join(".");
// The releases an entry runs, in words: "1.14.19 or a later 1.x or 2.x release" when it ends at a major line, "1.4.8 or later"
// when it has no end.
function releasesThatWork({from,upTo}){
  if(!upTo)return `${releaseText(from)} or later`;
  if(upTo[1]||upTo[2])return `${releaseText(from)} or a later release before ${releaseText(upTo)}`;
  const lines=[];for(let major=from[0];major<upTo[0];major++)lines.push(`${major}.x`);
  const named=lines.length>1?`${lines.slice(0,-1).join(", ")} or ${lines.at(-1)}`:lines[0];
  return `${releaseText(from)} or a later ${named} release`;
}
function verdictSentence({name},status,version,works,install){
  if(install)return `${name} ${version} has a known fault that keeps it from working with Trebell Code. Install ${name} ${install}.`;
  if(status==="broken")return `${name} ${version} has a known fault that keeps it from working with Trebell Code. Install ${name} ${works}.`;
  if(status==="unsupported")return `${name} ${version} is newer than any release Trebell Code can run. Install ${name} ${works}.`;
  return null;
}
// What Trebell Code makes of the release a harness's version line names: null for a harness it does not judge by release, else
// {status: "supported" | "broken" | "unsupported" | "unknown", message: a sentence for a broken or unsupported release (else
// null), version: the X.Y.Z read (or null), tested: the releases that work, in words}. A broken or unsupported one says why too
// (HARNESS-VERSION-01): "too-old", "too-new" or "fault", with install, the release to put in the place of one with a fault.
export function harnessReleaseSupport(kind,said,releases=HARNESS_RELEASES){
  const [id,table]=entryFor(kind,releases);
  if(!table)return null;
  const release=releaseNamed(id,said),works=releasesThatWork(table),version=release?releaseText(release):null;
  const install=version&&Object.hasOwn(table.faults,version)?table.faults[version]:null,old=release&&releaseOrder(release,table.from)<0;
  let status="unknown";
  if(release)status=install?"broken":old?table.older:table.upTo&&releaseOrder(release,table.upTo)>=0?table.newer:"supported";
  const bad=failsHere(status);
  return {status,message:verdictSentence(table,status,version,works,install),version,tested:works,...(bad?{why:install?"fault":old?"too-old":"too-new",install}:{})};
}
/** Whether a judgement (harnessReleaseSupport's status) says that the release does not work here. */
export const failsHere=status=>status==="broken"||status==="unsupported";
/** The models that this harness's maker offers and this version of it does not know yet. listed: the harness's own list, by the names it has for each. */
export function modelsToCome(kind,said,listed=[],models=HARNESS_MODELS){
  // A name can say a size after the model's own, as "[1m]", and the day of its release.
  const plain=name=>String(name??"").toLowerCase().replace(/\[[^\]]*\]$/,"").replace(/-\d{8}$/,"");
  const id=String(kind??"").trim().toLowerCase(),release=releaseNamed(id,said),names=new Set(listed.map(plain));
  if(!release||!Object.hasOwn(models,id))return [];
  return models[id].filter(model=>releaseOrder(release,model.from.split(".").map(Number))<0&&!names.has(model.id)).map(model=>({...model}));
}
/** The line a harness's version is in, as the major that an install stays in, or null for one that has no lines. A release past what works counts to the last line that does. */
export function releaseLine(kind,said,releases=HARNESS_RELEASES){
  const [id,table]=entryFor(kind,releases),release=table&&releaseNamed(id,said);
  return release&&table.upTo?Math.min(Math.max(release[0],table.from[0]),table.upTo[1]||table.upTo[2]?table.upTo[0]:table.upTo[0]-1):null;
}
// The releases of one major line that Trebell Code can run, as an npm range for npm to pick the newest of: OpenCode's 2.x gives
// ">=2.0.0 <3.0.0", its 1.x ">=1.14.19 <2.0.0". Null for a harness with no entry, or a line with no release that works.
export function supportedLineRange(kind,major){
  const [,table]=entryFor(kind);
  if(!table||!Number.isInteger(major)||major<0)return null;
  const lineStart=[major,0,0],nextLine=[major+1,0,0];
  const low=releaseOrder(lineStart,table.from)<0?table.from:lineStart,high=table.upTo&&releaseOrder(table.upTo,nextLine)<0?table.upTo:nextLine;
  return releaseOrder(low,high)<0?`>=${releaseText(low)} <${releaseText(high)}`:null;
}
