import { test, expect } from "@playwright/test";
import { join } from "node:path";
import { onHarness } from "./harness-page.js";
import { hook } from "./helpers.js";

// OpenCode's turns as a person sees them in the new UI, on the real relay: OpenCode 1.x through its own server, OpenCode 2 through the
// `opencode serve` Trebell starts, each a stand-in that answers as that version does (tests/fixtures/fake-opencode1-server.mjs, ...2...).
const later=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const v2=(options={})=>({version:2,...options});
const started=(emit,sessionID,id="msg_a1")=>emit({type:"session.text.started",data:{sessionID,assistantMessageID:id,ordinal:0}});
const more=(emit,sessionID,delta,id="msg_a1")=>emit({type:"session.text.delta",data:{sessionID,assistantMessageID:id,ordinal:0,delta}});
const succeeded=(emit,sessionID)=>emit({type:"session.execution.succeeded",data:{sessionID}});
const answer=(emit,sessionID,text,id)=>{started(emit,sessionID,id);more(emit,sessionID,text,id);succeeded(emit,sessionID)};

test("CONV-STEP-01, CONV-STEP-02, LEDGER-CONV-84: an OpenCode read names what it read and opens to the file's lines or the folder's entries, never OpenCode's XML tags or JSON, live and after a reload",async({page})=>{
  const FILE="<path>H:\\work\\notes.txt</path>\n<type>file</type>\n<content>\n1: alpha line\n2: beta line\n\n(End of file - total 2 lines)\n</content>";
  const FOLDER="<path>H:\\work\\src</path>\n<type>directory</type>\n<entries>\nindex.js\nparser/\nutil.js\n\n(3 entries)\n</entries>\n\n<system-reminder>\nInstructions from: H:\\work\\src\\AGENTS.md\nKeep functions small.\n</system-reminder>";
  const TAGGED="<path>H:\\work\\todo.md</path>\n<type>file</type>\n<content>\n1: - ship it\n2: </content> is literal here\n\n(End of file - total 2 lines)\n</content>\n\nThis file was read in part: it changed while it was read.";
  const LONG="H:\\archive\\2026\\quarterly-reports\\finance\\regional\\north-east\\board-meetings\\summaries\\q3-board-pack-final-reviewed.md";
  // A file shows its own lines, numbered beside them, and what OpenCode said of the read under it.
  const LINES=["alpha line\nbeta line","index.js\nparser/\nutil.js\n\n(3 entries)\n\n<system-reminder>\nInstructions from: H:\\work\\src\\AGENTS.md\nKeep functions small.\n</system-reminder>","- ship it\n</content> is literal here","Q3 revenue rose 4%."];
  const gate=Promise.withResolvers();let folder="";
  await onHarness(page,"opencode",{onPrompt:async({part})=>{
    const read=(callID,filePath,output)=>part({type:"tool",tool:"read",callID,state:{status:"completed",input:{filePath},output,title:filePath,metadata:{},time:{start:1,end:2}}});
    read("call_file",join(folder,"notes.txt"),FILE);read("call_folder",join(folder,"src"),FOLDER);read("call_outside","H:\\work\\todo.md",TAGGED);
    read("call_long",LONG,`<path>${LONG}</path>\n<type>file</type>\n<content>\n1: Q3 revenue rose 4%.\n\n(End of file - total 1 lines)\n</content>`);
    await gate.promise;return "notes.txt has two lines, src has three entries.";
  }},async({cwd,thread,open,say,rows,ended,unfold,reload})=>{
    folder=cwd;const paths=[join(cwd,"notes.txt"),join(cwd,"src"),"H:\\work\\todo.md",LONG],titles=["Read notes.txt","Read src","Read H:\\work\\todo.md","Read "+LONG];
    await open(thread());await say("What is in notes.txt, src, todo.md and the Q3 board pack?");
    const label=rows.steps.locator('[data-tb="step.label"]');await expect(label).toHaveText(titles);
    const opened=async at=>{
      const step=rows.steps.nth(at);await expect(hook(step,"step.output")).toHaveJSProperty("textContent",LINES[at]);
      await expect(hook(step,"step.output").locator("[data-tb-line]")).toHaveCount([2,0,2,1][at]);await expect(hook(step,"step.note")).toHaveText(at===2?["This file was read in part: it changed while it was read."]:[]);
      // The whole path of what it read, however long, on a line of its own.
      await expect(hook(step,"step.path")).toHaveText(paths[at]);
    };
    for(const at of [0,1,2,3]){await hook(rows.steps.nth(at),"step.toggle").press("Enter");await opened(at)}
    gate.resolve();await ended("finished");await expect(rows.answer).toHaveText("notes.txt has two lines, src has three entries.");
    await reload();await unfold();await expect(label).toHaveText(titles);
    for(const at of [1,3]){await hook(rows.steps.nth(at),"step.toggle").click();await opened(at)}
  });
});

