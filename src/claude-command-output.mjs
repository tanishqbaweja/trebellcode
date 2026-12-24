import { open, readdir, stat } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { StringDecoder } from "node:string_decoder";
import { LIVE_TOOL_OUTPUT_LIMIT } from "./native-command-output.mjs";

// What a command of Claude Code's prints, while it runs and once it is done (docs/ui-spec/03-conversation.md CONV-LIVE-03, CONV-STEP-02).
//
// Claude Code sends nothing of a command's output while it runs. It writes it to a file in its temporary folder,
// claude/<project>/<session>/tasks/<task>.output, and names the task once the command has run for about three seconds (task_started, seen
// with 2.1.276). Reading that file as it grows shows the output line by line, as the other harnesses' shows.

const POLL_MS=200,READ_BYTES=64*1024,OWN_FOLDER=/^claude(?:-\d+)?$/,ID=/^[\w-]+$/;
const names=folder=>readdir(folder).catch(()=>[]);
const isFile=path=>stat(path).then(info=>info.isFile(),()=>false);
// The temporary folders as Claude Code's own process sees them.
function temporaryFolders(env={}){
  const named=[env?.CLAUDE_CODE_TMPDIR].filter(Boolean);
  return named.length?named:[...new Set([env?.TEMP,env?.TMP,env?.TMPDIR,tmpdir(),...(process.platform==="win32"?[]:["/tmp"])].filter(Boolean))];
}
async function outputFile({env,sessionId,taskId}){
  if(!ID.test(sessionId)||!ID.test(taskId))return null;
  for(const folder of temporaryFolders(env))for(const own of await names(folder)){
    if(!OWN_FOLDER.test(own))continue;
    for(const project of await names(join(folder,own))){const path=join(folder,own,project,sessionId,"tasks",`${taskId}.output`);if(await isFile(path))return path}
  }
  return null;
}

/** Follows the output of a running command: onOutput gets all it has printed so far, each time there is more. Returns what ends it. */
export function followClaudeCommand({env={},sessionId,taskId,onOutput,pollMs=POLL_MS,limit=LIVE_TOOL_OUTPUT_LIMIT}){
  const decoder=new StringDecoder("utf8"),buffer=Buffer.alloc(READ_BYTES);let stopped=false,timer=null,path=null,offset=0,said="";
  const look=async()=>{
    path??=await outputFile({env,sessionId:String(sessionId||""),taskId:String(taskId||"")});if(!path||stopped)return;
    const file=await open(path,"r"),before=said.length;
    try{for(let read;said.length<limit&&(read=(await file.read(buffer,0,READ_BYTES,offset)).bytesRead)>0;offset+=read)said+=decoder.write(buffer.subarray(0,read))}
    finally{await file.close()}
    if(!stopped&&said.length>before)onOutput(said.slice(0,limit));
  };
  // A file that cannot be read now may be a moment later. What a command printed is never worth its turn.
  const next=()=>look().catch(()=>{}).then(()=>{if(!stopped&&said.length<limit){timer=setTimeout(next,pollMs);timer.unref?.()}});
  void next();
  return ()=>{stopped=true;clearTimeout(timer)};
}

// ---- What a finished command answered
const EXIT_CODE=/^(?:Error: )?Exit code (-?\d+)(?:\r?\n|$)/,NO_OUTPUT=/^\(\w+ completed with no output\)$/;
const SAVED=/^<persisted-output>\s*Output too large \([^)]*\)\. Full output saved to: (.+?)\r?\n/,PREVIEW=/\r?\n\r?\nPreview \(first [^)]*\):\r?\n([\s\S]*?)(?:\r?\n\.\.\.)?\r?\n?<\/persisted-output>\s*$/;
// A failure's words, which name no file, are cut in their middle.
const CUT=/\n\.\.\. \[\d+ characters truncated\] \.\.\.\n/;
const text=value=>typeof value==="string"?value:"";
/**
 * A finished command as its row reads it: what it printed (output), its exit code where Claude Code says one, and whether Claude Code
 * shortened the output (outputCut), with the file that holds all of it (logPath) where there is one. answer: the result's text;
 * structured: Claude Code's own result; printed: what was seen of the output while it ran, which can hold more than the answer does.
 */
export function claudeCommandResult(answer,structured=null,printed=""){
  const did=structured&&typeof structured==="object"?structured:{},said=text(answer),code=EXIT_CODE.exec(said),saved=SAVED.exec(said);
  const logPath=text(did.persistedOutputPath)||saved?.[1]?.trim()||"",both=[text(did.stdout),text(did.stderr)].filter(Boolean).join("\n");
  let output=code?said.slice(code[0].length):said;
  if(NO_OUTPUT.test(output.trim()))output=text(did.returnCodeInterpretation);
  else if(saved||logPath)output=both||PREVIEW.exec(said)?.[1]||output;
  const whole=printed.length>output.length;
  return {output:whole?printed:output,...(code?{exitCode:Number(code[1])}:{}),...(!whole&&(logPath||CUT.test(output))?{outputCut:true}:{}),...(logPath?{logPath}:{})};
}
