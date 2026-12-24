import { test, expect } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { claudeMessagesToTurns, importClaudeHistory } from "../../src/agent-history-import.mjs";
import { claudeRecord } from "../../tests/fixtures/claude-record.mjs";
import { claudeResult } from "../../tests/fixtures/scripted-claude-sdk.mjs";
import { onHarness } from "./harness-page.js";
import { hook } from "./helpers.js";

// Claude Code's turns as a person sees them in the new UI: its SDK scripted as Claude Code sends it, on the real relay.
const words=text=>({type:"assistant",uuid:randomUUID(),parent_tool_use_id:null,message:{id:"msg-"+randomUUID(),content:[{type:"text",text}]}});
const calls=(id,name,input,text=null)=>({type:"assistant",uuid:randomUUID(),parent_tool_use_id:null,message:{id:"msg-"+id,content:[...(text?[{type:"text",text}]:[]),{type:"tool_use",id,name,input}]}});
const answers=(id,content,extra={})=>({type:"user",parent_tool_use_id:null,message:{role:"user",content:[{type:"tool_result",tool_use_id:id,content,...extra}]}});
const failed=(message,reason,extra={})=>claudeResult(message,{is_error:true,terminal_reason:reason,result:"",usage:{input_tokens:3,output_tokens:0},...extra});
const reply=(emit,message,text)=>{emit(words(text));emit(claudeResult(message,{result:text}))};
const system=fields=>({type:"system",session_id:"s",uuid:randomUUID(),...fields});

test("CONV-ERROR-01, LEDGER-CONV-54: a Claude API error the reply explains shows once, in the reply's words, without the token and key they repeat",async({page})=>{
  const TOKEN="tok-live-5f2c9a81e7d34b06",KEY="sk-ant-api03-Zx81fixturekey0042";
  const WORDS=`There's an issue with the selected model (claude-gone-9). It may not exist or you may not have access to it. {"error":{"request":{"token":"${TOKEN}"}},"api_key":"${KEY}"}`;
  await onHarness(page,"claude",{turn:async({message,emit})=>{
    emit({...words(WORDS),error:"model_not_found"});emit(failed(message,"api_error",{api_error_status:404,result:WORDS}));
  }},async({thread,open,say,rows,ended,reload,bridge})=>{
    await open(thread());await say("Summarize the parser");await ended("failed");
    for(const again of [false,true]){
      if(again)await reload();
      await expect(rows.error).toHaveCount(1);await expect(rows.error).toContainText("There's an issue with the selected model (claude-gone-9).");
      await expect(rows.error).toContainText('"request":{"token":"[redacted]"}');await expect(rows.answer).toHaveCount(0);
      await expect(page.locator('[data-tb="conv.scroller"]').getByText("There's an issue with the selected model")).toHaveCount(1);
      const shown=await page.locator("body").innerText();for(const secret of [TOKEN,KEY.slice(0,14)])expect(shown).not.toContain(secret);
    }
    expect(JSON.stringify(bridge.links.flatMap(link=>link.received))).not.toContain(TOKEN);
  });
});

test("CONV-NOTICE-01, LEDGER-CONV-57: a hook's reason for dropping a message shows once, as a warning that stays in view when the turn folds and after a reload",async({page})=>{
  const REASON="Blocked by the freeze-guard hook: no releases while the audit runs.",INFO="Background bash task b7 is still running";
  await onHarness(page,"claude",{turn:async({message,emit})=>{
    emit(system({subtype:"informational",content:INFO,level:"info"}));
    emit(system({subtype:"informational",content:REASON,level:"warning",prevent_continuation:true}));
    emit(claudeResult(message,{result:REASON,num_turns:0,usage:{input_tokens:0,output_tokens:0}}));
  }},async({thread,open,say,rows,ended,reload})=>{
    await open(thread());await say("Cut the 2.4 release");await ended("finished");
    for(const again of [false,true]){
      if(again)await reload();
      await expect(rows.notice).toHaveText(REASON);await expect(rows.notice).toHaveAttribute("data-tb-tone","warning");
      await expect(rows.answer).toHaveCount(0);await expect(rows.steps).toHaveCount(0);await expect(rows.line).toHaveAttribute("data-tb-steps","0");
      await expect(page.getByText(REASON)).toHaveCount(1);await expect(page.getByText(INFO)).toHaveCount(0);
    }
  });
});