test("CONV-SYNC-02, CONV-STREAM-01, LEDGER-CONV-85: an OpenCode 2 turn whose event stream drops while its run goes on shows what OpenCode wrote meanwhile in its place, and its reply once",async({page})=>{
  test.setTimeout(90_000);
  const ANSWER="The parser handles nested quotes now.";
  await onHarness(page,"opencode",v2({server:{heartbeatMs:0},onPrompt:async({sessionID,emit,reply,fake})=>{
    started(emit,sessionID);more(emit,sessionID,"The parser ");await expect(page.locator('[data-tb-phase]').filter({hasText:"The parser"})).toBeVisible();
    // The stream drops while the model writes on, and OpenCode keeps what it wrote.
    reply("The parser handles nested","msg_a1");const read=fake.called("GET /api/session/ses_main/message").length;fake.dropStreams();
    for(let waited=0;fake.called("GET /api/session/ses_main/message").length===read&&waited<400;waited++)await later(50);
    await expect(page.locator('[data-tb-phase]').filter({hasText:"The parser handles nested"})).toBeVisible();
    // The new stream sends on: part of the text OpenCode had kept already, the rest, then the block's end with its whole text.
    more(emit,sessionID," nested");more(emit,sessionID," quotes now.");emit({type:"session.text.ended",data:{sessionID,assistantMessageID:"msg_a1",ordinal:0,text:ANSWER}});
    reply(ANSWER,"msg_a1");succeeded(emit,sessionID);
  }}),async({thread,open,say,rows,ended,reload,stand})=>{
    await open(thread());await say("Fix the parser");await ended("finished",{timeout:60_000});
    for(const again of [false,true]){if(again)await reload();await expect(rows.text).toHaveText([ANSWER]);await expect(rows.error).toHaveCount(0)}
    expect(stand.fake.called("GET /api/event").length).toBeGreaterThanOrEqual(2);
  });
});

test("CONV-ERROR-01, CONV-TEXT-01, LEDGER-CONV-85: an OpenCode 2 turn whose run OpenCode lost ends saying so under what it had written, never with the earlier turn's reply, and the next message goes",async({page})=>{
  test.setTimeout(90_000);
  const RUN_LOST="OpenCode lost this turn's run while Trebell was reconnecting to it, so the turn did not finish. Send the message again to retry.";
  await onHarness(page,"opencode",v2({server:{heartbeatMs:0},onPrompt:async({body,sessionID,emit,reply,fake})=>{
    if(!/second/.test(body.text)){const [text,id]=/third/.test(body.text)?["It works now.","msg_a3"]:["The earlier answer.","msg_a1"];reply(text,id);answer(emit,sessionID,text,id);return}
    started(emit,sessionID,"msg_a2");more(emit,sessionID,"Working on it.","msg_a2");await expect(page.locator('[data-tb-phase]').filter({hasText:"Working on it."})).toBeVisible();
    fake.active.delete(sessionID);fake.dropStreams();
  }}),async({thread,open,say,rows,ended,reload})=>{
    await open(thread());await say("The first message");await ended("finished");await say("The second message");await expect(rows.line).toHaveCount(2);await ended("failed",{timeout:60_000});
    for(const again of [false,true]){
      if(again)await reload();
      await expect(rows.error).toHaveText(RUN_LOST);await expect(rows.answer).toHaveText(["The earlier answer."]);
    }
    await rows.line.last().click();await expect(rows.text.last()).toHaveText("Working on it.");await expect(rows.text.last()).toHaveAttribute("data-tb-phase","commentary");
    await say("The third message");await ended("finished");await expect(rows.answer.last()).toHaveText("It works now.");
  });
});

