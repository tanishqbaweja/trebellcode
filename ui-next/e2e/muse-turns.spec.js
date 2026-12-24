import { test, expect } from "@playwright/test";
import { rm, writeFile } from "node:fs/promises";
import { acpToolFrame } from "../../src/acp-tool-state.mjs";
import { agentToolLifecycle } from "../../src/agent-relay.mjs";
import { museItemRow } from "../../src/muse-rows.mjs";
import { onMuse } from "./harness-page.js";
import { hook } from "./helpers.js";

// Muse Code's turns and its own work between them as a person sees them in the new UI, on Trebell's real Muse session and relay.
const NEARLY_FULL={environment:{MUSE_FAKE_CONTEXT_USED:"943721"},settings:{autoCompactContext:true,autoCompactThresholdPercent:85}};
const WORKFLOW="Workflow alpha-beta",ALPHA=WORKFLOW+" · alpha",BETA=WORKFLOW+" · beta: budget_exhausted",REPORT="The alpha and beta agents are done.";
const top=async locator=>(await locator.boundingBox()).y;

test("CONV-COMPACT-01, COMPOSER-CONTEXT-01, LEDGER-CONV-68, LEDGER-CONV-74, LEDGER-COMP-77: Compact on a Muse Code thread runs for as long as Muse takes, below the reply it compacts and through a message that fails meanwhile, and ends compacted there",async({page},info)=>{
  await page.clock.install();
  await onMuse(page,info,{holds:["compact"]},async({thread,open,say,rows,ended,release,frames,hosts})=>{
    const compact=hook(page,"composer.context");await open(thread());await say("Hello Muse");await ended("finished");
    await compact.click();await expect(rows.compaction).toHaveAttribute("data-tb-state","running");await expect(compact).toHaveAttribute("aria-disabled","true");
    await expect.poll(async()=>(await frames("session/compact")).length).toBe(1);expect(await top(rows.compaction)).toBeGreaterThan(await top(rows.answer));
    // Past the 45 seconds and the ten minutes the classic window waits.
    for(const wait of ["00:46","10:01"]){await page.clock.fastForward(wait);await expect(rows.compaction).toHaveAttribute("data-tb-state","running")}
    await say("This one hits the quota");await expect(rows.line).toHaveCount(2);await ended("failed");await expect(rows.compaction).toHaveAttribute("data-tb-state","running");
    await release("compact");await expect(rows.compaction).toHaveAttribute("data-tb-state","done");await expect(rows.compaction).toHaveCount(1);await expect(rows.compaction).toHaveText("Compacted the thread's context");
    expect(await top(rows.compaction)).toBeLessThan(await top(rows.messages.last()));
    await say("After the compaction");await ended("finished");expect(await hosts()).toHaveLength(1);
  });
});

test("CONV-COMPACT-01, LEDGER-CONV-73, LEDGER-COMP-77: Compact with nothing to compact says so between Muse Code's turns, in none of their steps, and the report Muse starts after it stands below it",async({page},info)=>{
  await onMuse(page,info,{environment:{MUSE_FAKE_COMPACT:"noop",MUSE_FAKE_WORKFLOW_MS:"40"},holds:["report_start"]},async({thread,open,say,rows,ended,unfold,release})=>{
    await open(thread());await say("Please run workflow alpha-beta");await ended("finished");await unfold(0);await expect(rows.step(WORKFLOW)).toHaveAttribute("data-tb-state","done");
    await hook(page,"composer.context").click();await expect(rows.compaction).toHaveAttribute("data-tb-state","failed");await expect(rows.compaction).toContainText("There is no Muse Code conversation history to compact yet.");
    await release("report_start");await expect(rows.answer.last()).toHaveText(REPORT);await ended("finished");await expect(rows.line).toHaveCount(2);await expect(rows.compaction).toHaveCount(1);
    await expect(rows.line.last()).toHaveAttribute("data-tb-steps","0");await expect(rows.line.last()).toHaveAttribute("data-tb-failed","0");await expect(rows.messages).toHaveCount(1);
    const [reply,compaction,report]=[await top(rows.answer.first()),await top(rows.compaction),await top(rows.answer.last())];expect(reply).toBeLessThan(compaction);expect(compaction).toBeLessThan(report);
  });
});