test("CONV-COMPACT-01, LEDGER-CONV-57: a Compact that Claude Code could not do says why and never reads compacted",async({page})=>{
  const TOO_SHORT="Nothing to compact yet: the conversation is too short.";
  await onHarness(page,"claude",{turn:async({message,emit})=>{
    if(message.message.content.map(part=>part.text||"").join("")!=="/compact")return reply(emit,message,"Noted.");
    emit(system({subtype:"status",status:"compacting"}));emit(system({subtype:"status",status:null,compact_result:"failed",compact_error:TOO_SHORT}));
    emit(claudeResult(message,{result:"",local_command:"compact",usage:{input_tokens:0,output_tokens:0}}));
  }},async({thread,open,say,rows,ended,bridge})=>{
    await open(thread());await say("Note this.");await ended("finished");
    await hook(page,"composer.context").click();
    await expect(rows.compaction).toHaveAttribute("data-tb-state","failed");await expect(rows.compaction).toContainText("Could not compact the thread's context");
    await expect(rows.compaction).toContainText(TOO_SHORT);await expect(rows.compaction).toHaveCount(1);
    expect(bridge.links.flatMap(link=>link.received).filter(frame=>frame.method==="thread/compacted")).toEqual([]);
    await expect(rows.line).toHaveCount(1);await say("And this.");await ended("finished");await expect(rows.line).toHaveCount(2);await expect(rows.compaction).toHaveAttribute("data-tb-state","failed");
  });
});

test("CONV-MSG-01, CONV-STEP-03, LEDGER-CONV-58: a message steered into a Claude Code turn leaves the subagent it waits on at work, whose findings come later in a turn of their own",async({page})=>{
  const FOUND="The reviewer found two problems in src/parser.js: a missing bounds check in readToken and an unclosed string at line 88.";
  let first=null,moved=false;
  await onHarness(page,"claude",{settings:{followUpMode:"steer"},
    // Claude Code answers a subagent it moved to the background at once, so the turn no longer waits on it.
    control:{backgroundTasks:(id,call)=>{if(id!=="toolu_review")return false;moved=true;call.emit(answers(id,"The reviewer now runs in the background. You will be told when it finishes."));return true}},
    turn:async({message,index,emit})=>{
      if(index===0){first=message;emit(calls("toolu_review","Agent",{description:"Review the parser",prompt:"Review src/parser.js for bugs",subagent_type:"code-reviewer"},"Starting a reviewer on the parser."));return}
      // The steer cancels the turn's running calls: a subagent still in the foreground would end with them, its work lost.
      if(!moved)emit(answers("toolu_review","The reviewer was cut off.",{is_error:true}));
      emit(claudeResult(first,{subtype:"error_during_execution",is_error:true,terminal_reason:"aborted_tools",errors:[]}));
      reply(emit,message,"Switched the new code to tabs. The reviewer keeps going in the background.");
      setTimeout(()=>{emit(words(FOUND));emit(claudeResult({uuid:undefined},{result:FOUND,origin:{kind:"task-notification"}}))},400);
    }},async({thread,open,say,rows,ended,unfold,reload})=>{
    await open(thread());await say("Review the parser and fix what it finds");
    const agent=page.locator('[data-tb="turn.item"][data-tb-item-id="toolu_review"]');
    await expect(rows.text.first()).toHaveText("Starting a reviewer on the parser.");await expect(agent).toHaveAttribute("data-tb-state","running");
    await rows.input.fill("Use tabs, not spaces, in the new code");await expect(rows.send).toHaveAttribute("data-tb-mode","steer");await rows.input.press("Enter");
    await expect(rows.answer.first()).toHaveText("Switched the new code to tabs. The reviewer keeps going in the background.");
    await expect(rows.answer.last()).toHaveText(FOUND);await expect(rows.line).toHaveCount(2);await ended("finished");
    for(const again of [false,true]){
      if(again)await reload();
      await expect(rows.messages).toHaveText([/Review the parser and fix what it finds/,/Use tabs, not spaces, in the new code/]);
      await expect(rows.answer).toHaveCount(2);await expect(rows.line.first()).toHaveAttribute("data-tb-failed","0");
      await unfold(0);await expect(agent).toHaveAttribute("data-tb-state","done");
    }
  });
});