// OpenCode 2 sends a heartbeat every 15 seconds, so a stream that sent nothing for 45 is lost. Here it is lost after 3, and sends none.
const silent={timers:{45_000:3_000},server:{heartbeatMs:0}};
test("CONV-TEXT-01, LEDGER-CONV-85: an OpenCode 2 turn whose event stream goes silent while OpenCode still runs it goes on once Trebell listens again, and its answer shows, with nothing stopped",async({page})=>{
  const ANSWER="The parser handles nested quotes now.";
  await onHarness(page,"opencode",v2({...silent,onPrompt:async({fake,sessionID,emit,reply})=>{
    for(let waited=0;(fake.called("GET /api/event").length<2||!fake.called("GET /api/session/active").length)&&waited<400;waited++)await later(50);
    reply(ANSWER,"msg_a1");answer(emit,sessionID,ANSWER);
  }}),async({thread,open,say,rows,ended,stand})=>{
    await open(thread());await say("Fix the parser");await expect(rows.stop).toBeEnabled();await ended("finished",{timeout:40_000});
    await expect(rows.answer).toHaveText(ANSWER);await expect(rows.error).toHaveCount(0);expect(stand.fake.called("POST /api/session/ses_main/interrupt")).toEqual([]);
  });
});

test("CONV-ERROR-01, LEDGER-CONV-85: an OpenCode 2 turn whose stream went silent and whose server does not say it still runs it ends saying so, once, and the next message goes",async({page})=>{
  test.setTimeout(120_000);
  const UNKNOWN="Trebell lost OpenCode's event stream, and OpenCode did not say whether it still runs the turn, so Trebell stopped following it. Send the message again to retry.";let failing=true,turns=0;
  await onHarness(page,"opencode",v2({...silent,server:{heartbeatMs:0,routes:{"GET /api/session/active":({send,active})=>failing?send(500,{_tag:"UnknownError",message:"Internal error"}):send(200,{data:Object.fromEntries([...active].map(id=>[id,{type:"running"}]))})}},
    onPrompt:({sessionID,emit,reply})=>{if(++turns>1){reply("It works now.");answer(emit,sessionID,"It works now.")}}}),async({thread,open,say,rows,ended,reload,stand})=>{
    await open(thread());await say("Fix the parser");await expect(rows.stop).toBeEnabled();await ended("failed",{timeout:90_000});
    for(const again of [false,true]){if(again)await reload();await expect(rows.error).toHaveCount(1);await expect(rows.error).toHaveText(UNKNOWN)}
    expect(stand.fake.called("POST /api/session/ses_main/interrupt")).toHaveLength(1);
    failing=false;await say("Fix the parser again");await expect(rows.line).toHaveCount(2);await ended("finished");await expect(rows.answer).toHaveText("It works now.");
  });
});

