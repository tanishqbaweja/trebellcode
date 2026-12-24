import { test, expect } from "@playwright/test";
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { HIDDEN_IN_EXCERPT, SIGN_IN_LINE } from "../../tests/fixtures/agent-log-lines.mjs";
import { HARNESS_NAMES, onHarness, say, update } from "./harness-page.js";
import { hook } from "./helpers.js";

// The turns of the harnesses that speak ACP (Cursor, Grok Build, Antigravity), as a person sees them in the new UI: each harness's own
// habits, scripted as it has them (tests/fixtures/scripted-acp-agent.mjs), on the real relay.
const call=(id,fields)=>update({sessionUpdate:"tool_call",toolCallId:id,...fields});
const moved=(id,fields)=>update({sessionUpdate:"tool_call_update",toolCallId:id,...fields});
const reply=(...steps)=>({steps});

test("CONV-STEP-01, CONV-PLAN-01, LEDGER-CONV-48: a Cursor call that names no file it can show goes by its title, and its plan shows the steps that are steps",async({page})=>{
  await onHarness(page,"cursor",{prompts:[reply(update({sessionUpdate:"plan",entries:[null,{content:"Remove the old notes file",status:"in_progress"}]}),
    call("delete-notes",{title:"Delete old-notes.txt",kind:"delete",status:"in_progress",locations:[null]}),{waitForRelease:true},
    moved("delete-notes",{title:"Delete old-notes.txt",status:"completed"}),say("Removed the old notes."))]},async({thread,open,say:type,rows,release,ended,unfold,reload})=>{
    await open(thread());await type("Remove the old notes file.");
    const step=rows.step("Delete old-notes.txt"),plan=hook(page,"turn.plan");
    await expect(step).toHaveAttribute("data-tb-state","running");await expect(rows.live).toContainText("Delete old-notes.txt");
    await expect(hook(plan,"plan.step")).toHaveCount(1);await expect(plan).toContainText("Remove the old notes file");
    await release();await ended("finished");await expect(rows.answer).toHaveText("Removed the old notes.");
    for(const again of [false,true]){
      if(again)await reload();
      await unfold();await expect(step).toHaveCount(1);await expect(step).toHaveAttribute("data-tb-state","done");
      await expect(rows.steps).toHaveCount(1);await expect(rows.error).toHaveCount(0);
    }
  });
});

test("CONV-TEXT-01, LEDGER-CONV-49: a Cursor reply with a line separator in it reads whole, and the turn goes on past an update Trebell cannot use",async({page})=>{
  const LS=String.fromCharCode(0x2028),whole=`The notes say:${LS}keep the cache warm. The build passes after the plan.`;
  await onHarness(page,"cursor",{prompts:[reply(say(`The notes say:${LS}keep the cache warm.`),update({sessionUpdate:"plan",entries:[null]}),say(" The build passes after the plan."))]},async({thread,open,say:type,rows,ended,reload})=>{
    await open(thread());await type("What do the notes say?");await ended("finished");
    for(const again of [false,true]){
      if(again)await reload();
      await expect(rows.answer).toHaveCount(1);await expect.poll(async()=>(await rows.answer.evaluate(node=>node.textContent)).trim()).toBe(whole);
      await expect(rows.error).toHaveCount(0);await expect(hook(page,"turn.plan")).toHaveCount(0);
    }
  });
});