// Claude can switch itself to Plan mode. Claude Code then refuses to leave it while work it runs in the background holds the process.
const STUCK_IN_PLAN="Claude Code could not leave the Plan mode Claude switched to, and restarting it would end the background agents or commands it is still running. Wait for them to finish, then send the message again. To end them now, choose Edit from here on this message and send it again.";
const watching=()=>system({subtype:"background_tasks_changed",tasks:[{task_id:"bg-watch",description:"npm run watch",task_type:"local_bash"}]});
test("CONV-ERROR-01, CONV-STEP-03, LEDGER-CONV-59: a message to a Claude Code stuck in the Plan mode Claude chose, with a watcher running, is refused saying how to go on, and the watcher runs on",async({page})=>{
  const watcher={ended:false};
  await onHarness(page,"claude",{control:{setPermissionMode:mode=>{throw new Error(`Cannot set permission mode to ${mode} now`)}},turn:async({message,emit,signal})=>{
    signal.addEventListener("abort",()=>{watcher.ended=true},{once:true});
    emit(watching());emit(system({subtype:"status",status:null,permissionMode:"plan"}));reply(emit,message,"Started the watcher and switched to planning the fix.");
  }},async({thread,open,say,rows,ended,unfold,stand})=>{
    await open(thread("Watcher fix",{permission:"edits"}));await say("Start the watcher, then plan the fix");await ended("finished");
    await say("Now fix it");await ended("failed");
    await expect(rows.error).toHaveText(STUCK_IN_PLAN);await expect(page.getByText("would restart Claude Code and end the background agents")).toHaveCount(0);
    await unfold(0);await expect(rows.step("npm run watch")).toHaveAttribute("data-tb-state","running");
    expect([watcher.ended,stand.calls.length,(await stand.sent()).length]).toEqual([false,1,1]);
  });
});

test("CONV-STEP-03, WIRE-SHAPE-02, LEDGER-CONV-60, LEDGER-CONV-159: a watcher Claude Code runs in the background reads running on the turn that started it, through the next message and a reload, until Claude Code says it ended, then done there",async({page})=>{
  let claudeCode=null;
  await onHarness(page,"claude",{turn:async({message,index,emit})=>{
    if(index===0){claudeCode=emit;emit(watching())}
    reply(emit,message,["Started the watcher.","Ran the tests."][index]||"Done.");
  }},async({thread,open,say,rows,ended,unfold,reload,turns})=>{
    const id=thread();await open(id);await say("Start the watcher");await ended("finished");
    const watcher=rows.step("npm run watch"),started=turns(id)[0].id;
    const runs=async()=>{await unfold(0);await expect(watcher).toHaveAttribute("data-tb-state","running");await expect(watcher).toHaveAttribute("data-tb-turn-id",started);await expect(watcher).toHaveCount(1)};
    await runs();await say("And now the tests");await ended("finished");await expect(rows.answer.last()).toHaveText("Ran the tests.");await runs();
    await reload();await expect(rows.answer.last()).toHaveText("Ran the tests.");await runs();
    claudeCode(system({subtype:"background_tasks_changed",tasks:[]}));
    await expect(watcher).toHaveAttribute("data-tb-state","done");
    await reload();await unfold(0);await expect(watcher).toHaveAttribute("data-tb-state","done");await expect(watcher).toHaveCount(1);
  });
});

test("CONV-STEP-03, LEDGER-CONV-60: a watcher that ended while the window was away reads done once it is back, and one its Claude Code left behind no longer reads running after Trebell starts again",async({page})=>{
  let claudeCode=null;
  await onHarness(page,"claude",{turn:async({message,emit})=>{claudeCode=emit;emit(watching());reply(emit,message,"Started the watcher.")}},async({thread,store,open,say,rows,ended,unfold,bridge,turns})=>{
    const id=thread();await open(id);await say("Start the watcher");await ended("finished");
    await unfold(0);const watcher=rows.step("npm run watch");await expect(watcher).toHaveAttribute("data-tb-state","running");
    await bridge.down();claudeCode(system({subtype:"background_tasks_changed",tasks:[]}));
    await expect.poll(()=>turns(id)[0].items.find(item=>item.id==="bg-watch")?.status).toBe("completed");bridge.up();
    await expect(watcher).toHaveAttribute("data-tb-state","done",{timeout:15_000});
    // A thread Trebell kept with a watcher running, in a Trebell that has started again: nothing follows it any more.
    const left=thread("Left behind"),turn=store.addTurn(left,{inputText:"Watch the build",items:[{type:"dynamicToolCall",id:"bg-old",namespace:"agent",tool:"npm run watch",arguments:{},status:"inProgress",runsPastTurn:true},{type:"agentMessage",id:"a",text:"Watching."}]});
    store.finishTurn(left,turn.id,{status:"completed"});
    await open(left);await unfold(0);await expect(rows.step("npm run watch")).toHaveAttribute("data-tb-state","done");
  });
});