test("CONV-RETRY-01, WIRE-RETRY-01, LEDGER-CONV-86: a request OpenCode 2 sends again shows why and counts down to it, also in a window that opens the thread meanwhile, then reads recovered once OpenCode answers",async({page})=>{
  const back=Promise.withResolvers(),ANSWER="Hello again, the provider answered after one retry.",WHY="429 Too Many Requests. OpenCode sends the request to opencode/big-pickle again in 30 s, as retry 1.";
  await onHarness(page,"opencode",v2({onPrompt:async({sessionID,emit,reply})=>{
    const created=Date.now();emit({type:"session.retry.scheduled",created,data:{sessionID,assistantMessageID:"msg_a1",attempt:2,at:created+30_000,error:{type:"provider.rate-limit",message:"429 Too Many Requests"}}});
    await back.promise;reply(ANSWER,"msg_a1");answer(emit,sessionID,ANSWER);
  }}),async({thread,open,say,rows,ended,unfold,reload})=>{
    await open(thread());await say("Say hello");
    for(const again of [false,true]){
      if(again)await reload();
      await expect(rows.retry).toHaveAttribute("data-tb-state","running");await expect(rows.retry).toHaveText(`Retrying. ${WHY}`);
      await expect(rows.live).toHaveAttribute("data-tb-state","retry");await expect(rows.live).toHaveText(/^Waiting to send the request again\s*0:[0-3]\d$/);
      await expect(rows.line).toHaveAttribute("data-tb-state","working");await expect(rows.stop).toBeEnabled();await expect(rows.error).toHaveCount(0);await expect(rows.line).toHaveAttribute("data-tb-steps","0");
    }
    back.resolve();await ended("finished");await expect(rows.answer).toHaveText(ANSWER);
    for(const again of [false,true]){
      if(again)await reload();
      await expect(rows.retry).toHaveCount(0);await unfold();
      await expect(rows.retry).toHaveAttribute("data-tb-state","recovered");await expect(rows.retry).toHaveText("Recovered after a retry");
      await hook(rows.retry,"retry.toggle").press("Enter");await expect(hook(rows.retry,"retry.message")).toHaveText(WHY);
    }
  });
});

test("CONV-RETRY-01, CONV-STOP-01: a turn the person stops while its harness waits to send a request again says it stopped while retrying",async({page})=>{
  await onHarness(page,"opencode",v2({onPrompt:({sessionID,emit})=>{const created=Date.now();emit({type:"session.retry.scheduled",created,data:{sessionID,assistantMessageID:"msg_a1",attempt:2,at:created+30_000,error:{type:"provider.rate-limit",message:"429 Too Many Requests"}}})}}),async({thread,open,say,rows,ended,reload})=>{
    await open(thread());await say("Say hello");await expect(rows.retry).toHaveAttribute("data-tb-state","running");
    await rows.stop.click();await ended("stopped");
    for(const again of [false,true]){if(again)await reload();await expect(rows.retry).toHaveAttribute("data-tb-state","stopped");await expect(rows.retry).toHaveText("Stopped while retrying")}
  });
});

test("CONV-STEP-01, CONV-STEP-03, LEDGER-CONV-87: an OpenCode 2 call whose input still streams waits to start until OpenCode calls it, then goes by the command it runs, and a read by its file",async({page})=>{
  const READ="Read file notes.txt, lines 1-2\n1: alpha line\n2: beta line",called=Promise.withResolvers(),done=Promise.withResolvers();let folder="";
  await onHarness(page,"opencode",v2({onPrompt:async({sessionID,emit,reply})=>{
    const tool=(type,id,data)=>emit({type:`session.tool.${type}`,data:{sessionID,assistantMessageID:"msg_a1",id,...data}});
    tool("input.started","call_bash",{name:"bash"});await called.promise;tool("called","call_bash",{input:{command:"npm test"},executed:false});
    await done.promise;tool("success","call_bash",{content:[{type:"text",text:"12 passing"}],executed:true});
    tool("input.started","call_read",{name:"read"});tool("called","call_read",{input:{filePath:join(folder,"notes.txt")},executed:false});tool("success","call_read",{content:[{type:"text",text:READ}],executed:true});
    reply("Both are done.");answer(emit,sessionID,"Both are done.");
  }}),async({cwd,thread,open,say,rows,ended,unfold,reload})=>{
    folder=cwd;await open(thread());await say("Run the tests, then read notes.txt");
    // Until OpenCode calls it there is no command to name.
    const waiting=rows.step("Run command"),command=rows.step("npm test");await expect(waiting).toHaveAttribute("data-tb-state","pending");await expect(hook(waiting,"step.status")).toHaveText("Waiting to start");
    called.resolve();await expect(command).toHaveAttribute("data-tb-state","running");await expect(waiting).toHaveCount(0);await hook(command,"step.toggle").click();await expect(hook(command,"step.command")).toHaveText("npm test");
    done.resolve();await ended("finished");
    for(const again of [false,true]){
      if(again)await reload();
      await unfold();
      await expect(rows.steps.locator('[data-tb="step.label"]')).toHaveText(["npm test","Read notes.txt"]);
      for(const at of [0,1])await expect(rows.steps.nth(at)).toHaveAttribute("data-tb-state","done");
    }
    await hook(rows.steps.nth(1),"step.toggle").press("Enter");await expect(hook(rows.steps.nth(1),"step.output")).toHaveJSProperty("textContent","alpha line\nbeta line");
  });
});