test("CONV-STOP-01, CONV-COMPACT-01, LEDGER-CONV-69: Stop ends a compaction Muse Code runs, also while its host still starts, never reading compacted, and the next message goes on with the conversation",async({page},info)=>{
  const starting=info.outputPath("host-starts");
  await onMuse(page,info,{environment:{MUSE_FAKE_COMPACT:"hold",MUSE_FAKE_START_HOLD:starting}},async({thread,open,say,rows,ended,frames,hosts})=>{
    const compact=hook(page,"composer.context"),states=()=>rows.compaction.evaluateAll(all=>all.map(row=>row.dataset.tbState));
    await open(thread());await say("Hello Muse");await ended("finished");await expect(rows.stop).toHaveCount(0);
    await compact.click();await expect.poll(async()=>(await frames("session/compact")).length).toBe(1);
    await rows.stop.click();await expect.poll(states).toEqual(["stopped"]);await expect(rows.compaction).toHaveText("The compaction stopped before it finished");await expect(rows.stop).toHaveCount(0);
    // Muse has no stop for a compaction, so Trebell ended its host. This time the Stop comes while the next one starts.
    await writeFile(starting,"");await compact.click();await expect.poll(async()=>(await hosts()).length).toBe(2);await expect(rows.compaction.last()).toHaveAttribute("data-tb-state","running");
    await rows.stop.click();await expect.poll(states).toEqual(["stopped","stopped"]);await expect(rows.stop).toHaveCount(0);await rm(starting);
    await say("After the stop");await ended("finished");
    expect([(await frames("session/compact")).length,(await hosts()).length,(await frames("session/resume")).length]).toEqual([1,2,1]);
  });
});

test("CONV-STOP-01, WIRE-SUBMIT-03, LEDGER-CONV-69: Stop while Muse Code compacts before a message ends that compaction in Muse too and gives the message back unsent",async({page},info)=>{
  await onMuse(page,info,{...NEARLY_FULL,environment:{...NEARLY_FULL.environment,MUSE_FAKE_COMPACT:"hold"}},async({thread,open,say,rows,ended,frames,hosts,turns,stand,store})=>{
    const id=thread();await open(id);await say("Hello Muse");await ended("finished");await expect(hook(page,"composer.context")).toHaveAttribute("data-tb-share","90");
    await say("Go on with the long conversation");await expect.poll(async()=>(await frames("session/compact")).length).toBe(1);await expect(rows.compaction).toHaveAttribute("data-tb-state","running");
    await rows.stop.click();await expect(rows.input).toHaveValue("Go on with the long conversation");await expect(rows.compaction).toHaveAttribute("data-tb-state","stopped");await expect(rows.messages).toHaveCount(1);await expect(rows.note).toHaveText("Your message was not sent. Stop was pressed before the turn started.");
    expect([turns(id).length,(await frames("turn/start")).length]).toEqual([1,1]);
    // The host whose compaction was stopped is gone. Sent again, the message starts Muse Code once more on the same conversation.
    stand.muse.state.updateSettings({autoCompactContext:false});await rows.input.press("Enter");await expect.poll(()=>turns(id).length).toBe(2);await ended("finished");
    expect([(await hosts()).length,(await frames("session/resume")).length,store.get(id).turns.length]).toEqual([2,1,2]);
  });
});

test("CONV-MSG-01, WIRE-SUBMIT-06, CONV-COMPACT-01, LEDGER-CONV-70: a message waiting for Muse Code to compact first shows on its way under the compaction, after a reload, with its thread opened again and in another window, and goes once as Muse has compacted",async({page},info)=>{
  test.setTimeout(90_000);
  await onMuse(page,info,{...NEARLY_FULL,holds:["compact"]},async({thread,open,say,rows,ended,reload,another,frames,release})=>{
    const id=thread(),elsewhere=thread("Elsewhere"),sent=async()=>(await frames("turn/start")).length;await open(id);await say("Hello Muse");await ended("finished");await expect(hook(page,"composer.context")).toHaveAttribute("data-tb-share","90");
    await say("Go on with the long conversation");await expect.poll(async()=>(await frames("session/compact")).length).toBe(1);
    const waits=async({rows:at,page:window})=>{
      await expect(at.messages).toHaveCount(2);await expect(at.messages.last()).toContainText("Go on with the long conversation");await expect(at.messages.last()).toHaveAttribute("data-tb-state","sending");
      await expect(at.compaction).toHaveAttribute("data-tb-state","running");await expect(at.line.last()).toContainText("Compacting");
      // Nothing there sends it a second time: a draft typed meanwhile waits.
      await expect(at.input).toHaveValue("");await expect(at.stop).toBeVisible();await expect(hook(window,"queue.item")).toHaveCount(0);
    };
    await waits({rows,page});await reload();await waits({rows,page});await open(elsewhere);await expect(rows.messages).toHaveCount(0);await open(id);await waits({rows,page});
    const other=await another();await other.open(id);await waits(other);expect(await sent()).toBe(1);
    await release("compact");
    for(const window of [{rows},other]){await expect(window.rows.answer).toHaveCount(2);await expect(window.rows.messages).toHaveCount(2);await expect(window.rows.messages.last()).toHaveAttribute("data-tb-state","sent");await expect(window.rows.compaction).toHaveAttribute("data-tb-state","done");await expect(window.rows.stop).toHaveCount(0)}
    expect(await sent()).toBe(2);
  });
});

