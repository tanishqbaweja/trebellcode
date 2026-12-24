// What a Claude Code command prints, while it runs and once it is done (src/claude-command-output.mjs). The shapes are what the real Claude
// Code 2.1.276 wrote and answered for such commands, with a scripted model behind it.
import test from "node:test";
import assert from "node:assert/strict";
import { appendFile, mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { claudeCommandResult, followClaudeCommand } from "../src/claude-command-output.mjs";

const until=async(ready,what)=>{for(let left=200;left>0;left--){if(ready())return;await new Promise(done=>setTimeout(done,20))}assert.fail(what)};

test("CONV-LIVE-03: a Claude Code command's output is read as it grows, whole characters at a time, until the command is done",async t=>{
  const root=await mkdtemp(join(tmpdir(),"trebell-claude-output-"));t.after(()=>rm(root,{recursive:true,force:true,maxRetries:8,retryDelay:100}));
  const session="dcf9e001-f642-415e-9753-e257048c69a2",folder=join(root,"claude","H--work-parser",session,"tasks"),file=join(folder,"bepk1dayn.output"),seen=[];
  const stop=followClaudeCommand({env:{CLAUDE_CODE_TMPDIR:root},sessionId:session,taskId:"bepk1dayn",onOutput:output=>seen.push(output),pollMs:10});t.after(stop);
  // The file is not there yet as the command starts.
  await new Promise(done=>setTimeout(done,40));assert.deepEqual(seen,[]);
  await mkdir(folder,{recursive:true});await writeFile(file,"line 1\n");await until(()=>seen.at(-1)==="line 1\n","the first line");
  const mark=Buffer.from("✓ line 2\n");await appendFile(file,mark.subarray(0,2));await new Promise(done=>setTimeout(done,40));assert.ok(seen.every(output=>!output.includes("�")),"no half character");
  await appendFile(file,mark.subarray(2));await until(()=>seen.at(-1)==="line 1\n✓ line 2\n","the second line");
  stop();const told=seen.length;await appendFile(file,"line 3\n");await new Promise(done=>setTimeout(done,60));assert.equal(seen.length,told,"nothing once it is done");
});

test("CONV-LIVE-03: at most the live limit of an output is read, and an id that is no id looks nowhere",async t=>{
  const root=await mkdtemp(join(tmpdir(),"trebell-claude-output-"));t.after(()=>rm(root,{recursive:true,force:true,maxRetries:8,retryDelay:100}));
  const folder=join(root,"claude","p","s1","tasks"),seen=[];await mkdir(folder,{recursive:true});await writeFile(join(folder,"t1.output"),"x".repeat(5_000));await writeFile(join(root,"secret.output"),"no");
  const stops=[followClaudeCommand({env:{CLAUDE_CODE_TMPDIR:root},sessionId:"s1",taskId:"t1",onOutput:output=>seen.push(output.length),pollMs:10,limit:1_000}),followClaudeCommand({env:{CLAUDE_CODE_TMPDIR:root},sessionId:"s1",taskId:"../../../../secret",onOutput:output=>seen.push(output),pollMs:10})];
  await until(()=>seen.length>0,"the output");await new Promise(done=>setTimeout(done,60));for(const stop of stops)stop();
  assert.deepEqual(seen,[1_000]);
});

test("CONV-STEP-02: a finished command says its exit code, that its output was shortened and where all of it is, and no word meant for the model",()=>{
  assert.deepEqual(claudeCommandResult("Exit code 3\nline 1\noops","Error: Exit code 3\nline 1\noops"),{output:"line 1\noops",exitCode:3});
  assert.deepEqual(claudeCommandResult("Exit code 7","Error: Exit code 7"),{output:"",exitCode:7});
  assert.deepEqual(claudeCommandResult("(Bash completed with no output)",{stdout:"",stderr:"",interrupted:false}),{output:""});
  assert.deepEqual(claudeCommandResult("(Bash completed with no output)",{stdout:"",stderr:"",returnCodeInterpretation:"No matches found"}),{output:"No matches found"});
  const log="H:\\home\\projects\\p\\s1\\tool-results\\btv.txt",long=`<persisted-output>\nOutput too large (227.4KB). Full output saved to: ${log}\n\nPreview (first 2KB):\nrow 0\nrow 1\n...\n</persisted-output>`;
  assert.deepEqual(claudeCommandResult(long,{stdout:"row 0\nrow 1\nrow 2",stderr:"",persistedOutputPath:log,persistedOutputSize:232_890}),{output:"row 0\nrow 1\nrow 2",outputCut:true,logPath:log});
  assert.deepEqual(claudeCommandResult(long,null),{output:"row 0\nrow 1",outputCut:true,logPath:log},"a subagent's call returns only its text");
  // What was seen while it ran can be all of what Claude Code then shortened.
  const all=Array.from({length:400},(_,row)=>`row ${row}`).join("\n");
  assert.deepEqual(claudeCommandResult("Exit code 2\nrow 0\nrow 1",null,all),{output:all,exitCode:2});assert.deepEqual(claudeCommandResult(long,null,all),{output:all,logPath:log});
  const middle="row 0\n\n... [20012 characters truncated] ...\n\nrow 9";assert.deepEqual(claudeCommandResult("Exit code 2\n"+middle),{output:middle,exitCode:2,outputCut:true},"a failure's words name no file");
  assert.deepEqual(claudeCommandResult("12 passing"),{output:"12 passing"});
});
