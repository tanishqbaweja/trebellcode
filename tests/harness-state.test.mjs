// A harness's state, worked out from what its check found (docs/ui-spec/17-harnesses.md HARNESS-STATE-01, S3-30).
import test from "node:test";
import assert from "node:assert/strict";
import { endProcessTree } from "../src/end-process-tree.mjs";
import { harnessRows, harnessState, saidLine } from "../src/harness-state.mjs";
import { CLAUDE_OWN_ENDPOINT } from "../src/harness-status-words.mjs";
import { HARNESS_NOTES, HARNESS_REASONS, HARNESS_STATES } from "../src/ui-protocol/index.mjs";

const ready={kind:"claude",installed:true,available:true,authenticated:true,account:{email:"x"}};
const read=(status,options)=>{const {state,why,note,seconds,said}=harnessState(status&&{...ready,...status},options);return [state,why,note,...(seconds?[seconds]:[]),...(said?[said]:[])]};

test("HARNESS-STATE-01: each thing a check can find is one state with its reason, and the first that holds is told",()=>{
  for(const [name,status,options,expected] of [
    ["off, whatever is known",{installed:false},{off:true},["off",null,null]],
    ["an install on its way",{installed:false},{work:"installing"},["installing",null,null]],
    ["no answer yet",null,{},["checking",null,null]],
    ["not there",{installed:false,available:false,authenticated:false},{},["not-installed",null,null]],
    ["an install that never finished",{found:{version:"spawn",unfinished:true}},{},["not-installed","unfinished",null]],
    ["Antigravity's own app alone",{kind:"antigravity",installed:false,companionInstalled:true},{},["not-installed","companion",null]],
    ["a release with a known fault",{compatibility:{status:"broken",why:"fault",install:"0.176.1"}},{},["wrong-version","fault",null]],
    ["a release known not to work, signed in or not",{authenticated:false,compatibility:{status:"unsupported"}},{},["wrong-version",null,null]],
    ["set to a key that is not saved",{authenticated:false,keyMissing:true},{},["no-key",null,null]],
    ["a key its provider refused",{},{keyRefused:"Incorrect API key provided."},["key-refused",null,null,"Incorrect API key provided."]],
    ["a server that still starts",{kind:"opencode",authenticated:null,serverStarting:true},{},["starting",null,null]],
    ["one that could not start says nothing of a sign-in",{authenticated:false,found:{version:"spawn",said:"spawn EINVAL"}},{},["not-answering","cannot-start",null,"spawn EINVAL"]],
    ["one that ended with an error",{authenticated:null,account:null,found:{version:"exit",said:"\u001b[31mError: Cannot find module 'index.js'\u001b[0m\n    at x"}},{},["not-answering","ended",null,"Error: Cannot find module 'index.js'"]],
    ["one that did not answer in time",{authenticated:null,account:null,found:{version:"timeout",seconds:30}},{},["not-answering","timed-out",null,30]],
    ["a Codex whose version ran out of time and whose account answered",{kind:"codex",account:{type:"chatgpt",label:"ChatGPT Plus"},found:{version:"timeout",seconds:6}},{},["ready",null,null]],
    ["the same with no sign-in",{kind:"codex",authenticated:false,account:{type:null,label:null},found:{version:"timeout",seconds:6}},{},["signed-out",null,null]],
    ["Codex's account unread",{kind:"codex",authenticated:null,account:null,found:{account:"failed",said:"Codex stopped"}},{},["not-answering","account-unread",null,"Codex stopped"]],
    ["Codex's account out of time",{kind:"codex",authenticated:null,account:null,found:{account:"timeout",seconds:50}},{},["not-answering","timed-out",null,50]],
    ["an OpenCode 2 that did not take the password",{kind:"opencode",authenticated:false,compatibility:{status:"supported",version:"2.2.5"},found:{list:"password"}},{},["not-answering","server-password",null]],
    ["an OpenCode 1 that wants one",{kind:"opencode",authenticated:false,compatibility:{status:"supported",version:"1.15.0"},found:{list:"password"}},{},["not-answering","server-closed",null]],
    ["nothing at the server's address",{kind:"opencode",authenticated:null,account:null,found:{list:"away"}},{},["not-answering","server-away",null]],
    ["OpenCode with no provider",{kind:"opencode",authenticated:null,available:false,found:{providers:0,models:0}},{},["signed-out","no-provider",null]],
    ["OpenCode that lists no models",{kind:"opencode",authenticated:null,available:false,found:{providers:2,models:0}},{},["no-models",null,null]],
    ["Muse Code that lists no models on its own sign-in",{kind:"muse",authMethod:"sign-in",authenticated:null,available:false,found:{models:0}},{},["signed-out",null,null]],
    ["the same on a key",{kind:"muse",authMethod:"api-key",authenticated:null,available:false,found:{models:0}},{},["no-models",null,null]],
    ["Muse Code that could not list them",{kind:"muse",authenticated:null,available:false,found:{list:"failed",said:"catalog offline"}},{},["not-answering","models-unread",null,"catalog offline"]],
    ["Muse Code that lists them",{kind:"muse",authMethod:"sign-in",authenticated:null,found:{models:3}},{},["ready",null,"sign-in-unchecked"]],
    ["a Claude Code at an address of the person's own",{authenticated:null,account:{type:CLAUDE_OWN_ENDPOINT.type}},{},["ready",null,"own-endpoint"]],
    ["a Codex whose provider wants no sign-in",{kind:"codex",authenticated:null,account:{type:null,label:null}},{},["ready",null,"own-provider"]],
    ["Antigravity with what became of its older key",{kind:"antigravity",authenticated:null,found:{keyNote:"Your key moved."}},{},["ready",null,"old-key"]],
    ["a profile's folder under a user that is not here",{authenticated:false,found:{folder:true}},{},["not-answering","no-folder",null]],
    ["ready",{},{},["ready",null,null]],
  ])assert.deepEqual(read(status,options),expected,name);
});