test("CONV-MSG-01, WIRE-SUBMIT-06, LEDGER-CONV-71: a message waiting for Muse Code to compact first goes by itself also once the window that sent it is closed, and never twice",async({page},info)=>{
  await onMuse(page,info,{...NEARLY_FULL,holds:["compact"]},async({thread,open,say,ended,another,frames,release,turns})=>{
    const id=thread();await open(id);await say("Hello Muse");await ended("finished");await say("Go on with the long conversation");await expect.poll(async()=>(await frames("session/compact")).length).toBe(1);
    const other=await another();await other.open(id);await expect(other.rows.messages.last()).toHaveAttribute("data-tb-state","sending");
    await page.close();await expect(other.rows.messages.last()).toHaveAttribute("data-tb-state","sending");await release("compact");
    await expect(other.rows.answer).toHaveCount(2);await expect(other.rows.input).toHaveValue("");expect([turns(id).length,(await frames("turn/start")).length]).toEqual([2,2]);
  });
});

test("COMPOSER-SENT-01, LEDGER-CONV-75: a message Muse Code cannot take because its host fails is not sent and says why once, in Muse's words, and goes once Muse works again",async({page},info)=>{
  const failing=info.outputPath("serve-fails"),WHY="Muse Code could not load its settings; check ~/.config/muse/settings.json (exit code 3): load settings for serve composition: malformed settings file at ~/.config/muse/settings.json";
  await onMuse(page,info,{environment:{MUSE_FAKE_SERVE_FAIL:failing}},async({thread,open,say,rows,ended,turns})=>{
    const id=thread();await open(id);await writeFile(failing,"3");await say("First try while Muse is broken");
    for(const again of [false,true]){
      if(again)await rows.input.press("Enter");
      await expect(rows.note).toHaveText(new RegExp(`^Your message was not sent\\. ${WHY.replace(/[.*+?^${}()|[\]\\/]/g,"\\$&")}\\.?$`));await expect(rows.input).toHaveValue("First try while Muse is broken");await expect(rows.messages).toHaveCount(0);
    }
    expect(turns(id)).toEqual([]);await rm(failing);await rows.input.press("Enter");await ended("finished");await expect(rows.note).toHaveCount(0);await expect(rows.answer).toContainText("Muse fixture reply");
  });
});

test("CONV-NOTICE-01, LEDGER-CONV-76: a Muse Code host that exits between turns says so below the last reply with what the next message does, the finished turn stays finished, and the next message goes on with the conversation",async({page},info)=>{
  const GONE="Muse Code exited unexpectedly (code 1): panic: the model stream went away. The next message starts Muse Code again.";
  await onMuse(page,info,{},async({thread,open,say,rows,ended,frames,turns})=>{
    const id=thread();await open(id);await say("Reply, then exit when idle");await ended("finished");
    await expect(rows.notice).toHaveText(GONE);await expect(rows.notice).toHaveAttribute("data-tb-tone","warning");expect(await top(rows.notice)).toBeGreaterThan(await top(rows.answer));
    await expect(rows.line).toHaveAttribute("data-tb-outcome","finished");await expect(rows.line).toHaveAttribute("data-tb-failed","0");await expect(rows.error).toHaveCount(0);
    await say("One more message after the crash");await ended("finished");await expect(rows.notice).toHaveCount(0);
    expect(turns(id).map(turn=>turn.status)).toEqual(["completed","completed"]);expect(await frames("session/resume")).toHaveLength(1);
  });
});