test("CONV-LIMIT-01, LEDGER-CONV-88: an OpenCode 2 turn a usage limit stopped ends with the limit and where to see it, and an empty balance, which never resets, with OpenCode's own words as an error",async({page})=>{
  const QUOTA="You have reached your OpenCode Go usage limit for this 5-hour window.",BALANCE="Insufficient balance. Add credits at https://opencode.ai/workspace/billing to keep going.";let turns=0;
  await onHarness(page,"opencode",v2({onPrompt:({sessionID,emit})=>{
    const error=++turns===1?{type:"provider.quota",status:429,message:QUOTA}:{type:"provider.quota",status:402,message:BALANCE};
    emit({type:"session.execution.started",data:{sessionID}});emit({type:"session.execution.failed",data:{sessionID,error}});
  }}),async({thread,open,say,rows,ended,reload})=>{
    await open(thread());await say("Refactor the parser");await ended("failed");
    await expect(rows.limit).toHaveText(`${QUOTA} See Usage for your OpenCode limits.`);await expect(rows.error).toHaveCount(0);
    await say("Try once more");await expect(rows.line).toHaveCount(2);await ended("failed");
    for(const again of [false,true]){
      if(again)await reload();
      await expect(rows.limit).toHaveCount(1);await expect(rows.limit).toHaveAttribute("data-tb-state","reset-unknown");
      await expect(rows.error).toHaveCount(1);await expect(rows.error).toHaveText(BALANCE);
    }
  });
});

// OpenCode 2 waits on the answer to its interrupt with no time limit; this one never answers it.
const deaf={server:{routes:{"POST /api/session/ses_main/interrupt":()=>{}}},relayOptions:{stopConfirmMs:1500}};
// The seconds it names are those that passed since Stop, whatever the machine does meanwhile: the 1.5 s of the wait at least, rounded, and never more than the page has waited.
async function unanswered(live,stopped){
  const said=/^OpenCode has not stopped this turn (\d+) seconds after Stop\. Force stop ends the turn and closes its session, and your next message starts it again\./;await expect(live).toHaveText(said);
  const seconds=Number(said.exec(await live.innerText())[1]);expect(seconds).toBeGreaterThanOrEqual(2);expect(seconds).toBeLessThanOrEqual(Math.ceil((Date.now()-stopped)/1000));
}
test("CONV-STOP-01, WIRE-PHASE-02, LEDGER-CONV-106: a Stop OpenCode never carries out goes on waiting while the reply does, offers Force stop, which ends the turn stopped with what it wrote, and the next message runs",async({page})=>{
  let turns=0,go=()=>{};
  await onHarness(page,"opencode",v2({...deaf,onPrompt:({sessionID,emit})=>{
    turns++;emit({type:"session.execution.started",data:{sessionID}});
    if(turns>1)return answer(emit,sessionID,"Refactored it this time.","msg_a2");
    started(emit,sessionID);more(emit,sessionID,"Reading the parser first.");go=()=>more(emit,sessionID," Then the lexer.");
  }}),async({thread,open,say,rows,ended,reload})=>{
    await open(thread());await say("Refactor the parser");await expect(rows.text).toHaveText("Reading the parser first.");
    const stopped=Date.now();await rows.stop.click();await expect(rows.stop).toHaveAttribute("data-tb-state","stopping");await expect(rows.line).toHaveAttribute("data-tb-state","stopping");
    const force=hook(page,"turn.forceStop");await expect(force).toBeVisible();await unanswered(rows.live,stopped);await expect(rows.live).toHaveAttribute("data-tb-state","unanswered");
    go();await expect(rows.text).toHaveText("Reading the parser first. Then the lexer.");
    await unanswered(rows.live,stopped);await expect(rows.line).toHaveAttribute("data-tb-state","unanswered");await expect(force).toBeEnabled();
    await force.click();await ended("stopped");await expect(force).toHaveCount(0);await expect(rows.live).toHaveCount(0);
    for(const again of [false,true]){if(again)await reload();await expect(rows.text).toHaveText("Reading the parser first. Then the lexer.");await expect(rows.answer).toHaveCount(0)}
    await say("Refactor the parser again");await ended("finished");await expect(rows.answer).toHaveText("Refactored it this time.");expect(turns).toBe(2);
  });
});

