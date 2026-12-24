import { test, expect } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { readFile, truncate, writeFile } from "node:fs/promises";
import { readFileSync } from "node:fs";
import { basename, join } from "node:path";
import { fileURLToPath } from "node:url";
import { ensureDocumentText } from "../../src/document-text.mjs";
import { claudeResult } from "../../tests/fixtures/scripted-claude-sdk.mjs";
import { onHarness, say as reply, update } from "./harness-page.js";
import { hook } from "./helpers.js";

// What a message to another harness takes with it and what becomes of it when that harness cannot take it, from the composer to the
// harness's own input: each harness is scripted (tests/fixtures/), and what reached it is read from the script.
const PNG=Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==","base64"),MEMO=Buffer.from("ID3 a short spoken memo"),MiB=1024*1024;
const dot={name:"dot.png",mimeType:"image/png",buffer:PNG},memo={name:"memo.mp3",mimeType:"audio/mpeg",buffer:MEMO};
// The uploads go to the page's own server, whose home a relay in that server's process would share.
const uploadsHome=()=>process.env.TREBELL_E2E_HOME||join(process.env.TREBELL_NEXT_E2E_HOME,"server","trebell");
// Antigravity as it says of itself what a message may hold.
const agy=(...replies)=>({serverEnv:{TREBELL_HOME:uploadsHome()},acp:{initialize:{protocolVersion:1,agentInfo:{name:"antigravity-acp",title:"Google Antigravity",version:"1.2.1"},agentCapabilities:{loadSession:true,sessionCapabilities:{list:{},resume:{}},promptCapabilities:{image:true,audio:true,embeddedContext:true}}}},prompts:replies.map(text=>({steps:[reply(text)]}))});
async function attach(page,files){
  await page.locator('[data-tb="composer"] input[type="file"]').setInputFiles(files);
  for(const {name} of files)await expect(hook(page,"composer.chip").filter({hasText:name})).toHaveAttribute("data-tb-state","attached",{timeout:20_000});
}
const promptsOf=async stand=>(await stand.fx.log()).filter(entry=>entry.method==="session/prompt").map(entry=>entry.params.prompt);
const named=(kind,name)=>new RegExp(`^\\[${kind} attachment "\\d{10,}-[0-9a-f]{8}-${name.replace(".","\\.")}" at .+${name.replace(".","\\.")}\\]$`);

test("COMPOSER-ATTACH-01, LEDGER-COMP-60: files sent to Antigravity reach it in the form it takes: a recording as audio after the line that names it, a PNG as an image, a GIF by its saved path",async({page})=>{
  await onHarness(page,"antigravity",agy("The memo says the build is green."),async({thread,open,say,rows,ended,stand})=>{
    await open(thread());await attach(page,[memo,{name:"loop.gif",mimeType:"image/gif",buffer:Buffer.from("GIF89a")},dot]);await say("What is said, and what is in the pictures?");await ended("finished");
    const [prompt]=await promptsOf(stand),at=prompt.findIndex(part=>part.type==="text"&&named("Audio","memo.mp3").test(part.text));
    expect(prompt[0].text).toContain("What is said, and what is in the pictures?");expect(at).toBeGreaterThan(0);expect(prompt[at+1]).toEqual({type:"audio",mimeType:"audio/mpeg",data:MEMO.toString("base64")});
    expect(prompt.filter(part=>part.type==="text"&&named("Image","loop.gif").test(part.text))).toHaveLength(1);
    expect(prompt.filter(part=>part.type==="image")).toEqual([{type:"image",mimeType:"image/png",data:PNG.toString("base64")}]);
    await expect(hook(page,"message.file")).toHaveText(["memo.mp3","loop.gif","dot.png"]);
  });
});

test("CONV-ERROR-01, LEDGER-COMP-61: a message whose picture does not fit in one message to Antigravity says which picture and what to do, sends nothing, and the thread goes on",async({page})=>{
  await onHarness(page,"antigravity",agy("The picture is a single red dot."),async({root,thread,open,say,rows,ended,stand})=>{
    // 36 MiB of sound stands for the recording's upload: as Antigravity takes it, it fills the whole message.
    const big=join(root,"1761500000000-ab12cd34-memo.mp3");await writeFile(big,"");await truncate(big,36*MiB);
    await page.route(/\/api\/attachments\/blob$/,route=>route.request().postDataJSON()?.name==="memo.mp3"?route.fulfill({json:{path:big,name:basename(big),size:36*MiB,mime:"audio/mpeg"}}):route.fallback());
    await open(thread());await attach(page,[memo,dot]);await say("What is said, and does the screenshot match it?");await ended("failed",{timeout:30_000});
    await expect(rows.error).toHaveText('The image "dot.png" does not fit in this message to Antigravity with the other attachments. Send it in a message of its own.');expect(await promptsOf(stand)).toEqual([]);
    await attach(page,[dot]);await say("Then just the screenshot: what is in it?");await ended("finished");await expect(rows.answer).toHaveText("The picture is a single red dot.");
    expect((await promptsOf(stand))[0].filter(part=>part.type==="image")).toHaveLength(1);
  });
});