test("CONV-LIVE-03, CONV-SYNC-03, LEDGER-CONV-50: a command Antigravity runs prints as it runs, also once its thread is left and opened again, and each call settles as it ends",async({page})=>{
  const build=(status,rawOutput)=>({title:"npm run build",kind:"execute",status,rawInput:{command:"npm run build"},rawOutput});
  await onHarness(page,"antigravity",{prompts:[reply(call("build",build("in_progress","phase one\n")),{waitForRelease:"two"},moved("build",build("in_progress","phase one\nphase two\n")),{waitForRelease:"three"},
    moved("build",build("in_progress","phase one\nphase two\nphase three\n")),{waitForRelease:true},moved("build",build("completed","phase one\nphase two\nphase three\nbuilt\n")),
    call("lint",{title:"npm run lint",kind:"execute",status:"completed",rawOutput:"clean\n"}),say("Built and linted."))]},async({thread,open,say:type,rows,stand,release,ended,unfold})=>{
    const other=thread("Release notes"),mine=thread("Build");await open(mine);await type("Build it, then lint.");
    const step=rows.step("npm run build"),tail=hook(step,"step.tail");
    await expect(tail).toHaveText("phase one");await expect(step).toHaveAttribute("data-tb-state","running");
    await stand.release("two");await expect(tail).toHaveText("phase one\nphase two");
    // Another thread, and back while the command runs on: the same step, its output so far, and then what comes next.
    const row=id=>page.locator(`[data-tb="sidebar.row"][data-tb-thread-id="${id}"]`);
    await row(other).click();await expect(step).toHaveCount(0);await row(mine).click();
    await expect(tail).toHaveText("phase one\nphase two");await expect(step).toHaveAttribute("data-tb-state","running");
    await hook(step,"step.toggle").focus();await page.keyboard.press("Enter");
    await stand.release("three");
    await expect(hook(step,"step.output")).toHaveText("phase one\nphase two\nphase three");await expect(step).toHaveAttribute("data-tb-state","running");
    await release();await ended("finished");await expect(rows.answer).toHaveText("Built and linted.");await unfold();
    await expect(rows.steps).toHaveCount(2);
    await expect(step).toHaveAttribute("data-tb-state","done");await expect(hook(step,"step.output")).toHaveText("phase one\nphase two\nphase three\nbuilt");
    await expect(rows.step("npm run lint")).toHaveAttribute("data-tb-state","done");
  });
});

test("CONV-STEP-03, LEDGER-CONV-51, LEDGER-CONV-241: a Cursor call that never started waits to start, and reads not run once its turn ends, live and after a reload, while the one that ran reads done",async({page})=>{
  await onHarness(page,"cursor",{prompts:[reply(call("tests",{title:"npm test",kind:"execute",status:"pending",rawInput:{command:"npm test"}}),call("lint",{title:"npm run lint",kind:"execute",status:"pending",rawInput:{command:"npm run lint"}}),
    {waitForRelease:true},moved("tests",{status:"in_progress"}),moved("tests",{status:"completed",rawOutput:"12 passing"}),say("The tests pass; I left the lint for later."))]},async({thread,open,say:type,rows,release,ended,unfold,reload})=>{
    await open(thread());await type("Run the tests and the lint");
    const tests=rows.step("npm test"),lint=rows.step("npm run lint"),said=step=>hook(step,"step.status");
    for(const step of [tests,lint]){await expect(step).toHaveAttribute("data-tb-state","pending");await expect(said(step)).toHaveText("Waiting to start")}
    await release();await ended("finished");
    for(const again of [false,true]){
      if(again)await reload();
      await unfold();await expect(tests).toHaveAttribute("data-tb-state","done");
      await expect(lint).toHaveAttribute("data-tb-state","notRun");await expect(said(lint)).toHaveText("Not run");
      await expect(rows.line).toHaveAttribute("data-tb-failed","0");
    }
  });
});

test("CONV-STEP-03, CONV-STOP-01, LEDGER-CONV-51: a Cursor edit still waiting to start when the person stops the turn reads stopped, live and after a reload",async({page})=>{
  await onHarness(page,"cursor",{prompts:[reply(call("edit-notes",{title:"Edit File",kind:"edit",status:"pending",locations:[{path:"notes.txt"}]}),{waitForRelease:true})]},async({thread,open,say:type,rows,ended,reload})=>{
    await open(thread());await type("Add a line to the notes");
    const edit=rows.step("Edit notes.txt");await expect(edit).toHaveAttribute("data-tb-state","pending");
    await rows.stop.click();await ended("stopped");
    for(const again of [false,true]){if(again)await reload();await expect(edit).toHaveAttribute("data-tb-state","stopped");await expect(hook(edit,"step.status")).toHaveText("Stopped")}
  });
});

test("COMPOSER-CONTINUE-01, WIRE-CONTINUE-01 a and b: Continue carries a stopped Cursor turn on as the same turn, which keeps what it had said, and one that fails says why and can go on again",async({page})=>{
  await onHarness(page,"cursor",{cancels:true,prompts:[reply(say("Read the lexer."),{waitForRelease:true}),{error:{code:-32603,message:"The provider is busy"}},reply(say("The parser is planned."))]},async({thread,open,say:type,rows,ended,reload})=>{
    const go=hook(page,"turn.continue"),line=hook(page,"turn.working"),said=page.locator('[data-tb="turn.item"][data-tb-kind="textSegment"]');
    await open(thread());await type("Plan the parser rework");await expect(said).toHaveText("Read the lexer.");await hook(page,"turn.stop").click();await ended("stopped");const key=await line.getAttribute("data-tb-key");
    await go.click();await expect(rows.error).toContainText("The provider is busy");await expect(go).toHaveText("Continue");await expect(line).toHaveCount(1);
    await go.click();await ended("finished");await expect(rows.answer).toHaveText("The parser is planned.");await expect(rows.error).toHaveCount(0);await expect(go).toHaveCount(0);
    await expect(line).toHaveCount(1);await expect(line).toHaveAttribute("data-tb-key",key);await expect(page.locator('[data-tb="turn.item"][data-tb-kind="userMessage"]')).toHaveCount(1);
    await reload();await expect(rows.answer).toHaveText("The parser is planned.");await line.click();await expect(said).toHaveText(["Read the lexer.","The parser is planned."]);await expect(go).toHaveCount(0);
  });
});