test("CONV-STOP-01, LEDGER-CONV-106: a Stop whose answer comes after its turn ended leaves no Force stop on the thread's next turn",async({page})=>{
  let turns=0,end=()=>{};
  await onHarness(page,"opencode",v2({...deaf,onPrompt:({sessionID,emit})=>{
    turns++;emit({type:"session.execution.started",data:{sessionID}});started(emit,sessionID,"msg_a"+turns);more(emit,sessionID,turns===1?"Reading the parser first.":"Refactoring it now.","msg_a"+turns);
    if(turns===1)end=()=>emit({type:"session.execution.interrupted",data:{sessionID,reason:"interrupt"}});
  }}),async({thread,open,say,rows,ended,bridge})=>{
    // The relay's answer to the Stop is held until the window has the turn's end.
    const held=bridge.hold(frame=>frame.method==="turn/interrupt");
    await open(thread());await say("Refactor the parser");await expect(rows.text).toHaveText("Reading the parser first.");
    await rows.stop.click();await expect.poll(()=>held.answers.length).toBe(1);expect(held.answers[0].result.unanswered).toBe(true);
    end();await ended("stopped");held.release();
    await say("Refactor the parser again");await expect(rows.text.last()).toHaveText("Refactoring it now.");
    await expect(rows.stop).toHaveAttribute("data-tb-state","stop");await expect(rows.stop).toBeEnabled();await expect(hook(page,"turn.forceStop")).toHaveCount(0);await expect(rows.line.last()).toHaveAttribute("data-tb-state","working");
  });
});