test("CONV-ERROR-01, CONV-NOTICE-01, CONV-LIMIT-01, LEDGER-CONV-61: a Claude turn that fills its context says to compact, one a usage limit blocks says when it resets, and one that got past the limit says what it failed on",async({page})=>{
  test.setTimeout(90_000);
  const resetsAt=Math.floor(Date.now()/1000)+90*60,LEAKED="tok-live-5f2c9a81e7d34b06";
  const CONTEXT_FULL="Claude Code ended the turn: this thread has grown past the model's context window. Compact it with /compact, or continue in a new thread.";
  await onHarness(page,"claude",{turn:async({message,index,emit})=>{
    if(index===0){emit({...words("Prompt is too long"),error:"invalid_request"});emit(failed(message,"blocking_limit",{result:"Prompt is too long",num_turns:189}));return}
    if(index===3){emit(failed(message,"api_error",{api_error_status:400,result:`API Error: 400 {"type":"error","error":{"type":"invalid_request_error","message":"Request rejected","request":{"token":"${LEAKED}"}}}`}));return}
    // Only the reply the limit blocked repeats the window Claude Code refused.
    emit({...words("API Error: Rate limited"),error:"rate_limit",api_error_params:{rate_limit_info:{status:"rejected",rateLimitType:"five_hour",resetsAt}}});
    if(index===2){emit(words("Picking the summary up on the fallback model."));emit(failed(message,"api_error",{result:"API Error"}));return}
    emit(failed(message,"api_error",{api_error_status:429,result:"API Error: Rate limited"}));
  }},async({thread,open,say,rows,ended,reload,turns})=>{
    const id=thread();await open(id);
    const end=at=>page.locator(`:is([data-tb="turn.error"],[data-tb="turn.limit"])[data-tb-turn-id="${turns(id)[at].id}"]`),said=rows.notice.filter({hasText:"five-hour allowance"});
    await say("Summarize every file in the repository");await ended("failed");
    await expect(end(0)).toHaveText(CONTEXT_FULL);await expect(page.getByText("Prompt is too long")).toHaveCount(0);await expect(rows.notice).toHaveCount(0);
    await say("Try again");await expect(rows.line).toHaveCount(2);await ended("failed");
    const resets=/^Claude Code has used up its five-hour allowance\. The turn waits until it resets, in 1 h (?:29|30) min\.$/;
    await expect(said).toHaveText(resets);await expect(said).toHaveAttribute("data-tb-tone","warning");
    await expect(end(1)).toContainText("The Claude API is limiting how fast requests come in (HTTP 429). Wait a little, then send the message again.");
    await say("Summarize the parser module");await ended("failed");
    await expect(end(2)).toContainText("Claude Code ended the turn after its requests to the Claude API failed again and again.");await expect(end(2)).not.toContainText("five-hour allowance");
    await say("List the open issues");await ended("failed");
    await expect(end(3)).toContainText('"request":{"token":"[redacted]"}');
    await reload();await expect(rows.line).toHaveCount(4);
    await expect(end(0)).toHaveText(CONTEXT_FULL);await expect(said.first()).toHaveText(resets);await expect(end(3)).toContainText("[redacted]");
    expect(await page.locator("body").innerText()).not.toContain(LEAKED);
  });
});

test("CONV-FOLD-02, CONV-TEXT-01, LEDGER-CONV-61: a Claude turn that fails after part of its reply keeps that part, and says once why it failed, through the next message and a reload",async({page})=>{
  const PARTIAL="Picking the summary up on the fallback model.",FAILED="Claude Code ended the turn after its requests to the Claude API failed again and again.";
  await onHarness(page,"claude",{turn:async({message,index,emit})=>{
    if(index===0){emit(words(PARTIAL));emit(failed(message,"api_error",{result:"API Error"}));return}
    reply(emit,message,"All good now.");
  }},async({thread,open,say,rows,ended,unfold,reload})=>{
    await open(thread());await say("Summarize the parser module");await ended("failed");
    await say("Once more");await ended("finished");await expect(rows.answer.last()).toHaveText("All good now.");
    for(const again of [false,true]){
      if(again)await reload();
      await expect(rows.error).toHaveCount(1);await expect(rows.error).toHaveText(FAILED);
      await unfold(0);await expect(rows.text.first()).toHaveText(PARTIAL);await expect(rows.text.filter({hasText:PARTIAL})).toHaveCount(1);
    }
  });
});