test("HARNESS-STATE-01 h: what a program printed is told by its first line, with no token in it",()=>{
  assert.equal(saidLine("\n\u001b[1mError: bad token sk-ant-api03-"+"A".repeat(90)+"\u001b[0m\nmore").includes("AAAA"),false);
  assert.match(saidLine("\n  Error: port in use  \nat x"),/^Error: port in use$/);assert.equal(saidLine(""),null);
});

test("HARNESS-LIST-01: the wire names every state, reason and note there is, and each harness its rows, Trebell Native none",()=>{
  assert.deepEqual([HARNESS_STATES.length,HARNESS_REASONS.length,HARNESS_NOTES.length],[13,16,4]);
  assert.deepEqual(harnessRows("native"),[]);
  assert.deepEqual([...harnessRows("cursor")].sort(),["colour","name","profiles","program","signIn","use","variables"]);
  for(const [kind,own] of [["codex",["runsOn","own","folder","signInFolder","options"]],["claude",["runsOn","chrome","folder","compactAt","options"]],["opencode",["runsOn","server"]],["antigravity",["runsOn","wayIn"]],["muse",["runsOn"]],["grok",["runsOn"]]])
    assert.deepEqual([...harnessRows(kind)].sort(),[...harnessRows("cursor"),...own].sort(),kind);
});

test("HARNESS-TIME-01 b: a check that ran out of time is asked to end with all it started, and what is left of it after 2 seconds is killed",async()=>{
  const child={pid:4321,kill(){throw new Error("the group answers, not the child alone")}};
  const world=ends=>{const sent=[];return {sent,kill(pid,signal){assert.equal(pid,-4321);if(signal===0){if(ends())throw Object.assign(new Error("no such process"),{code:"ESRCH"});return true}sent.push(signal);return true}}};
  const stubborn=world(()=>false),began=Date.now();await endProcessTree(child,{platform:"linux",kill:stubborn.kill});
  assert.deepEqual(stubborn.sent,["SIGTERM","SIGKILL"]);assert.ok(Date.now()-began>=1_900&&Date.now()-began<6_000);
  let looks=0;const willing=world(()=>++looks>2);await endProcessTree(child,{platform:"linux",kill:willing.kill});assert.deepEqual(willing.sent,["SIGTERM"]);
  // A child without a group of its own is ended alone.
  const alone=[];await endProcessTree({pid:4321,kill:signal=>alone.push(signal)},{platform:"darwin",kill(){throw Object.assign(new Error("no such group"),{code:"ESRCH"})}});assert.deepEqual(alone,["SIGTERM"]);
});
