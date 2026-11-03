import test from "node:test";
import assert from "node:assert/strict";
import { settleModelFanout } from "../ui/src/background-send-outcome.js";

// A multi-model run's rows open to words, as a failed background launch's row does, not to the event's data: the models started
// with their threads, and for each model that did not start what failed, the thread and folder to check and where its draft went.
test("a multi-model run's rows open to the models started and, for each model that did not start, what failed and where its draft went",async()=>{
  const added=[],stashed=[],restored=[];
  const cutOff=Object.assign(new Error("App-server disconnected"),{trebellUncertain:{threadId:"thread-b",cwd:"H:\\repo-trebell-model-b",model:"model-b",phase:"turn",verificationError:null}});
  const unlisted=Object.assign(new Error("App-server disconnected"),{trebellUncertain:{threadId:null,cwd:"H:\\repo-trebell-model-c",model:"model-c",phase:"thread",verificationError:"Agent harness is not connected"}});
  const results=[
    {ok:true,modelId:"model-a",result:{thread:{id:"thread-a"}}},
    {ok:false,modelId:"model-b",error:cutOff},
    {ok:false,modelId:"model-c",error:unlisted},
    {ok:false,modelId:"model-d",error:new Error("Deliberate worktree failure")},
  ];
  await settleModelFanout({
    results,fanout:results.map(item=>item.modelId),draft:{text:"Run the checks"},
    saveFailureStash:async draft=>{stashed.push(draft.text);return draft.text.includes("model-d")?{ok:false,error:"Stash is full"}:{ok:true}},
    restoreFailedDraft:draft=>restored.push(draft.text),desktopNotify:()=>{},addEvents:rows=>added.push(...rows),
  });
  const [started,failed]=added;
  assert.equal(started.title,"Started model-a in its own worktree");
  assert.equal(started.output,"model-a runs in its own thread.\nThe model picker stays on these 4 models, so a message you send from New task goes to each of them again.");
  assert.equal(failed.title,"3 model runs need attention; 2 may already have started · 2/3 failed drafts stashed; 1 restored to the composer because saving failed");
  assert.equal(failed.output,[
    "Could not tell whether the task's turn started: App-server disconnected","Possible thread: thread-b","Folder: H:\\repo-trebell-model-b","Model: model-b",
    "The draft was saved to Trebell stash, marked [CHECK EXISTING THREAD BEFORE RETRY · model-b].",
    "",
    "Could not tell whether the task's thread was created: App-server disconnected","Could not look for the task's thread: Agent harness is not connected","Folder: H:\\repo-trebell-model-c","Model: model-c",
    "The draft was saved to Trebell stash, marked [CHECK EXISTING THREAD BEFORE RETRY · model-c].",
    "",
    "Could not start the background task: Deliberate worktree failure","Model: model-d",
    "The draft could not be saved to Trebell stash, so it was restored to the composer: Stash is full",
  ].join("\n"));
  assert.deepEqual(stashed,["[CHECK EXISTING THREAD BEFORE RETRY · model-b] Run the checks","[CHECK EXISTING THREAD BEFORE RETRY · model-c] Run the checks","[model-d] Run the checks"]);
  assert.deepEqual(restored,["Run the checks"]);
});

// CL-A1-F-8 and NAN-A1-8: after a two-model send, New task showed only "Started 2/2 models in isolated worktrees", with no model
// names, no way to open the two threads, and the picker still on 2 models with nothing saying so.
test("a multi-model send's row names the models it started by their picker names, opens each one's thread, and says the picker stays on them",async()=>{
  const added=[],threads=[{id:"thread-haiku",name:"Count the keys",cwd:"H:\\repo-trebell-claude-haiku-5-5-x"},{id:"thread-sonnet",name:"Count the keys",cwd:"H:\\repo-trebell-claude-sonnet-5-5-y"}];
  const results=[{ok:true,modelId:"claude-haiku-5-5",result:{thread:threads[0],turnId:"t1",cwd:threads[0].cwd}},{ok:true,modelId:"claude-sonnet-5-5",result:{thread:threads[1],turnId:"t2",cwd:threads[1].cwd}}];
  const names={"claude-haiku-5-5":"Claude Haiku 5.5","claude-sonnet-5-5":"Claude Sonnet 5.5"};
  await settleModelFanout({results,fanout:["claude-haiku-5-5","claude-sonnet-5-5"],draft:{text:"Count the keys"},modelName:id=>names[id]||id,saveFailureStash:async()=>({ok:true}),restoreFailedDraft:()=>{},desktopNotify:()=>{},addEvents:rows=>added.push(...rows)});
  assert.equal(added.length,1);const [row]=added;
  assert.equal(row.title,"Started Claude Haiku 5.5 and Claude Sonnet 5.5, each in its own worktree");assert.equal(row.status,"done");
  assert.equal(row.output,[
    "Claude Haiku 5.5 runs in its own thread in the worktree H:\\repo-trebell-claude-haiku-5-5-x.",
    "Claude Sonnet 5.5 runs in its own thread in the worktree H:\\repo-trebell-claude-sonnet-5-5-y.",
    "The model picker stays on these 2 models, so a message you send from New task goes to each of them again.",
  ].join("\n"));
  assert.deepEqual(row.raw.openThreads,[{thread:threads[0],label:"Claude Haiku 5.5"},{thread:threads[1],label:"Claude Sonnet 5.5"}]);
  assert.doesNotMatch(row.title+row.output,/thread-haiku|thread-sonnet|\d\/\d/);
});