test("CONV-STEP-03, LEDGER-CONV-51: calls an earlier build left waiting read stopped where the person or a restart of Trebell cut their turn off, and not run where the turn ended by itself",async({page})=>{
  await onHarness(page,"cursor",{},async({thread,store,open,rows,unfold,reload,turns})=>{
    const id=thread("Earlier calls"),command=(callId,words,status,output=null)=>({type:"commandExecution",id:callId,command:words,cwd:"",status,aggregatedOutput:output,exitCode:null,durationMs:null});
    const stopped=store.addTurn(id,{inputText:"Add a line to the notes",items:[{type:"fileChange",id:"edit-notes",status:"pending",changes:[{path:"notes.txt",kind:"edit"}]}]});store.finishTurn(id,stopped.id,{status:"cancelled"});
    const done=store.addTurn(id,{inputText:"Run the tests and the lint",items:[command("tests","npm test","completed","12 passing"),command("lint","npm run lint","pending"),{type:"agentMessage",id:"left",text:"I left the lint for later."}]});store.finishTurn(id,done.id,{status:"completed"});
    store.addTurn(id,{inputText:"Deploy the docs site",items:[command("deploy","npm run deploy","pending")]});
    // Trebell starts again after it was closed during the deploy.
    store.reconcileRestart({continueAfterRestart:false});expect(turns(id).at(-1).status).toBe("failed");
    await open(id);
    for(const again of [false,true]){
      if(again)await reload();
      await expect(rows.line).toHaveCount(3);for(const at of [0,1,2])await unfold(at);
      const states=async()=>Object.fromEntries(await Promise.all(["Edit notes.txt","npm test","npm run lint","npm run deploy"].map(async words=>[words,await rows.step(words).getAttribute("data-tb-state")])));
      await expect.poll(states).toEqual({"Edit notes.txt":"stopped","npm test":"done","npm run lint":"notRun","npm run deploy":"stopped"});
    }
  });
});

const AGY_AGENT=fileURLToPath(new URL("../../tests/fixtures/antigravity-acp-agent.mjs",import.meta.url));
test("COMPOSER-SENT-01, LEDGER-CONV-52: an Antigravity that stops as it starts is named with its exit code beside the draft it kept, and one that asked for a Google sign-in is pointed to its key, never to the link it hides",async({page},testInfo)=>{
  let exit={exitAt:"initialize",exitCode:3,stderr:SIGN_IN_LINE[0]+"\n"},key;
  const scenario=testInfo.outputPath("antigravity.json");
  const launch=()=>{writeFileSync(scenario,JSON.stringify(exit));return {args:[AGY_AGENT],env:{TREBELL_AGY_SCENARIO:scenario,GEMINI_API_KEY:key,GOOGLE_API_KEY:undefined}}};
  await onHarness(page,"antigravity",{launch},async({thread,open,rows,turns})=>{
    const id=thread();await open(id);await rows.input.fill("Summarize the repository");
    const refused=async words=>{
      await expect(rows.send).toHaveAttribute("data-tb-state","ready",{timeout:15_000});await rows.input.press("Enter");
      await expect(rows.note).toHaveText(`Your message was not sent. ${words}`,{timeout:20_000});await expect(rows.input).toHaveValue("Summarize the repository");
      await expect(rows.messages).toHaveCount(0);expect(turns(id)).toEqual([]);
      const shown=await page.locator("body").innerText();expect(shown).not.toMatch(/ACP runtime|code=|signal=|redacted sign-in link|Sign in with your Google account/);expect(shown).not.toMatch(HIDDEN_IN_EXCERPT);
    };
    await refused("Antigravity stopped as it started, with exit code 3, asking for a Google sign-in. Sign in to Antigravity in Settings, then try again.");
    key="AIzaSyE2eFixtureKeyForTrebell0123456789";
    await refused("Antigravity stopped as it started, with exit code 3, asking for a Google sign-in, though it runs on the Google Gemini API key saved in Settings. Check that key there, then try again.");
    exit={exitAt:"start",exitCode:1,stderr:"ValueError: Unexpected git description\n"};
    await refused("Antigravity stopped as it started, with exit code 1: ValueError: Unexpected git description");
  });
});