test("COMPOSER-ATTACH-01, LEDGER-COMP-72: on Antigravity a Word document's text goes with the message after the line that names it, and one that cannot be read goes as its link alone",async({page})=>{
  const DOCX="application/vnd.openxmlformats-officedocument.wordprocessingml.document",report=readFileSync(fileURLToPath(new URL("../../tests/fixtures/documents/report.docx",import.meta.url)));
  // The app's server reads an attached document's text as it checks the message's files.
  const validateAttachments=async({paths})=>({files:await Promise.all(paths.map(async path=>({path,textPath:await ensureDocumentText(path,{home:uploadsHome()})})))});
  await onHarness(page,"antigravity",{...agy("It is Quarterly Harbor Report."),services:{validateAttachments}},async({thread,open,say,ended,stand})=>{
    await open(thread());await attach(page,[{name:"report.docx",mimeType:DOCX,buffer:report},{name:"broken.docx",mimeType:DOCX,buffer:Buffer.from("not a Word document")}]);
    await say("What is the report's first heading?");await ended("finished");await expect(hook(page,"message.file")).toHaveText(["report.docx","broken.docx"]);
    const [prompt]=await promptsOf(stand);
    expect(prompt.filter(part=>part.type==="resource_link").map(part=>part.name.replace(/^\d{10,}-[0-9a-f]{8}-/,""))).toEqual(["report.docx","broken.docx"]);
    const lines=prompt.filter(part=>part.type==="text"&&/^\[File attachment "/.test(part.text));expect(lines).toHaveLength(1);
    const [,saved,text]=/ at (.+report\.docx), readable as text at (.+report\.docx\.txt)\]$/.exec(lines[0].text)??[];expect(text).toBe(saved+".txt");
    const {resource}=prompt[prompt.indexOf(lines[0])+1];expect([resource.mimeType,resource.text.split("\n")[0]]).toEqual(["text/plain","# Quarterly Harbor Report"]);expect(prompt.filter(part=>part.type==="resource")).toHaveLength(1);
  });
});

const answer=(emit,sessionID,text,id="msg_a1")=>{
  emit({type:"session.text.started",data:{sessionID,assistantMessageID:id,ordinal:0}});emit({type:"session.text.delta",data:{sessionID,assistantMessageID:id,ordinal:0,delta:text}});emit({type:"session.execution.succeeded",data:{sessionID}});
};
test("COMPOSER-ATTACH-01, LEDGER-COMP-84: a screenshot sent to an OpenCode 2 thread reaches OpenCode as a file it reads, and OpenCode answers about it",async({page})=>{
  await onHarness(page,"opencode",{version:2,onPrompt:({body,sessionID,emit,reply:keep})=>{if(body.files?.length){keep("A single red dot.");answer(emit,sessionID,"A single red dot.")}}},async({thread,open,say,rows,ended,stand})=>{
    await open(thread());await attach(page,[dot]);await say("What does this screenshot show?");await ended("finished");await expect(rows.answer).toHaveText("A single red dot.");
    const [prompt]=stand.fake.prompts();expect(prompt.files).toHaveLength(1);expect(prompt.files[0].uri).toMatch(/^file:\/\/\/.*dot\.png$/);expect(prompt.files[0].name).toMatch(/dot\.png$/);
    expect(prompt.text).toMatch(/What does this screenshot show\?\n\[Image attachment ".*dot\.png" at .*dot\.png\]$/);
  });
});

const words=text=>({type:"assistant",uuid:randomUUID(),parent_tool_use_id:null,message:{id:"msg-"+randomUUID(),content:[{type:"text",text}]}});
test("COMPOSER-CONTEXT-01, LEDGER-COMP-64: the meter says how full Claude's window is, its latest request's prompt against the window Claude Code reports, as the turn goes on, once Claude compacts and after a reload",async({page})=>{
  const [first,second,compacted]=[Promise.withResolvers(),Promise.withResolvers(),Promise.withResolvers()];
  const asked=(emit,id,input,created,read)=>emit({type:"stream_event",parent_tool_use_id:null,event:{type:"message_start",message:{id,usage:{input_tokens:input,cache_creation_input_tokens:created,cache_read_input_tokens:read,output_tokens:1}}}});
  const status=(emit,fields)=>emit({type:"system",session_id:"s",uuid:randomUUID(),...fields});
  await onHarness(page,"claude",{control:{getContextUsage:()=>({rawMaxTokens:200_000,maxTokens:200_000,totalTokens:20_000,percentage:10,isAutoCompactEnabled:true})},turn:async({message,index,emit})=>{
    if(index===0){
      asked(emit,"one",1200,2800,120_000);emit({...words("Reading the repository."),message:{id:"one",content:[{type:"text",text:"Reading the repository."}]}});await first.promise;
      asked(emit,"two",400,0,149_600);await second.promise;emit(words("Three packages."));emit(claudeResult(message,{usage:{input_tokens:1600,cache_creation_input_tokens:2800,cache_read_input_tokens:269_600,output_tokens:420}}));return;
    }
    status(emit,{subtype:"status",status:"compacting"});status(emit,{subtype:"status",status:null,compact_result:"success"});status(emit,{subtype:"compact_boundary",compact_metadata:{trigger:"auto",pre_tokens:150_000,post_tokens:30_000}});await compacted.promise;
    asked(emit,"three",500,31_500,0);emit(words("Summarized."));emit(claudeResult(message,{usage:{input_tokens:500,cache_creation_input_tokens:31_500,cache_read_input_tokens:0,output_tokens:60}}));
  }},async({thread,open,say,ended,reload})=>{
    const meter=hook(page,"composer.context");await open(thread());await expect(meter).toHaveAttribute("data-tb-state","empty");
    await say("Tour the repository");await expect(meter).toHaveAttribute("data-tb-share","62");await expect(meter).toHaveAttribute("title",/^124k of 200k tokens in the last request/);
    first.resolve();await expect(meter).toHaveAttribute("data-tb-share","75");second.resolve();await ended("finished");await expect(meter).toHaveAttribute("data-tb-share","75");await expect(meter).toContainText("75%");
    await say("Summarize the parser");await expect(meter).toHaveAttribute("data-tb-share","15");compacted.resolve();await ended("finished");await expect(meter).toHaveAttribute("data-tb-share","16");
    await reload();await expect(meter).toHaveAttribute("data-tb-share","16");
  });
});

test("CONV-MSG-01, COMPOSER-QUEUE-01, LEDGER-COMP-65: a queued message sent now that Claude Code had not taken in when Stop came says it was not sent, also after a reload, and is back in the composer",async({page})=>{
  const NOT_SENT="Not sent: Claude Code had not taken this message in when the turn was stopped.",TEXT="After that, say ONE-DONE.";
  await onHarness(page,"claude",{turn:({message,emit,signal})=>{
    // Claude Code takes nothing in while its command runs.
    if(message.priority==="now")return;
    emit({type:"assistant",uuid:randomUUID(),parent_tool_use_id:null,message:{id:"msg-slow",content:[{type:"tool_use",id:"slow",name:"Bash",input:{command:"node slow.js",description:"Run slow.js"}}]}});
    return new Promise(resolve=>signal.addEventListener("abort",resolve,{once:true}));
  }},async({thread,open,say,rows,ended,reload})=>{
    await open(thread());await say("Run node slow.js");await expect(rows.steps).toHaveAttribute("data-tb-state","running");
    await rows.input.fill(TEXT);await expect(rows.send).toHaveAttribute("data-tb-mode","queue");await rows.input.press("Enter");
    const queued=hook(page,"queue.item");await expect(queued).toContainText(TEXT);await hook(queued,"queue.sendNow").click();await expect(queued).toHaveCount(0);
    const message=rows.messages.filter({hasText:TEXT});await expect(message).toHaveAttribute("data-tb-state","steered");
    await rows.stop.click();await ended("stopped");await expect(message).toHaveAttribute("data-tb-state","notSent");await expect(hook(message,"message.notSent")).toHaveText(NOT_SENT);await expect(rows.input).toHaveValue(TEXT);
    await reload();await expect(hook(message,"message.notSent")).toHaveText(NOT_SENT);await expect(message).toHaveCount(1);
  });
});

// What a harness says of a conversation it does not have, and of a session it cannot start.
const LOST={code:-32603,message:"Internal error",data:{message:'Session "gone" not found'}},FULL={code:-32603,message:"Internal error",data:{message:"No space left on device"}};
const HANDED_OVER="Cursor no longer had this conversation, so it continues in a new session with the earlier messages handed over.";
async function change(stand,errors,delays={}){const at=join(stand.fx.root,"scenario.json");await writeFile(at,JSON.stringify({...JSON.parse(await readFile(at,"utf8")),errors,delays}))}
test("COMPOSER-SENT-01, LEDGER-COMP-87: a message whose new session cannot start says why beside the composer that kept it, never on the turn before, and goes once the session can start",async({page})=>{
  await onHarness(page,"cursor",{modeArgs:true,acp:{live:true},prompts:[{steps:[update({sessionUpdate:"tool_call",toolCallId:"read",title:"Read notes.md",kind:"read",status:"completed"}),reply("Noted: HERON.")]},{steps:[reply("PELICAN and HERON.")]}]},async({thread,store,open,say,rows,ended,stand,turns,sent})=>{
    const id=thread("Notes",{session:"gone"}),turn=store.addTurn(id,{inputText:"Remember PELICAN",items:[{type:"agentMessage",id:"a",text:"REMEMBERED"}]});store.finishTurn(id,turn.id);
    await open(id);await say("Also remember HERON.");await ended("finished");
    // Another access level starts Cursor again, without the conversation this time.
    await change(stand,{"session/load":LOST,"session/new":FULL});await hook(page,"composer.access").click();await page.locator('[data-tb="composer.access.option"][data-tb-access="read-only"]').click();
    await say("Which words did I ask you to remember?");
    await expect(rows.note).toHaveText("Your message was not sent. No space left on device");await expect(rows.input).toHaveValue("Which words did I ask you to remember?");
    await expect(rows.messages).toHaveText(["Remember PELICAN","Also remember HERON."]);await expect(rows.error).toHaveCount(0);await expect(rows.line.last()).toHaveAttribute("data-tb-outcome","finished");
    expect([turns(id).length,(await sent()).length]).toEqual([2,1]);
    await change(stand,{"session/load":LOST});await say("Which words did I ask you to remember?");await ended("finished");await expect(rows.note).toHaveCount(0);await expect(rows.input).toHaveValue("");
    await expect(rows.answer.last()).toHaveText("PELICAN and HERON.");await expect(rows.notice).toHaveText(HANDED_OVER);
  });
});

test("COMPOSER-QUEUE-01, LEDGER-COMP-87: a queued message whose session cannot start stays in the queue and says why, never on the turn before, and Send now sends it once the session can start",async({page})=>{
  await onHarness(page,"cursor",{modeArgs:true,acp:{live:true},prompts:[{steps:[reply("First answer."),{waitForRelease:true}]},{steps:[reply("Second answer.")]}]},async({thread,open,say,rows,ended,release,reload,stand,turns,sent})=>{
    const id=thread();await open(id);await say("First question");await expect(rows.text).toHaveText("First answer.");
    await hook(page,"composer.access").click();await page.locator('[data-tb="composer.access.option"][data-tb-access="read-only"]').click();
    await rows.input.fill("Then this");await rows.input.press("Enter");const queued=hook(page,"queue.item");await expect(queued).toContainText("Then this");
    await change(stand,{"session/load":LOST,"session/new":FULL});await release();
    const queue=hook(page,"queue"),why=hook(queue,"queue.notSent");
    await expect(why).toHaveText("Not sent. No space left on device");await expect(queue).toHaveAttribute("data-tb-state","waiting");await expect(queued).toHaveCount(1);await expect(rows.error).toHaveCount(0);await expect(rows.line).toHaveCount(1);await ended("finished");
    expect([turns(id).length,(await sent()).length]).toEqual([1,1]);
    // It says so in a window that opens later too, and once, not twice, when the person tries again before there is room.
    const tries=async()=>(await stand.fx.log()).filter(entry=>entry.method==="session/new").length,before=await tries();
    await reload();await expect(why).toHaveText("Not sent. No space left on device");await hook(queued,"queue.sendNow").click();await expect.poll(tries).toBe(before+1);await expect(queued).toHaveAttribute("data-tb-state","waiting");
    await expect(why).toHaveText("Not sent. No space left on device");await expect(queued).toHaveCount(1);
    await change(stand,{"session/load":LOST});await hook(queued,"queue.sendNow").click();await expect(rows.answer.last()).toHaveText("Second answer.");
    await expect(hook(page,"queue")).toHaveCount(0);await expect(rows.notice).toHaveText(HANDED_OVER);expect([turns(id).length,(await sent()).length]).toEqual([2,2]);
  });
});

test("CONV-LIVE-01, COMPOSER-SENT-01, LEDGER-COMP-88, LEDGER-COMP-74: a message waits for its harness's new session for as long as it takes, saying what the harness does, never called not sent, and goes once",async({page})=>{
  await page.clock.install();
  await onHarness(page,"cursor",{acp:{live:true,errors:{"session/load":LOST},delays:{"session/new":6_000}},prompts:[{steps:[reply("You asked me to remember PELICAN.")]},{steps:[reply("Again.")]}]},async({thread,store,open,say,rows,ended,stand,sent})=>{
    const id=thread("Slow start",{session:"gone"}),turn=store.addTurn(id,{inputText:"Remember PELICAN",items:[{type:"agentMessage",id:"a",text:"REMEMBERED"}]});store.finishTurn(id,turn.id);
    const ASK="What word did I ask you to remember?",line=rows.line.last(),asked=rows.messages.filter({hasText:ASK});await open(id);await say(ASK);await expect(line).toContainText("Starting a new session");
    // The window's own clock passes the ten minutes the classic one gave such a send.
    for(const wait of ["01:01","10:01"]){
      await page.clock.fastForward(wait);
      await expect(line).toHaveAttribute("data-tb-state","preparing");await expect(line).toContainText("Starting a new session");await expect(rows.note).toHaveCount(0);await expect(rows.input).toHaveValue("");await expect(asked).toHaveCount(1);
    }
    expect(await sent()).toEqual([]);await ended("finished",{timeout:30_000});await expect(rows.answer.last()).toHaveText("You asked me to remember PELICAN.");await expect(asked).toHaveCount(1);await expect(rows.notice).toHaveText(HANDED_OVER);
    // A harness that runs starts nothing: the line never names a start.
    const lines=await page.evaluateHandle(()=>{const seen=[];new MutationObserver(()=>{for(const line of document.querySelectorAll('[data-tb="turn.working"]'))seen.push(line.textContent)}).observe(document.body,{subtree:true,childList:true,characterData:true});return seen});
    await say("And again?");await ended("finished");expect((await lines.evaluate(seen=>seen)).filter(text=>/Cursor(?! *,|$)|new session|Loading the conversation/.test(text.replace(/Cursor, .*$/,"")))).toEqual([]);expect(await sent()).toHaveLength(2);
  });
});

for(const again of [false,true])test(`CONV-STOP-01, WIRE-SUBMIT-03, LEDGER-COMP-74: Stop while a message waits for its harness to ${again?"start again after it was let go":"start"} ends the message before it runs and gives it back, and the harness that started then takes it`,async({page})=>{
  test.setTimeout(90_000);
  await onHarness(page,"grok",{acp:{live:true,delays:again?{}:{initialize:3_000}},serverEnv:{TREBELL_AGENT_SESSION_IDLE_MS:"2000",TREBELL_AGENT_SESSION_SWEEP_MS:"100"},prompts:[{steps:[reply("Ran it.")]},{steps:[reply("Ran it again.")]}]},async({thread,open,say,rows,ended,stand,turns,sent})=>{
    const id=thread("Idle",{session:"kept"});await open(id);
    if(again){
      await say("First message");await ended("finished");
      // Left alone, Trebell lets the harness go. The next message starts it again.
      await page.waitForTimeout(3_000);await change(stand,{},{initialize:3_000});
    }
    const before=turns(id).length;await say("Do not run this yet");await expect(rows.line.last()).toContainText("Connecting to Grok Build");await expect(rows.messages).toHaveCount(before+1);
    await rows.stop.click();await expect(rows.input).toHaveValue("Do not run this yet");await expect(rows.messages).toHaveCount(before);await expect(rows.note).toHaveText("Your message was not sent. Stop was pressed before the turn started.");await expect(rows.stop).toHaveCount(0);
    await expect.poll(async()=>(await stand.fx.log()).filter(entry=>entry.method==="session/resume").length,{timeout:15_000}).toBe(before+1);await page.waitForTimeout(300);
    expect([turns(id).length,(await sent()).length]).toEqual([before,before]);await expect(rows.input).toHaveValue("Do not run this yet");
    await rows.input.press("Enter");await expect.poll(()=>turns(id).length).toBe(before+1);await ended("finished");await expect(rows.note).toHaveCount(0);await expect(rows.input).toHaveValue("");expect((await sent()).at(-1)).toContain("Do not run this yet");
    expect((await stand.fx.log()).filter(entry=>entry.method==="initialize")).toHaveLength(before+1);
  });
});

test("COMPOSER-SENT-01, LEDGER-COMP-83: a message sent while OpenCode still runs a turn Trebell stopped following is not sent, its draft kept beside why, and that run is stopped; sent again it has only its own answer",async({page})=>{
  test.setTimeout(120_000);
  const STILL="OpenCode was still running the turn Trebell stopped following, so Trebell stopped that run. Send the message again in a moment.";let failing=true;
  const routes={"GET /api/session/active":({send,active})=>failing?send(500,{_tag:"UnknownError",message:"Internal error"}):send(200,{data:Object.fromEntries([...active].map(id=>[id,{type:"running"}]))}),
    "POST /api/session/ses_main/interrupt":({send,active,emit})=>{
      if(failing)return send(500,{_tag:"UnknownError",message:"Internal error"});const running=active.has("ses_main");
      if(running){emit({type:"session.text.delta",data:{sessionID:"ses_main",assistantMessageID:"msg_a1",ordinal:0,delta:" The old run's words."}});emit({type:"session.execution.interrupted",data:{sessionID:"ses_main",reason:"interrupt"}})}
      return send(200,{data:{interrupted:running}});
    }};
  await onHarness(page,"opencode",{version:2,server:{heartbeatMs:0,routes},onPrompt:async({body,sessionID,emit,reply:keep,fake})=>{
    if(/again/.test(body.text)){keep("The parser handles nested quotes now.","msg_a2");answer(emit,sessionID,"The parser handles nested quotes now.","msg_a2");return}
    emit({type:"session.text.started",data:{sessionID,assistantMessageID:"msg_a1",ordinal:0}});emit({type:"session.text.delta",data:{sessionID,assistantMessageID:"msg_a1",ordinal:0,delta:"Looking at the parser."}});
    await expect(page.locator("[data-tb-phase]").filter({hasText:"Looking at the parser."})).toBeVisible();fake.dropStreams();
  }},async({thread,open,say,rows,ended,stand,turns})=>{
    const id=thread(),{fake}=stand;await open(id);await say("Fix the parser");await ended("failed",{timeout:60_000});await expect(rows.error).toContainText("did not say whether it still runs the turn");
    failing=false;await say("Fix the parser again");await expect(rows.note).toHaveText(`Your message was not sent. ${STILL}`,{timeout:20_000});await expect(rows.input).toHaveValue("Fix the parser again");
    await expect(rows.messages).toHaveText(["Fix the parser"]);await expect(rows.error).toHaveCount(1);expect([turns(id).length,fake.prompts().length,fake.active.has("ses_main")]).toEqual([1,1,false]);
    await rows.input.press("Enter");await expect(rows.line).toHaveCount(2);await ended("finished");await expect(rows.answer).toHaveText("The parser handles nested quotes now.");await expect(page.getByText("The old run's words.")).toHaveCount(0);expect(fake.prompts()).toHaveLength(2);
  });
});

test("COMPOSER-SLASH-01, COMPOSER-HARNESS-01, LEDGER-COMP-82: an OpenCode thread answers while OpenCode's command list is still coming, and the / menu offers its commands once it lists them",async({page})=>{
  const listed=Promise.withResolvers();
  await onHarness(page,"opencode",{version:2,server:{routes:{"GET /api/command":async({send})=>send(200,{data:await listed.promise})}},onPrompt:({sessionID,emit,reply:keep})=>{keep("Hello.");answer(emit,sessionID,"Hello.")}},async({thread,open,say,rows,ended,stand})=>{
    await open(thread());await say("Say hello");await ended("finished");await expect(rows.answer).toHaveText("Hello.");expect(stand.fake.called("GET /api/command")).toHaveLength(1);
    const lint=page.locator('[data-tb="composer.menu.item"][data-tb-command="lint-fix"]');
    await rows.input.focus();await page.keyboard.type("/");await expect(hook(page,"composer.menu.item").first()).toBeVisible();await expect(lint).toHaveCount(0);
    listed.resolve([{name:"lint-fix",description:"Fix the lint errors in the changed files"}]);await expect(lint).toBeVisible();await expect(lint).toContainText("Fix the lint errors in the changed files");
    await page.keyboard.type("lint");await page.keyboard.press("Enter");await expect(rows.input).toHaveValue("/lint-fix ");
  });
});