test("CONV-ERROR-01, LEDGER-CONV-77: a turn Muse Code could not run signed out says once how to sign in",async({page},info)=>{
  await onMuse(page,info,{},async({thread,open,say,rows,ended,reload})=>{
    await open(thread());await say("Now I am signed out");await ended("failed");
    for(const again of [false,true]){if(again)await reload();await expect(rows.error).toHaveText("Muse Code is signed out. Sign in with muse login, then send the message again.");await expect(page.getByText("signed out",{exact:false}).filter({hasText:"Sign in with"})).toHaveCount(1)}
  });
});

test("CONV-LIVE-01, CONV-STOP-01, LEDGER-CONV-78: a report Muse starts while the person's next message gathers its context shows in that message's turn, once, and the turn keeps its Stop",async({page},info)=>{
  const world={};
  // The message's turn gathers its context only once Muse has started its report and its first words are there.
  const repositoryKnowledge={context:async({query})=>{
    if(/one more thing/i.test(query)){await world.release("report_start");await expect(page.getByText(REPORT)).toBeVisible({timeout:20_000})}
    return null;
  }};
  await onMuse(page,info,{environment:{MUSE_FAKE_WORKFLOW_MS:"40",MUSE_FAKE_REPORT_HOLD:"1"},holds:["report_start"],relayOptions:{repositoryKnowledge}},async found=>{
    Object.assign(world,found);const {thread,open,say,rows,ended,turns}=found,id=thread();await open(id);await say("Please run workflow alpha-beta");await ended("finished");
    await say("And one more thing, hold until steered");await expect(rows.text.filter({hasText:"Muse fixture reply"})).toBeVisible({timeout:20_000});
    await expect(page.getByText(REPORT)).toHaveCount(1);await expect(page.getByText("The rest of the report.")).toHaveCount(1);await expect(rows.line).toHaveCount(2);
    await expect(rows.stop).toBeVisible();await rows.stop.click();await ended("stopped");expect(turns(id).map(turn=>turn.status)).toEqual(["completed","cancelled"]);
  });
});

test("CONV-RETRY-01, CONV-LIMIT-01, LEDGER-CONV-79: a retry Muse Code schedules shows in the turn with when it goes and reads recovered after it, and a turn the quota stopped says when the allowance resets",async({page},info)=>{
  const resets=new Date("2031-03-14T07:20:00Z").toLocaleString(undefined,{weekday:"short",year:"numeric",month:"short",day:"numeric",hour:"numeric",minute:"2-digit"});
  await onMuse(page,info,{holds:["retry"]},async({thread,open,say,rows,ended,unfold,reload,release})=>{
    await open(thread());await say("Please retry once");await expect(rows.retry).toHaveAttribute("data-tb-state","running");
    await expect(rows.retry).toContainText("429 Too Many Requests. Muse Code sends the request again in 2 s, as try 2 of 3.");await expect(rows.live).toHaveAttribute("data-tb-state","retry");await expect(rows.live.locator("[data-tb-clock]")).toBeVisible();
    await release("retry");await ended("finished");await expect(rows.answer).toHaveText("Muse fixture reply after a retry.");await unfold();await expect(rows.retry).toHaveAttribute("data-tb-state","recovered");
    await say("This one hits the quota");await expect(rows.line).toHaveCount(2);await ended("failed");
    for(const again of [false,true]){if(again)await reload();await expect(rows.limit).toHaveText(`Muse Code is out of usage until its allowance resets on ${resets}. Try the message again after that.`);await expect(rows.error).toHaveCount(0);await expect(page.getByText("API error 429")).toHaveCount(0)}
  });
});