test("CONV-ERROR-01, LEDGER-CONV-93: a conversation imported from Claude Code claims nothing of its turns without a reply",async({page})=>{
  await onHarness(page,"claude",{},async({store,cwd,profile,open,rows})=>{
    const turns=claudeMessagesToTurns([
      {type:"user",uuid:"u1",message:{role:"user",content:"Refactor the parser"}},
      {type:"assistant",uuid:"a1",message:{role:"assistant",content:[{type:"tool_use",id:"t1",name:"Read",input:{file_path:"src/parser.js"}}]}},
      {type:"user",uuid:"u2",message:{role:"user",content:[{type:"text",text:"[Request interrupted by user]"}]}},
      {type:"user",uuid:"u3",message:{role:"user",content:"Just rename parse to parseInput"}},
      {type:"assistant",uuid:"a3",message:{role:"assistant",content:[{type:"text",text:"Renamed parse to parseInput everywhere."}]}},
    ],{createdAt:Date.now()-60_000});
    const made=store.importHistory({runtime:"claude",cwd,providerSessionId:"imported-claude",model:"claude-test",name:"Imported conversation",preview:"Imported",turns,providerMeta:{runtimeInstanceId:profile,permissionProfile:"supervised",projectless:false,environmentId:null,historyImport:{source:"claude",sourceId:"imported-claude",importedAt:Date.now()}}});
    await open(made.id);
    await expect(rows.messages).toHaveText(["Refactor the parser","[Request interrupted by user]","Just rename parse to parseInput"]);
    await expect(rows.answer).toHaveText(["Renamed parse to parseInput everywhere."]);
    await expect(rows.line).toHaveText([/^Finished/,/^Finished/,/^Finished/]);await expect(hook(page,"turn.end")).toHaveCount(0);await expect(rows.error).toHaveCount(0);
  });
});

test("CONV-COMPACT-01, CONV-HISTORY-01, LEDGER-THREAD-38: a conversation imported from Claude Code opens on its latest request and answer, and one compacted in the middle of its last turn on the compaction and the replies after it",async({page})=>{
  const message=(type,uuid,content,extra={})=>({type,uuid,session_id:"imported",parent_tool_use_id:null,message:{role:type,content},...extra}),said=text=>[{type:"text",text}];
  const checks=id=>({type:"tool_use",id,name:"Bash",input:{command:"npm test"}}),passes=id=>[{type:"tool_result",tool_use_id:id,content:"ok"}];
  await onHarness(page,"claude",{},async({cwd,store,open,rows})=>{
    // The server's own copy of a session, read as Claude Code's SDK gives it: from an offset, up to a limit.
    const bring=async(title,messages)=>{
      const now=Date.now(),getSessionMessagesFn=async(_id,{offset=0,limit=0}={})=>limit>0?messages.slice(offset,offset+limit):messages.slice(offset);
      const {status,thread}=await importClaudeHistory(store,{id:title,source:"claude",providerSessionId:randomUUID(),cwd,title,preview:title,createdAt:now-3_600_000,updatedAt:now-60_000},{getSessionMessagesFn});
      expect(status).toBe("imported");return thread.id;
    };
    const long=Array.from({length:250},(_,index)=>String(index+1)).flatMap(n=>[message("user","u"+n,`Request ${n}: tidy the parser module`),message("assistant","t"+n,[...said(`Looking into request ${n}.`),checks("tool-"+n)]),message("user","r"+n,passes("tool-"+n)),message("assistant","a"+n,said(`Answer ${n}: the parser module is tidy.`))]);
    await open(await bring("Parser module cleanup",long));
    await expect(rows.messages.last()).toContainText("Request 250: tidy the parser module");await expect(rows.messages.last()).toBeInViewport();await expect(rows.answer.last()).toHaveText("Answer 250: the parser module is tidy.");await expect(rows.answer.last()).toBeInViewport();
    // Claude Code's session starts at the compaction's summary, which is nothing the person sent.
    await open(await bring("Parser rewrite",[
      message("user","summary","This session is being continued from a previous conversation that ran out of context. The conversation is summarized below: the parser rewrite, half done.",{isCompactSummary:true,is_meta:true}),
      message("assistant","after-1",[...said("Picking the parser rewrite up where it stopped."),checks("tool-after")]),message("user","result-1",passes("tool-after")),message("assistant","after-2",said("The parser rewrite is done and all 212 parser tests pass.")),
    ]));
    await expect(rows.compaction).toHaveAttribute("data-tb-state","done");await expect(rows.compaction).toHaveCount(1);await expect(rows.answer.last()).toHaveText("The parser rewrite is done and all 212 parser tests pass.");
    await expect(rows.messages).toHaveCount(0);await expect(page.getByText(/This session is being continued/)).toHaveCount(0);
  });
});