// Cursor ends its turn as if it went well when it loses its backend, with the error it saw as the reply's last words.
const LOST_LINK="Error: ConnectError: [deadline_exceeded] the operation timed out",DUMP=LOST_LINK+"\n    at Timeout._onTimeout (node:internal/timers:594:17)\n";
test("CONV-ERROR-01, LEDGER-CONV-66: a Cursor turn that loses its connection after a line fails with its error, and what stays of its words is that line, live and opened again",async({page})=>{
  const line="Checking the notes file first.";
  await onHarness(page,"cursor",{prompts:[reply(say(line),call("read",{title:"Read notes.txt",kind:"read",status:"in_progress"}),moved("read",{status:"completed"}),say(DUMP))]},async({thread,open,say:type,rows,ended,unfold,reload,turns})=>{
    const id=thread();await open(id);await type("What do the notes say?");await ended("failed");
    for(const again of [false,true]){
      if(again)await reload();
      await expect(rows.error).toHaveText(LOST_LINK);await expect(rows.answer).toHaveCount(0);
      await unfold();await expect(rows.step("Read notes.txt")).toHaveAttribute("data-tb-state","done");
      await expect(rows.text.first()).toHaveText(line);
      // The dump is the turn's error: it stands nowhere as Cursor's words. The attempt it was part of folds, saying it was replaced.
      await expect(page.locator('[data-tb="conv.scroller"]').getByText(LOST_LINK)).toHaveCount(1);
      await expect(rows.text.filter({hasText:"deadline_exceeded"})).toHaveCount(0);
    }
    expect(turns(id)[0].items.find(item=>item.type==="agentMessage")?.text).toBe(line);
  });
});

test("CONV-ERROR-01, LEDGER-CONV-66: a Cursor turn that loses its connection before it wrote anything fails with its error and keeps no reply",async({page})=>{
  await onHarness(page,"cursor",{prompts:[reply(say(DUMP))]},async({thread,open,say:type,rows,ended,reload,turns})=>{
    const id=thread();await open(id);await type("What do the notes say?");await ended("failed");
    for(const again of [false,true]){
      if(again)await reload();
      await expect(rows.error).toHaveText(LOST_LINK);await expect(rows.answer).toHaveCount(0);
      await expect(page.locator('[data-tb="conv.scroller"]').getByText(LOST_LINK)).toHaveCount(1);
    }
    expect(turns(id)[0].items.some(item=>item.type==="agentMessage")).toBe(false);
  });
});

// What Cursor answers for a conversation it does not have.
const LOST={code:-32603,message:"Internal error",data:{message:'Session "cursor-lost" not found'}};
const HANDED_OVER="Cursor no longer had this conversation, so it continues in a new session with the earlier messages handed over.";
const remembered=(world,name)=>{
  const id=world.thread(name,{session:"cursor-lost"}),{store}=world;
  const turn=store.addTurn(id,{inputText:"Remember the word PELICAN",items:[{type:"agentMessage",id:"answer-1",text:"REMEMBERED"}]});store.finishTurn(id,turn.id);return id;
};
test("CONV-NOTICE-01, LEDGER-CONV-90, LEDGER-CONV-218: a turn that goes on with a conversation Cursor lost says so once, in its place, live, folded and after a reload, and the next turn does not",async({page})=>{
  await onHarness(page,"cursor",{acp:{errors:{"session/load":LOST}},prompts:[reply(call("read",{title:"Read notes.md",kind:"read",status:"completed"}),{waitForRelease:true},say("You asked me to remember PELICAN.")),reply(say("You are welcome."))]},async world=>{
    const {open,say:type,rows,release,ended,unfold,reload,turns,sent}=world,id=remembered(world,"Lost conversation");
    await open(id);await type("What word did I ask you to remember?");
    const handoff=page.locator('[data-tb="turn.item"][data-tb-kind="sessionHandoff"]');
    await expect(handoff).toHaveText(HANDED_OVER);await release();await ended("finished");
    const turnId=turns(id)[1].id,order=()=>page.locator('[data-tb="turn.item"],[data-tb="turn.working"]').evaluateAll(all=>all.map(row=>row.dataset.tb==="turn.working"?"line":row.dataset.tbKind==="textSegment"||row.dataset.tbKind==="agentMessage"?"text":row.dataset.tbKind));
    for(const again of [false,true]){
      if(again)await reload();
      await expect(handoff).toHaveCount(1);await expect(handoff).toHaveText(HANDED_OVER);await expect(handoff).toHaveAttribute("data-tb-turn-id",turnId);
      await expect(hook(handoff,"turn.notice")).toHaveAttribute("data-tb-tone","info");
      expect(await order()).toEqual(["userMessage","line","text","userMessage","line","sessionHandoff","text"]);
      await expect(rows.error).toHaveCount(0);await expect(rows.line.last()).toHaveAttribute("data-tb-steps","1");
    }
    await unfold();expect(await order()).toEqual(["userMessage","line","text","userMessage","line","sessionHandoff","dynamicToolCall","text"]);
    await type("Thanks");await ended("finished");await expect(rows.answer.last()).toHaveText("You are welcome.");
    await expect(handoff).toHaveCount(1);
    const prompts=await sent();expect(prompts).toHaveLength(2);expect(prompts[0]).toContain("PELICAN");expect(prompts[1]).not.toContain("PELICAN");
  });
});