test("CONV-STEP-01, CONV-PLAN-01, COMPOSER-CONTEXT-01, LEDGER-CONV-80: a Muse Code subagent and its to-do list show in the running turn, without the steps Muse gave up, and the meter says how much of its window Muse's context holds",async({page},info)=>{
  await onMuse(page,info,{environment:{MUSE_FAKE_SUBAGENT_MS:"4000"}},async({thread,open,say,rows,ended,unfold})=>{
    const plan=hook(page,"plan.step"),agent=rows.step("Subagent · greeter"),meter=hook(page,"composer.context");
    await open(thread());await say("Please spawn subagent and keep a todo list");await expect(agent).toHaveAttribute("data-tb-state","running");
    await expect(plan).toHaveText([/Spawn the greeter/,/Read its result/]);await expect(plan.first()).toHaveAttribute("data-tb-state","inProgress");await expect(plan.last()).toHaveAttribute("data-tb-state","pending");await expect(page.getByText("Discarded step")).toHaveCount(0);
    await ended("finished");await expect(rows.answer).toHaveText("Hi");await unfold();await expect(agent).toHaveAttribute("data-tb-state","done");await hook(page,"plan.toggle").click();
    for(const step of await plan.all())await expect(step).toHaveAttribute("data-tb-state","completed");
    await expect(meter).toHaveAttribute("data-tb-share","3");await expect(meter).toHaveAttribute("title",/^30\.5k of 1\.0M tokens in the last request/);
  });
});

test("CONV-STEP-03, WIRE-SHAPE-02, LEDGER-CONV-81, LEDGER-CONV-242: a Muse Code workflow's agents come and settle on the turn that launched it, through a reload and the next message, and Muse's report is a turn of its own with none of its steps",async({page},info)=>{
  await onMuse(page,info,{environment:{MUSE_FAKE_WORKFLOW_MS:"200"},holds:["workflow","report_start"]},async({thread,open,say,rows,ended,unfold,reload,release,turns})=>{
    const id=thread();await open(id);await say("Please run workflow alpha-beta");await ended("finished");await expect(rows.answer).toHaveText("Started the alpha-beta workflow.");
    const launched=turns(id)[0].id,states={[WORKFLOW]:"running",[ALPHA]:"pending"};
    const shows=async expected=>{for(const [words,state] of Object.entries(expected)){const step=rows.step(words);await expect(step).toHaveAttribute("data-tb-state",state);await expect(step).toHaveCount(1);await expect(step).toHaveAttribute("data-tb-turn-id",launched)}};
    await unfold(0);await shows(states);await reload();await unfold(0);await shows(states);
    await say("Hello Muse");await expect(rows.line).toHaveCount(2);await ended("finished");await unfold(0);await shows(states);await expect(rows.line.last()).toHaveAttribute("data-tb-steps","0");
    await release("workflow");await expect(rows.step(BETA)).toHaveAttribute("data-tb-state","failed");await unfold(0);await shows({[WORKFLOW]:"done",[ALPHA]:"done",[BETA]:"failed"});expect(turns(id)).toHaveLength(2);
    await release("report_start");await expect(rows.answer.last()).toHaveText(REPORT);await ended("finished");await expect(rows.line.last()).toHaveAttribute("data-tb-steps","0");
    const report=turns(id)[2].id;await expect(rows.line.last()).toHaveAttribute("data-tb-turn-id",report);await expect(page.locator(`[data-tb="turn.item"][data-tb-kind="userMessage"][data-tb-turn-id="${report}"]`)).toHaveCount(0);
    await reload();await unfold(0);await shows({[WORKFLOW]:"done",[ALPHA]:"done",[BETA]:"failed"});await expect(rows.line.last()).toHaveAttribute("data-tb-steps","0");
  });
});

test("CONV-STEP-03, LEDGER-CONV-82: a command Muse Code sends to the background reads running on its own turn, through a reload and the next message, until Muse tells its end, then done with its last words",async({page},info)=>{
  await onMuse(page,info,{holds:["background"]},async({thread,open,say,rows,ended,unfold,reload,release})=>{
    const dev=rows.step("npm run dev"),runs=async()=>{await unfold(0);await expect(dev).toHaveCount(1);await expect(dev).toHaveAttribute("data-tb-state","running")};
    await open(thread());await say("Please start the dev server in the background");await ended("finished");await expect(rows.answer).toHaveText("The dev server runs in the background.");await runs();
    await reload();await runs();await say("Hello Muse");await expect(rows.line).toHaveCount(2);await ended("finished");await runs();
    await release("background");await expect(dev).toHaveAttribute("data-tb-state","done");await hook(dev,"step.toggle").click();await expect(hook(dev,"step.output")).toContainText("Dev server stopped.");
  });
});