test("CONV-PLAN-01, WIRE-SHAPE-02, LEDGER-CONV-160: a to-do list an earlier build stored as a file change is no step of its turn, unless it failed, and Claude's own edit still names its file",async({page})=>{
  await onHarness(page,"claude",{},async({thread,store,open,rows,unfold,reload})=>{
    const id=thread(),todos=[{content:"Update the changelog",status:"pending",activeForm:"Updating the changelog"}];
    const list=(itemId,status,extra={})=>({type:"fileChange",id:itemId,status,changes:[],rawInput:{todos},rawOutput:"Todos have been modified successfully.",...extra});
    const turn=store.addTurn(id,{inputText:"Prepare the release",items:[list("todo-1","completed"),{type:"fileChange",id:"edit",status:"completed",changes:[{path:"CHANGELOG.md",kind:"update",oldText:"## Unreleased\n",newText:"## 2.0.0\n"}],rawInput:{file_path:"CHANGELOG.md"}},
      list("todo-sub","inProgress"),list("todo-bad","failed",{rawOutput:"InputValidationError: The required parameter `todos[0].status` is missing"}),{type:"agentMessage",id:"a",text:"The checklist is read."}]});
    store.finishTurn(id,turn.id,{status:"completed"});await open(id);
    for(const again of [false,true]){
      if(again)await reload();
      await expect(rows.line).toHaveAttribute("data-tb-steps","2");await expect(rows.line).toHaveAttribute("data-tb-failed","1");await expect(rows.step("To-do list")).toHaveAttribute("data-tb-state","failed");
      await unfold();
      await expect(rows.steps).toHaveCount(2);await expect(rows.step("Edited CHANGELOG.md")).toHaveAttribute("data-tb-state","done");
      await rows.step("To-do list").locator('[data-tb="step.toggle"]').click();await expect(rows.step("To-do list")).toContainText("InputValidationError");
    }
  });
});

test("CONV-HISTORY-03, WIRE-CLAUDE-02: messages sent in a terminal show under the last turn as the person comes back to the window, the first with its line, and the message being written stays",async({page})=>{
  const record=claudeRecord();
  await onHarness(page,"claude",record.options,async w=>{
    await record.keep(w);const {rows}=w,id=w.thread();await w.open(id);await w.say("Fix the offsets");await w.ended("finished");await rows.input.fill("Still being written");
    // As the person goes to a terminal and comes back: the thread they look at is not marked unseen for it.
    await page.waitForTimeout(1_100);const row=page.locator(`[data-tb="sidebar.row"][data-tb-thread-id="${id}"]`);await expect(row).toHaveAttribute("data-tb-state","idle");
    await record.write(w.store.get(id).providerSessionId,[["user","And the docs?"],["assistant","The docs are done."],["user","Now the tests"],["assistant","The tests pass."]]);
    await page.evaluate(()=>window.dispatchEvent(new Event("focus")));
    for(const again of [false,true]){
      if(again)await w.reload();
      await expect(rows.messages).toHaveText([/Fix the offsets/,/And the docs\?/,/Now the tests/]);await expect(rows.answer).toHaveText(["Done 1.","The docs are done.","The tests pass."]);
      await expect(row).toHaveAttribute("data-tb-state","idle");await expect(rows.notice).toHaveText(["This message and the one after it were sent in Claude Code, outside Trebell Code."]);await expect(rows.input).toContainText("Still being written");
    }
    // The next message goes on from all of it, and a name given there is the thread's.
    await rows.input.fill("");await w.say("Thanks");await w.ended("finished");await expect(rows.answer.last()).toHaveText("Done 2.");expect(w.turns(id).map(turn=>turn.id.startsWith("outside-"))).toEqual([false,true,true,false]);
    await record.name(w.store.get(id).providerSessionId,"Offsets and docs");await page.evaluate(()=>window.dispatchEvent(new Event("focus")));await expect(hook(page,"header.title")).toHaveText("Offsets and docs");
  });
});