test("CONV-NOTICE-01, CONV-ERROR-01, LEDGER-CONV-91: a new session that refuses the message carrying the earlier ones never says they went over, and the next turn hands them over",async({page})=>{
  const LIMIT="Rate limit exceeded, try again in a minute";
  await onHarness(page,"cursor",{acp:{errors:{"session/load":LOST}},prompts:[{error:{code:-32603,message:"Internal error",data:{message:LIMIT}}},reply(say("You asked me to remember PELICAN."))]},async world=>{
    const {open,say:type,rows,ended,reload,turns,sent}=world,id=remembered(world,"Refused prompt"),handoff=page.locator('[data-tb="turn.item"][data-tb-kind="sessionHandoff"]');
    await open(id);await type("What word did I ask you to remember?");await ended("failed");
    await expect(rows.error).toContainText(LIMIT);await expect(handoff).toHaveCount(0);
    await type("Try again: which word?");await ended("finished");
    for(const again of [false,true]){
      if(again)await reload();
      await expect(handoff).toHaveCount(1);await expect(handoff).toHaveText(HANDED_OVER);await expect(handoff).toHaveAttribute("data-tb-turn-id",turns(id)[2].id);
      await expect(rows.error).toHaveCount(1);await expect(rows.error).toHaveAttribute("data-tb-turn-id",turns(id)[1].id);
    }
    expect((await sent()).map(text=>text.includes("PELICAN"))).toEqual([true,true]);
  });
});

for(const kind of ["cursor","grok"])test(`CONV-SYNC-03, CONV-STREAM-01, CONV-REASON-01, LEDGER-CONV-89, LEDGER-CONV-98: a ${HARNESS_NAMES[kind]} thought and reply left streaming read from their start back on the thread and after a reload, once and in order, and whole once the turn ends`,async({page})=>{
  const think=text=>update({sessionUpdate:"agent_thought_chunk",content:{type:"text",text}});
  await onHarness(page,kind,{prompts:[reply(think("**Reading the parser**\n\nIt counts "),{waitForRelease:"thought"},think("from the line's start."),say("First part. "),{waitForRelease:"second"},say("Second part. "),{waitForRelease:"third"},say("Third part. "),{waitForRelease:true},say("The end."))]},
    async({thread,open,say:type,rows,stand,release,ended,unfold,reload,bridge})=>{
      const other=thread("Other notes"),mine=thread("Write the notes");await open(mine);await type("Write the release notes.");
      const thought=page.locator('[data-tb="turn.item"][data-tb-kind="reasoning"]'),row=id=>page.locator(`[data-tb="sidebar.row"][data-tb-thread-id="${id}"]`);
      await expect(thought).toHaveAttribute("data-tb-state","streaming");await expect(hook(thought,"reasoning.line")).toHaveText("It counts");
      await hook(thought,"reasoning.toggle").click();await expect(hook(thought,"reasoning.text").locator("strong")).toHaveText("Reading the parser");
      await stand.release("thought");await expect(hook(thought,"reasoning.text")).toContainText("It counts from the line's start.");
      await expect(thought).toHaveAttribute("data-tb-state","done");await expect(rows.text).toHaveText(["First part."]);
      // The person reads another thread while the reply goes on.
      const came=words=>bridge.links.flatMap(link=>link.received).some(message=>message.method==="item/agentMessage/delta"&&message.params.delta.includes(words));
      await row(other).click();await expect(rows.text).toHaveCount(0);await stand.release("second");await expect.poll(()=>came("Second part.")).toBe(true);
      await row(mine).click();await expect(rows.text).toHaveText(["First part. Second part."]);await expect(thought).toHaveCount(1);
      await stand.release("third");await expect(rows.text).toHaveText(["First part. Second part. Third part."]);
      await reload();await expect(rows.text).toHaveText(["First part. Second part. Third part."]);await expect(hook(thought,"reasoning.line")).toHaveText("Reading the parser");
      await release();await ended("finished");
      for(const again of [false,true]){
        if(again)await reload();
        await expect(rows.text).toHaveText(["First part. Second part. Third part. The end."]);await expect(rows.answer).toHaveCount(1);await expect(thought).toHaveCount(0);
        await unfold();await expect(thought).toHaveCount(1);await hook(thought,"reasoning.toggle").click();await expect(hook(thought,"reasoning.text")).toContainText("It counts from the line's start.");
      }
    });
});