test("CONV-STEP-03, LEDGER-CONV-82, LEDGER-CONV-172: a command Muse Code's report still runs when another window's message takes the report over keeps running on the report past its end, and settles there",async({page},info)=>{
  // Muse Code is the app's own harness here, so that a classic window can send to the thread.
  const settings={agentRuntime:"muse",agentRuntimeInstanceId:"muse-default"};
  await onMuse(page,info,{settings,environment:{MUSE_FAKE_WORKFLOW_MS:"40",MUSE_FAKE_REPORT_HOLD:"1",MUSE_FAKE_REPORT_COMMAND:"1"},holds:["report_command"]},async({thread,open,say,rows,ended,unfold,release,turns,classic})=>{
    const id=thread();await open(id);await say("Please run workflow alpha-beta");await expect(rows.line).toHaveCount(2);const check=rows.step("npm test");await expect(check).toHaveAttribute("data-tb-state","running");
    // A classic window's message, which ends the report's turn here while Muse still runs its command.
    await (await classic()).request("turn/start",{threadId:id,input:[{type:"text",text:"And one more thing"}]});await expect.poll(()=>turns(id).length===3&&turns(id)[1].status!=="inProgress").toBe(true);
    const report=turns(id)[1].id;await unfold(1);await expect(check).toHaveAttribute("data-tb-state","running");await expect(check).toHaveAttribute("data-tb-turn-id",report);
    await release("report_command");await expect(rows.answer.last()).toContainText("Muse fixture reply");await ended("finished");
    await unfold(1);await expect(check).toHaveAttribute("data-tb-state","done");await expect(check).toHaveCount(1);await expect(check).toHaveAttribute("data-tb-turn-id",report);
  });
});

test("CONV-STEP-01, LEDGER-CONV-65: Muse Code's reads name the file, an attached document by the name it came with, and where in a long one they start",async({page},info)=>{
  // Muse's items as its session rows them and the relay files them.
  const saved="C:\\Users\\me\\.trebell\\attachments\\1793618868946-f28073b7-",read=(id,path,part={})=>agentToolLifecycle({sessionUpdate:"tool_call_update",...acpToolFrame(museItemRow({itemId:id,kind:"toolCall",tool:"read_file",status:"completed",revision:2,args:JSON.stringify({path,...part}),visibleOutput:"Read text file `x`.\n1|alpha"}))}).item;
  await onMuse(page,info,{},async({thread,store,open,rows,unfold})=>{
    const id=thread(),turn=store.addTurn(id,{inputText:"What do my attached documents say?",items:[read("r1",saved+"harbor-report.docx.txt"),read("r2","docs/notes.md"),read("r3",saved+"long-log.docx.txt",{offset:500,limit:2000}),read("r4",saved+"long-log.docx.txt",{offset:2226,limit:2000}),{type:"agentMessage",id:"a",text:"The harbor report names its vault code."}]});
    store.finishTurn(id,turn.id);await open(id);await unfold();
    await expect(rows.steps.locator('[data-tb="step.label"]')).toHaveText(["Read the text of harbor-report.docx","Read docs/notes.md","Read the text of long-log.docx from line 500","Read the text of long-log.docx from line 2,226"]);await expect(page.getByText("read_file")).toHaveCount(0);
  });
});

test("SIDEBAR-FORK-01, CONV-NOTICE-01, LEDGER-THREAD-41: a fork of a Muse Code thread starts nothing by itself, and its first message goes in a fresh Muse Code session with the earlier messages handed over, as its turn says",async({page},info)=>{
  await onMuse(page,info,{},async({thread,open,say,rows,ended,frames,hosts,store,classic})=>{
    const id=thread("Port the parser");await open(id);await say("Remember the word PELICAN");await ended("finished");
    const {thread:copy}=await (await classic()).request("thread/fork",{threadId:id,excludeTurns:true});await open(copy.id);
    await expect(rows.messages).toHaveText(/Remember the word PELICAN/);await expect(rows.answer).toHaveCount(1);expect([(await hosts()).length,(await frames("session/start")).length],"the fork itself starts nothing").toEqual([1,1]);
    await say("Which word did I ask you to remember?");await ended("finished");await expect(rows.notice).toHaveText("This fork continues in a new Muse Code session with the earlier messages handed over.");
    const starts=await frames("session/start"),last=(await frames("turn/start")).at(-1).params;expect([starts.length,(await frames("session/fork")).length,last.sessionId]).toEqual([2,0,starts[1].params.sessionId]);
    expect(JSON.stringify(last.input)).toContain("PELICAN");expect([store.get(id).turns.length,store.get(copy.id).turns.length,store.get(copy.id).runtime]).toEqual([1,2,"muse"]);
  });
});