const says=(emit,type,data,sessionID="ses_main")=>emit({type:`session.${type}`,data:{sessionID,...data}});
test("WIRE-OPENCODE-01 a, CONV-STEP-03 e: an OpenCode 2 subagent in the background reads running after its turn and a reload until it is done, and what OpenCode then does is a turn of its own, with its approval",async({page})=>{
  await onHarness(page,"opencode",v2({server:{sessions:{ses_child:{id:"ses_child",parentID:"ses_main"}}},onPrompt:({fake,sessionID,emit,reply})=>{
    fake.active.add("ses_child");says(emit,"tool.input.started",{id:"call_1",name:"subagent"});says(emit,"tool.called",{id:"call_1",input:{description:"Review the parser"}});
    says(emit,"tool.success",{id:"call_1",metadata:{sessionID:"ses_child"},content:[{type:"text",text:"Started."}]});reply("A reviewer is on it.","msg_a1");answer(emit,sessionID,"A reviewer is on it.");
  }}),async({thread,open,say,rows,ended,unfold,reload,stand,card})=>{
    const {fake}=stand,agent=page.locator('[data-tb="turn.item"][data-tb-item-id="call_1"]'),FOUND="The reviewer found two problems.";
    await open(thread());await say("Review the parser");await ended("finished");
    for(const again of [false,true]){if(again)await reload();await unfold(0);await expect(agent).toHaveAttribute("data-tb-state","running")}
    fake.active.delete("ses_child");says(fake.emit,"execution.succeeded",{},"ses_child");await expect(agent).toHaveAttribute("data-tb-state","done");
    fake.active.add("ses_main");fake.messages.push({id:"msg_report",type:"synthetic",text:"<subagent>Two problems.</subagent>"});
    const item={type:"synthetic",delivery:"steer",payload:{text:"<subagent>Two problems.</subagent>"}};says(fake.emit,"inbox.enqueued",{inboxID:"msg_report",item});says(fake.emit,"execution.started");says(fake.emit,"inbox.delivered",{inboxID:"msg_report"});
    more(fake.emit,"ses_main",FOUND,"msg_a2");await expect(rows.text.last()).toHaveText(FOUND);
    fake.emit({type:"permission.asked",data:{id:"per_1",sessionID:"ses_main",action:"shell",resources:["npm test"],save:[],metadata:{command:"npm test"}}});await expect(card.view).toBeVisible();await card.press("Allow once");
    await expect.poll(()=>fake.called("POST /api/session/ses_main/permission/per_1/reply").length).toBe(1);fake.messages.push({id:"msg_a2",type:"assistant",content:[{type:"text",text:FOUND}]});succeeded(fake.emit,"ses_main");
    for(const again of [false,true]){if(again)await reload();await expect(rows.line).toHaveCount(2);await expect(rows.answer).toHaveText(["A reviewer is on it.",FOUND]);await expect(rows.messages).toHaveCount(1);await expect(page.getByText("Two problems.",{exact:true})).toHaveCount(0)}
  });
});

test("CONV-RETRY-01 f, WIRE-OPENCODE-01 f: an OpenCode 2 turn whose connection is away for longer than ten seconds says that Trebell keeps trying, and shows what was said meanwhile once it is back",async({page})=>{
  const ANSWER="The parser handles nested quotes now.",WAITS="Trebell lost its connection to OpenCode and keeps trying.";let away=false;
  const events=({res,emit})=>{if(away)return res.destroy();res.writeHead(200,{"content-type":"text/event-stream"});res.write('data: {"id":"evt_0","type":"server.connected","data":{}}\n\n');listening.add(res);res.on("close",()=>listening.delete(res));void emit},listening=new Set();
  const tell=event=>{for(const res of listening)res.write(`data: ${JSON.stringify({id:"evt_"+Math.random(),created:Date.now(),...event})}\n\n`)};
  // Trebell's tries come three seconds apart; here three tenths of one.
  await onHarness(page,"opencode",v2({timers:{3000:300},server:{heartbeatMs:0,routes:{"GET /api/event":events}},onPrompt:({sessionID,reply})=>{started(tell,sessionID);more(tell,sessionID,"The parser ");reply(ANSWER,"msg_a1")}}),async({thread,open,say,rows,ended,reload,stand})=>{
    await open(thread());await say("Fix the parser");await expect(rows.text).toHaveText("The parser");
    away=true;for(const res of listening)res.destroy();
    await expect(rows.retry).toHaveAttribute("data-tb-state","running",{timeout:20_000});await expect(rows.retry).toContainText(WAITS);await expect(rows.live).toContainText("Waiting for the connection to OpenCode");await expect(rows.text).toHaveText("The parser");await expect(rows.stop).toBeEnabled();
    away=false;await expect(rows.text).toHaveText(ANSWER,{timeout:20_000});tell({type:"session.text.ended",data:{sessionID:"ses_main",assistantMessageID:"msg_a1",ordinal:0,text:ANSWER}});stand.fake.active.delete("ses_main");succeeded(tell,"ses_main");await ended("finished");
    for(const again of [false,true]){if(again)await reload();await expect(rows.answer).toHaveText(ANSWER);await expect(rows.error).toHaveCount(0)}
  });
});