test("CONV-COMPACT-01, COMPOSER-CONTEXT-01: Grok Build compacts in a turn of its own, which says how that went where it happened, and the window's own divider gives way to it",async({page})=>{
  await onHarness(page,"grok",{prompts:[reply(say("First answer.")),reply({waitForRelease:true}),reply(say("Second answer."))]},async({thread,open,say:type,rows,release,ended,reload,turns})=>{
    const id=thread(),compact=hook(page,"composer.context");await open(id);await type("First question");await ended("finished");
    await compact.click();await expect.poll(()=>turns(id).length).toBe(2);await expect(rows.messages.last()).toHaveText("/compact");
    await expect(rows.line.last()).toHaveAttribute("data-tb-turn-id",turns(id)[1].id);await expect(rows.compaction,"nothing says compacted before it is").toHaveText(/^Compacting the thread's context0:0\d$/);await expect(rows.stop).toBeVisible();
    await release();await expect(rows.compaction).toHaveText("Compacted the thread's context");await expect(rows.line.last()).toHaveAttribute("data-tb-outcome","finished");await expect(hook(page,"turn.end")).toHaveCount(0);
    await reload();await expect(rows.compaction).toHaveCount(1);await expect(rows.compaction).toHaveAttribute("data-tb-state","done");
    await type("Second question");await ended("finished");await expect(rows.answer.last()).toHaveText("Second answer.");
  });
});

test("CONV-SYNC-02, LEDGER-CONV-99: an MCP step that ends while the connection is down reads done under its own name once the window is back, not with the progress it had",async({page})=>{
  const browse=(status,rawOutput)=>({title:"browser: navigate",kind:"other",status,rawInput:{url:"https://example.com/docs"},...(rawOutput?{rawOutput}:{})});
  await onHarness(page,"grok",{prompts:[reply(call("browse",browse("in_progress","Browser progress 2/4")),{waitForRelease:"end"},moved("browse",browse("completed","The page has loaded.")),{waitForRelease:true},say("Read the docs."))]},
    async({thread,store,open,say:type,rows,stand,release,ended,unfold,bridge})=>{
      const id=thread();await open(id);await type("Browse the docs");
      const step=rows.step("browser: navigate");await expect(step).toHaveAttribute("data-tb-state","running");
      await hook(step,"step.toggle").click();await expect(hook(step,"step.output")).toContainText("Browser progress 2/4");
      // Nothing of the step's end reaches the window: Trebell keeps it while the page has no connection.
      await bridge.down();await stand.release("end");
      await expect.poll(()=>store.get(id).turns[0].items.find(item=>item.id==="browse")?.status).toBe("completed");bridge.up();
      await expect(step).toHaveAttribute("data-tb-state","done",{timeout:15_000});await expect(step).toHaveCount(1);
      await expect(hook(step,"step.output")).toContainText("The page has loaded.");await expect(hook(step,"step.output")).not.toContainText("2/4");
      await expect(rows.line).toHaveAttribute("data-tb-state","working");
      await release();await ended("finished");await unfold();await expect(step).toHaveAttribute("data-tb-state","done");
    });
});
