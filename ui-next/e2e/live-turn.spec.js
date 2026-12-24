import { test, expect } from "@playwright/test";
import { writeFile } from "node:fs/promises";
import { join } from "node:path";
import { runCall } from "../../ui/e2e/relay-history-harness.js";
import { hook } from "./helpers.js";
import { bridgeToRelay, gate, NATIVE_CATALOG, readFileCall, routeNativeModels, startScriptedRelay, streamText } from "./relay-bridge.js";

// The new UI's first live Trebell Native turns (U1-11): the app at /next/thread/<id> on Trebell's real relay, Trebell Native's provider
// scripted call by call (relay-bridge.js). The composer's send goes as one trebell/turn/submit (WIRE-SUBMIT-01), its steps and the turn's
// phases show on the working line and the live tool line (CONV-LIVE-01, CONV-LIVE-02), and the turn's text, its tool and its reply stream
// in order (CONV-ROWS-01 a, CONV-LIVE-03 a); a socket that drops mid-turn reads the thread again and goes on with every character once
// (WIRE-RESYNC-02 a, CONV-SYNC-02 a); a running thread opened again from the list, also after a reload, shows its turn in order
// (CONV-SYNC-03 a, WIRE-RESUME-01 a); Stop cancels a send on its way or stops the running turn (CONV-STOP-01, WIRE-SUBMIT-03), whose
// cut-off text is never its answer; and a thread reads as it did live after a reload and after Trebell restarts. The first test keeps
// screenshots of the turn as it goes in its output folder.

const COMMENTARY=["I'll read ","the parser ","first."];
const ANSWER=["The parser counts offsets ","from the start of the file, ","so a column is the number of characters ","since the last line break."];
const PARSER="export const offset=0;\n";
/** Text as the conversation draws it: a paragraph ends without the space a piece left at its end. */
const said=(...pieces)=>pieces.flat().join("").trim();

const input=page=>hook(page,"composer.input");
const sendButton=page=>hook(page,"composer.send");
const items=(page,turnId)=>page.locator(`[data-tb="turn.item"][data-tb-turn-id="${turnId}"]`);
/** The kinds of a turn's items in the order they are drawn: its message, its text, its steps. */
const kindsOf=(page,turnId)=>items(page,turnId).evaluateAll(rows=>rows.map(row=>row.getAttribute("data-tb-kind")));
/** The text of a turn's last text segment as drawn. */
const lastText=(page,turnId)=>page.locator(`[data-tb="turn.item"][data-tb-turn-id="${turnId}"][data-tb-kind="textSegment"]`).last().evaluate(row=>row.textContent.trim()).catch(()=>"");
/** The id of the newest turn drawn, from its message's row. */
const newestTurn=page=>page.locator('[data-tb="turn.item"][data-tb-kind="userMessage"][data-tb-state="sent"]').last().getAttribute("data-tb-turn-id");
const workingLine=(page,turnId)=>page.locator(`[data-tb="turn.working"][data-tb-turn-id="${turnId}"]`);

async function seedProject(harness){
  await writeFile(join(harness.repo,"parser.mjs"),PARSER,"utf8");
}

/** Opens a thread's address with the page's socket on the relay and Trebell Native's model list, and waits for the socket and its rows. */
async function openThread(page,harness,threadId){
  const bridge=await bridgeToRelay(page,harness);
  await routeNativeModels(page);
  await page.goto(`/next/thread/${encodeURIComponent(threadId)}`);
  await expect(hook(page,"layout.shell")).toHaveAttribute("data-tb-connection","ready");
  await expect(hook(page,"thread")).toHaveAttribute("data-tb-thread-id",threadId);
  return bridge;
}

/** Types a message and sends it with Enter, once Send is ready. */
async function send(page,text){
  await input(page).fill(text);
  await expect(sendButton(page)).toHaveAttribute("data-tb-state","ready");
  await input(page).press("Enter");
}

/** Keeps, in the page, each state the newest working line and live tool line took, in order. */
const watchLines=page=>page.evaluate(()=>{
  window.__tbLines={working:[],live:[]};
  const note=()=>{
    for(const [name,list] of [["turn.working",window.__tbLines.working],["turn.live",window.__tbLines.live]]){
      const element=[...document.querySelectorAll(`[data-tb="${name}"]`)].at(-1);
      if(!element)continue;
      const step=element.getAttribute("data-tb-step");
      const state=element.getAttribute("data-tb-state")+(step?":"+step:"");
      if(list.at(-1)!==state)list.push(state);
    }
  };
  new MutationObserver(note).observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:["data-tb-state","data-tb-step"]});
});

test("U1-11's first live Trebell Native turn: the send is one trebell/turn/submit, its steps and phases show on the working line and the live tool line, and its commentary, its read and its reply stream in that order, each as it happens",async({page},testInfo)=>{
  const {harness,script}=await startScriptedRelay();
  try{
    await seedProject(harness);
    const thread=harness.seedThread("Fix the parser's offsets",[{user:"Where does the parser keep its offsets?",items:[{type:"agentMessage",id:"assistant-seed",text:"In parser.mjs, as one exported constant."}]}]);
    const commented=gate(),answering=gate();
    script.push(
      async(request,hook)=>{await streamText(hook,COMMENTARY);await commented.at(request);hook({type:"tool_call"});return {text:COMMENTARY.join(""),toolCalls:[readFileCall("call_parser","parser.mjs")]}},
      async(request,hook)=>{await streamText(hook,ANSWER.slice(0,2),400);await answering.at(request);await streamText(hook,ANSWER.slice(2),400);return {text:ANSWER.join("")}},
    );
    const bridge=await openThread(page,harness,thread.id);
    // The thread's stored turn, read as the thread opened.
    await expect(page.locator('[data-tb="turn.item"][data-tb-kind="userMessage"]')).toHaveCount(1);
    const seeded=await newestTurn(page);
    expect(seeded).not.toBe(null);
    await watchLines(page);
    await send(page,"How does the parser count offsets?");
    // The message shows at once, before the server answers, with its working line.
    await expect(page.locator('[data-tb="turn.item"][data-tb-kind="userMessage"]')).toHaveCount(2);
    await page.screenshot({path:testInfo.outputPath("01-sent.png")});
    await expect.poll(()=>newestTurn(page),{message:"the turn starts"}).not.toBe(seeded);
    const turnId=await newestTurn(page);
    await commented.reached;
    await expect.poll(()=>lastText(page,turnId)).toBe(said(COMMENTARY));
    await expect(hook(page,"turn.live")).toHaveAttribute("data-tb-state","answering");
    await page.screenshot({path:testInfo.outputPath("02-commentary.png")});
    commented.go();
    // The reply's first half has come and the call waits: the reply grows in its own row, after the read, while the turn works.
    await expect.poll(()=>lastText(page,turnId),{timeout:15_000}).toBe(said(ANSWER.slice(0,2)));
    expect(await kindsOf(page,turnId)).toEqual(["userMessage","textSegment","dynamicToolCall","textSegment"]);
    await expect(workingLine(page,turnId)).toHaveAttribute("data-tb-state","working");
    await expect(hook(page,"turn.live")).toHaveAttribute("data-tb-state","answering");
    await page.screenshot({path:testInfo.outputPath("03-reply-streaming.png")});
    answering.go();
    // The rest streams in, a piece at a time: the reply grows before the turn ends.
    const lengths=[];
    await expect.poll(async()=>{const text=await lastText(page,turnId);if(lengths.at(-1)!==text.length)lengths.push(text.length);return text},{timeout:20_000,intervals:[100]}).toBe(said(ANSWER));
    expect(lengths.length,`the reply grew in steps: ${lengths.join(", ")}`).toBeGreaterThanOrEqual(2);
    await expect(workingLine(page,turnId)).toHaveAttribute("data-tb-state","ended");
    await expect(hook(page,"turn.live")).toHaveCount(0);
    // The turn folds as it ends, keeping its message and its answer in view; opened, its work is the same rows in the same order.
    await expect.poll(()=>kindsOf(page,turnId)).toEqual(["userMessage","textSegment"]);
    await page.screenshot({path:testInfo.outputPath("04-turn-ended.png")});
    await workingLine(page,turnId).click();
    await expect.poll(()=>kindsOf(page,turnId),{message:"the same rows in the same order at the end"}).toEqual(["userMessage","textSegment","dynamicToolCall","textSegment"]);
    await page.screenshot({path:testInfo.outputPath("05-turn-opened.png")});
    // One submit, Trebell Native's, to the thread, with the model the list offers.
    const submits=bridge.sent("trebell/turn/submit");
    expect(submits).toHaveLength(1);
    expect(submits[0].params).toMatchObject({target:{threadId:thread.id},harness:"native",model:"gpt-5.6",followUp:null,draft:{text:"How does the parser count offsets?",attachments:[],contextChips:[]}});
    expect(submits[0].params.clientMessageId).toMatch(/^c-[0-9a-f-]{36}$/);
    // The working line named the send's steps, then the turn's work; the live tool line the call, its answer and the read.
    const lines=await page.evaluate(()=>window.__tbLines);
    // The newest line was the stored turn's fold line until the press.
    const pressed=lines.working.slice(lines.working.findIndex(state=>state!=="ended"));
    const seen=`the working line from the press: ${pressed.join(", ")}`;
    expect(pressed[0],seen).toMatch(/^(sending|preparing)/);
    expect(pressed.filter(state=>state.startsWith("preparing:")).length,seen).toBeGreaterThan(0);
    for(const state of pressed.filter(state=>state.startsWith("preparing:")))expect(["preparing:checkpoint","preparing:context","preparing:turn"],seen).toContain(state);
    expect(pressed,seen).toContain("working");
    expect(pressed.at(-1),seen).toBe("ended");
    expect(pressed.indexOf("working"),seen).toBeGreaterThan(pressed.findLastIndex(state=>state.startsWith("preparing:")));
    expect(lines.live,`the live tool line: ${lines.live.join(", ")}`).toEqual(expect.arrayContaining(["call","answering"]));
  }finally{await harness.close()}
});

test("WIRE-RESYNC-02 a, CONV-SYNC-02 a: a socket that drops mid-turn connects again, reads the thread, and the reply on screen ends as the server's, every character once",async({page})=>{
  const {harness,script}=await startScriptedRelay();
  try{
    await seedProject(harness);
    const thread=harness.seedThread("Fix the parser's offsets",[]);
    const whileDown=gate(),afterReconnect=gate();
    script.push(async(request,hook)=>{
      await streamText(hook,ANSWER.slice(0,1));
      await whileDown.at(request);
      await streamText(hook,ANSWER.slice(1,3),150);
      await afterReconnect.at(request);
      await streamText(hook,ANSWER.slice(3),150);
      return {text:ANSWER.join("")};
    });
    const bridge=await openThread(page,harness,thread.id);
    await send(page,"How does the parser count offsets?");
    await expect.poll(()=>newestTurn(page)).not.toBe(null);
    const turnId=await newestTurn(page);
    await expect.poll(()=>lastText(page,turnId)).toBe(said(ANSWER[0]));
    const before=await page.locator(`[data-tb="turn.item"][data-tb-turn-id="${turnId}"]`).evaluateAll(rows=>rows.map(row=>row.getAttribute("data-tb-row-id")));
    await bridge.drop();
    await expect(hook(page,"layout.shell")).not.toHaveAttribute("data-tb-connection","ready");
    // The model goes on while the window is away.
    whileDown.go();
    await expect(hook(page,"layout.shell")).toHaveAttribute("data-tb-connection","ready",{timeout:15_000});
    expect(bridge.links.length,"a socket of its own after the reconnect").toBe(2);
    await expect.poll(()=>lastText(page,turnId),{timeout:15_000}).toBe(said(ANSWER.slice(0,3)));
    afterReconnect.go();
    await expect.poll(()=>lastText(page,turnId),{timeout:20_000}).toBe(said(ANSWER));
    await expect(workingLine(page,turnId)).toHaveAttribute("data-tb-state","ended");
    expect(await lastText(page,turnId),"every character once").toBe(said(ANSWER));
    // The rows shown before the drop keep their keys through it.
    const after=await page.locator(`[data-tb="turn.item"][data-tb-turn-id="${turnId}"]`).evaluateAll(rows=>rows.map(row=>row.getAttribute("data-tb-row-id")));
    for(const key of before)expect(after).toContain(key);
    // The reconnect read the shown thread again before it applied anything new.
    const second=bridge.links[1].sent.map(message=>message.method).filter(method=>method&&!["initialize","trebell/hello","initialized"].includes(method));
    expect(second[0]).toBe("thread/resume");
  }finally{await harness.close()}
});

test("CONV-SYNC-03 a, WIRE-RESUME-01 a: a thread whose turn runs, opened again from the list after another thread and after a reload, shows its turn in order and then every later character once",async({page})=>{
  const {harness,script}=await startScriptedRelay();
  try{
    await seedProject(harness);
    const running=harness.seedThread("Fix the parser's offsets",[]);
    const other=harness.seedThread("Write the changelog",[{user:"List the changes",items:[{type:"agentMessage",id:"assistant-seed",text:"Offsets and tabs."}]}]);
    const answering=gate();
    script.push(
      async(_request,hook)=>{await streamText(hook,COMMENTARY);hook({type:"tool_call"});return {text:COMMENTARY.join(""),toolCalls:[readFileCall("call_parser","parser.mjs")]}},
      async(request,hook)=>{await streamText(hook,ANSWER.slice(0,2));await answering.at(request);await streamText(hook,ANSWER.slice(2));return {text:ANSWER.join("")}},
    );
    await openThread(page,harness,running.id);
    await send(page,"How does the parser count offsets?");
    await expect.poll(()=>newestTurn(page)).not.toBe(null);
    const turnId=await newestTurn(page);
    await expect.poll(()=>lastText(page,turnId),{timeout:15_000}).toBe(said(ANSWER.slice(0,2)));
    const row=id=>page.locator(`[data-tb="sidebar.row"][data-tb-thread-id="${id}"]`);
    const expectRunningTurn=async()=>{
      await expect.poll(()=>kindsOf(page,turnId),{timeout:15_000}).toEqual(["userMessage","textSegment","dynamicToolCall","textSegment"]);
      expect(await lastText(page,turnId)).toBe(said(ANSWER.slice(0,2)));
      await expect(workingLine(page,turnId)).toHaveAttribute("data-tb-state","working");
      await expect(hook(page,"turn.live")).toBeVisible();
    };
    // Another thread, then back from the list.
    await row(other.id).click();
    await expect(hook(page,"thread")).toHaveAttribute("data-tb-thread-id",other.id);
    await expect(items(page,turnId)).toHaveCount(0);
    await row(running.id).click();
    await expect(hook(page,"thread")).toHaveAttribute("data-tb-thread-id",running.id);
    await expectRunningTurn();
    // A reload on Home, and the thread opened from the list: the window holds nothing of it, and its resume gives the running turn.
    await page.goto("/next/");
    await expect(hook(page,"layout.shell")).toHaveAttribute("data-tb-connection","ready");
    await row(running.id).click();
    await expect(page).toHaveURL(new RegExp(`/next/thread/${running.id}$`));
    await expectRunningTurn();
    answering.go();
    await expect.poll(()=>lastText(page,turnId),{timeout:20_000}).toBe(said(ANSWER));
    await expect(workingLine(page,turnId)).toHaveAttribute("data-tb-state","ended");
    await expect.poll(()=>kindsOf(page,turnId),{message:"the turn folds as it ends"}).toEqual(["userMessage","textSegment"]);
    await workingLine(page,turnId).click();
    await expect.poll(()=>kindsOf(page,turnId)).toEqual(["userMessage","textSegment","dynamicToolCall","textSegment"]);
  }finally{await harness.close()}
});

test("CONV-STOP-01 a and c, WIRE-SUBMIT-03 a: Stop while the send's checkpoint runs sends one trebell/submission/cancel, no turn starts and the draft is back with the server's words; Stop of the running turn sends one turn/interrupt and the turn ends stopped",async({page})=>{
  const checkpoint=gate();
  const {harness,script}=await startScriptedRelay({submit:{checkpoint:async({threadId})=>{await checkpoint.at(null);return {id:"relay-checkpoint-"+Date.now(),threadId:threadId||null}}}});
  try{
    await seedProject(harness);
    const thread=harness.seedThread("Fix the parser's offsets",[]);
    const bridge=await openThread(page,harness,thread.id);
    await send(page,"Fix the offsets");
    await expect(page.locator('[data-tb="turn.working"][data-tb-state="preparing"][data-tb-step="checkpoint"]')).toBeVisible();
    await checkpoint.reached;
    const stop=hook(page,"turn.stop");
    await expect(stop).toHaveAttribute("data-tb-state","stop");
    await stop.dblclick();
    await expect.poll(()=>bridge.sent("trebell/submission/cancel").length).toBe(1);
    await expect(input(page)).toHaveValue("Fix the offsets");
    await expect(page.locator('[data-tb="composer.note"][data-tb-kind="not-sent"]')).toContainText("Your message was not sent.");
    await expect(page.locator('[data-tb="turn.item"][data-tb-kind="userMessage"]')).toHaveCount(0);
    checkpoint.go();
    expect(harness.providerCalls(),"no turn started").toBe(0);
    expect(bridge.sent("trebell/submission/cancel")).toHaveLength(1);
    // The draft sent again; its turn waits on the model until the Stop aborts the call.
    const stopped=gate();
    script.push(async(request,hook)=>{await streamText(hook,ANSWER.slice(0,1));await stopped.at(request);return {text:ANSWER.join("")}});
    await expect(sendButton(page)).toHaveAttribute("data-tb-state","ready");
    await input(page).press("Enter");
    await expect.poll(()=>newestTurn(page)).not.toBe(null);
    const turnId=await newestTurn(page);
    await expect.poll(()=>lastText(page,turnId)).toBe(said(ANSWER[0]));
    await stopped.reached;
    await expect(hook(page,"turn.stop")).toHaveAttribute("data-tb-state","stop");
    await hook(page,"turn.stop").dblclick();
    await expect(workingLine(page,turnId)).toHaveAttribute("data-tb-state","ended",{timeout:20_000});
    expect(bridge.sent("turn/interrupt").map(message=>message.params)).toEqual([{threadId:thread.id,turnId}]);
    await expect(workingLine(page,turnId)).toHaveAttribute("data-tb-outcome","stopped");
    // Text a Stop cut off stays where it was, and the composer is ready again: to carry the turn on, or to send what is typed.
    expect(await lastText(page,turnId)).toBe(said(ANSWER[0]));
    await expect(page.locator('[data-tb="turn.continue"]')).toHaveText("Continue");await page.locator('[data-tb="composer.input"]').fill("Another way, please");
    await expect(sendButton(page)).toHaveAttribute("data-tb-state","ready");await expect(page.locator('[data-tb="turn.continue"]')).toHaveCount(0);
  }finally{await harness.close()}
});

test("CONV-STOP-01 f: text a Stop cut off stays as commentary and never stands as the answer: the turn reads stopped with no reply to copy and no error, also after a reload",async({page})=>{
  const {harness,script}=await startScriptedRelay();
  try{
    await seedProject(harness);
    const thread=harness.seedThread("Fix the parser's offsets",[]);
    const streaming=gate();
    script.push(async(request,hook)=>{await streamText(hook,ANSWER.slice(0,2));await streaming.at(request);return {text:ANSWER.join("")}});
    await openThread(page,harness,thread.id);
    await send(page,"How does the parser count offsets?");
    await streaming.reached;
    const turnId=await newestTurn(page);
    await expect.poll(()=>lastText(page,turnId)).toBe(said(ANSWER.slice(0,2)));
    await hook(page,"turn.stop").click();
    const cut=items(page,turnId).filter({hasText:said(ANSWER.slice(0,2))});
    for(const reloaded of [false,true]){
      if(reloaded)await page.reload();
      await expect(workingLine(page,turnId)).toHaveAttribute("data-tb-outcome","stopped",{timeout:20_000});
      await expect(cut).toHaveAttribute("data-tb-kind","textSegment");
      await expect(cut).toHaveAttribute("data-tb-phase","commentary");
      await expect(hook(page,"reply.actions")).toHaveCount(0);
      await expect(page.locator('[data-tb="turn.end"], [data-tb="turn.error"]')).toHaveCount(0);
    }
  }finally{await harness.close()}
});

test("CONV-FOLD-01, CONV-STEP-03: after a reload and after Trebell restarts, a thread's turns read as they did live, and a command whose approval the restart cut off reads not run and says why",async({page})=>{
  const {harness,script}=await startScriptedRelay();
  try{
    await seedProject(harness);
    const thread=harness.seedThread("Fix the parser's offsets",[]);
    harness.threadStore.update(thread.id,{providerMeta:{...thread.providerMeta,permissionProfile:"supervised"}});
    script.push(
      async(_request,hook)=>{await streamText(hook,COMMENTARY,400);hook({type:"tool_call"});return {text:COMMENTARY.join(""),toolCalls:[readFileCall("call_parser","parser.mjs")]}},
      async(_request,hook)=>{await streamText(hook,ANSWER);return {text:ANSWER.join("")}},
      ()=>({toolCalls:[runCall("call_count","console.log('counted')")]}),
    );
    await openThread(page,harness,thread.id);
    await send(page,"How does the parser count offsets?");
    await expect(hook(page,"turn.working")).toHaveAttribute("data-tb-state","ended",{timeout:20_000});
    const turnId=await newestTurn(page);
    const words=()=>workingLine(page,turnId).innerText();
    const live=await words();
    expect(live).toMatch(/Finished in \d+s, 1 step/);
    expect(live).toContain("Trebell Native, GPT-5.6, Supervised");
    // The turn opened shows the same rows with the same words each time, and is folded again for the next look.
    const opened=async()=>{
      await workingLine(page,turnId).click();
      await expect.poll(()=>kindsOf(page,turnId)).toEqual(["userMessage","textSegment","dynamicToolCall","textSegment"]);
      const rows=await items(page,turnId).evaluateAll(rows=>rows.map(row=>[row.dataset.tbItemId,row.dataset.tbState??row.dataset.tbPhase,row.innerText]));
      await workingLine(page,turnId).click();
      await expect.poll(()=>kindsOf(page,turnId)).toEqual(["userMessage","textSegment"]);
      return rows;
    };
    const rows=await opened();
    await page.reload();
    await expect(workingLine(page,turnId)).toHaveAttribute("aria-expanded","false");
    expect(await words(),"after a reload").toBe(live);
    expect(await opened()).toEqual(rows);
    // A command waits on its approval as Trebell quits and starts again: the window connects to the new server by itself.
    await send(page,"Count the offsets");
    await expect(hook(page,"request.approval")).toBeVisible({timeout:20_000});
    const second=await newestTurn(page);
    await harness.restart();
    await expect(hook(page,"layout.shell")).toHaveAttribute("data-tb-connection","ready",{timeout:20_000});
    const command=items(page,second).and(page.locator('[data-tb-item-id="call_count"]'));
    for(const reloaded of [false,true]){
      if(reloaded)await page.reload();
      await expect(workingLine(page,second)).toHaveAttribute("data-tb-outcome","stopped",{timeout:20_000});
      await expect(workingLine(page,second)).toHaveAttribute("data-tb-failed","0");
      await expect(hook(page,"request.approval")).toHaveCount(0);
      await expect(command).toHaveAttribute("data-tb-state","notRun");
      await expect(hook(command,"step.status")).toHaveText("Not run");
      await hook(command,"step.toggle").click();
      await expect(hook(command,"step.body").getByText("Trebell closed before this was approved, so it did not run.",{exact:true})).toHaveCount(1);
      expect(await words(),"the first turn after the restart").toBe(live);
    }
    expect(await opened()).toEqual(rows);
  }finally{await harness.close()}
});

test("COMPOSER-SENT-01 d: the keyboard is back in the text box after Enter and after a press on Send, as the reply runs and once it ends, and stays in the palette or the search field the person went to meanwhile",async({page})=>{
  let setup=null;
  const {harness,script}=await startScriptedRelay({submit:{checkpoint:async()=>{await setup?.at(null);return {id:"point"}}}});
  try{
    const thread=harness.seedThread("Fix the sign-in",[]);
    await openThread(page,harness,thread.id);
    const box=hook(page,"composer.input"),lines=hook(page,"turn.working"),running=page.locator('[data-tb="turn.working"][data-tb-state="working"]');
    const sent=async(press,meanwhile,focused)=>{
      const reply=gate();setup=gate();
      script.push(async request=>{await reply.at(request);return {text:"Done."}});
      await box.fill("Go on");
      await expect(hook(page,"composer.send")).toHaveAttribute("data-tb-state","ready");
      await press();await setup.reached;
      await meanwhile();
      setup.go();await reply.reached;
      await expect(running).toHaveCount(1);
      await expect(focused,"while the reply runs").toBeFocused();
      reply.go();
      await expect(running).toHaveCount(0);await expect(lines.last()).toHaveAttribute("data-tb-state","ended");
      await expect(focused,"once it has ended").toBeFocused();
    };
    await sent(()=>box.press("Enter"),async()=>{},box);
    await sent(()=>hook(page,"composer.send").click(),async()=>{},box);
    const palette=hook(page,"palette.field"),search=hook(page,"sidebar.search");
    await sent(()=>box.press("Enter"),async()=>{await page.keyboard.press("Control+k");await expect(palette).toBeFocused()},palette);
    await page.keyboard.type("arch");
    await expect(palette).toHaveValue("arch");
    await page.keyboard.press("Escape");
    await expect(palette).toHaveCount(0);
    await expect(box).toBeFocused();
    await sent(()=>box.press("Enter"),async()=>{await search.click();await page.keyboard.type("sign")},search);
    await expect(search).toHaveValue("sign");
    await expect(box).toHaveValue("");
  }finally{setup?.go();await harness.close()}
});

test("COMPOSER-SENT-01, CONV-MSG-01: a thread opened again while its send is on its way shows that message sending, a Stop there ends that send and gives its draft back there, and the next one's reply lands there",async({page})=>{
  let setup=gate();
  const {harness,script}=await startScriptedRelay({submit:{checkpoint:async()=>{await setup.at(null);return {id:"point"}}}});
  try{
    const thread=harness.seedThread("Slow start",[]),other=harness.seedThread("Quick one",[]);
    const row=id=>page.locator(`[data-tb="sidebar.row"][data-tb-thread-id="${id}"]`),message=page.locator('[data-tb="turn.item"][data-tb-kind="userMessage"]');
    const bridge=await openThread(page,harness,thread.id);
    for(const stopped of [true,false]){
      setup=gate();
      if(!stopped)script.push(()=>({text:"The slow start answered."}));
      await send(page,"Slow start task");await setup.reached;
      await row(other.id).click();
      await expect(hook(page,"thread")).toHaveAttribute("data-tb-thread-id",other.id);
      // The other thread is idle and free to type in.
      await expect(message).toHaveCount(0);
      await expect(hook(page,"turn.stop")).toHaveCount(0);
      await hook(page,"composer.input").fill("Its own draft");
      await expect(hook(page,"composer.send")).toHaveAttribute("data-tb-state","ready");
      await row(thread.id).click();
      await expect(message).toHaveText("Slow start task");
      await expect(message).toHaveAttribute("data-tb-state","sending");
      await expect(hook(page,"turn.stop")).toHaveAttribute("data-tb-state","stop");
      if(stopped){
        await hook(page,"turn.stop").click();
        await expect(hook(page,"composer.input")).toHaveValue("Slow start task");
        await expect(message).toHaveCount(0);
        expect(bridge.sent("trebell/submission/cancel")).toHaveLength(1);
        setup.go();
        expect(harness.turns(thread)).toHaveLength(0);
        await hook(page,"composer.input").fill("");
      }else{
        setup.go();
        await expect(page.locator('[data-tb="turn.item"][data-tb-phase="final"]')).toHaveText("The slow start answered.");
        await expect(message).toHaveCount(1);
        await expect(message).toHaveAttribute("data-tb-state","sent");
        expect(harness.turns(thread)).toHaveLength(1);
      }
      await row(other.id).click();
      await expect(hook(page,"composer.input")).toHaveValue("Its own draft");
      await row(thread.id).click();
    }
    expect(harness.turns(other)).toHaveLength(0);
  }finally{setup.go();await harness.close()}
});

test("SIDEBAR-LIST-01 b, SIDEBAR-OPEN-01: an older thread opened keeps its place in the list and its age, on the server too: after a reload both read the same",async({page})=>{
  const {harness}=await startScriptedRelay();
  try{
    // Last active 32, 22 and 12 minutes ago.
    const now=Math.floor(Date.now()/1000),threads=["Refactor the payment flow","Tidy the changelog","Fix the sign-in"].map(name=>harness.seedThread(name,[{user:name,items:[{type:"agentMessage",id:"assistant-seed",text:"Done."}]}]));
    threads.forEach((thread,index)=>harness.threadStore.update(thread.id,{updatedAt:now-1920+index*600},{touch:false}));
    await bridgeToRelay(page,harness);
    await routeNativeModels(page);
    await page.goto("/next/");
    const order=()=>hook(page,"sidebar.row").evaluateAll(rows=>rows.map(row=>[row.dataset.tbThreadId,row.querySelector('[data-tb="sidebar.row.age"]').textContent]));
    const expected=[[threads[2].id,"12m"],[threads[1].id,"22m"],[threads[0].id,"32m"]];
    await expect.poll(order).toEqual(expected);
    const oldest=page.locator(`[data-tb="sidebar.row"][data-tb-thread-id="${threads[0].id}"]`);
    for(const reloaded of [false,true]){
      if(reloaded){await page.reload();await expect.poll(order).toEqual(expected)}
      await oldest.click();
      await expect(oldest).toHaveAttribute("aria-current","page");
      await expect(page.locator('[data-tb="turn.item"][data-tb-phase="final"], [data-tb="turn.item"][data-tb-kind="agentMessage"]')).toHaveText("Done.");
      await page.waitForTimeout(300);
      expect(await order()).toEqual(expected);
    }
  }finally{await harness.close()}
});

test("COMPOSER-PICKS-01 b: after Trebell restarts a thread opens with its own model over the list's default, and its next turn runs on it",async({page})=>{
  const catalog={...NATIVE_CATALOG,models:["gpt-5.6","gpt-5"],defaultModel:"gpt-5.6",metadata:{provider:"agentrouter",models:[{id:"gpt-5.6",name:"GPT-5.6"},{id:"gpt-5",name:"GPT-5"}]}};
  const {harness,script}=await startScriptedRelay({submit:{models:async()=>catalog}});
  const models=[];
  try{
    const thread=harness.seedThread("Health check endpoint",[{user:"Add a health check",items:[{type:"agentMessage",id:"assistant-seed",text:"Added the endpoint."}]}]);
    harness.threadStore.update(thread.id,{model:"gpt-5"});
    await harness.restart();
    script.push(request=>{models.push(request.model);return {text:"Followed up."}});
    await bridgeToRelay(page,harness);
    await routeNativeModels(page,catalog);
    await page.goto(`/next/thread/${thread.id}`);
    await expect(hook(page,"composer.model")).toHaveAttribute("data-tb-model","gpt-5");
    await send(page,"Follow up in this thread");
    await expect(hook(page,"turn.working").last()).toHaveAttribute("data-tb-outcome","finished");
    expect(models).toEqual(["gpt-5"]);
    await expect(hook(page,"composer.model")).toHaveAttribute("data-tb-model","gpt-5");
  }finally{await harness.close()}
});

test("CONV-MSG-01 a: a message sent with a screenshot and a long log names both under its text, by their kinds, also when its thread is opened again and after a reload",async({page})=>{
  const {harness,script}=await startScriptedRelay();
  try{
    const image=Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==","base64"),log=Buffer.from("GET /login 500 after the token refresh\n".repeat(40));
    const files=[{name:"screenshot.png",mimeType:"image/png",buffer:image},{name:"server.log",mimeType:"text/plain",buffer:log}];
    for(const file of files)await writeFile(join(harness.repo,file.name),file.buffer);
    let uploads=0;
    await page.route("**/api/attachments/blob",route=>{const file=files[uploads++];return route.fulfill({json:{name:file.name,path:join(harness.repo,file.name),size:file.buffer.length,mime:file.mimeType}})});
    const thread=harness.seedThread("Fix the sign-in",[]),other=harness.seedThread("Write the changelog",[{user:"List the changes",items:[{type:"agentMessage",id:"assistant-seed",text:"Offsets and tabs."}]}]);
    script.push(()=>({text:"I see the screenshot and the log."}));
    await openThread(page,harness,thread.id);
    await page.locator('[data-tb="composer"] input[type=file]').setInputFiles(files);
    await expect(hook(page,"composer.chip")).toHaveCount(2);
    await send(page,"Here is what I see");
    const message=page.locator('[data-tb="turn.item"][data-tb-kind="userMessage"]'),named=hook(message,"message.file");
    const check=async()=>{
      await expect(message).toHaveAttribute("data-tb-state","sent");
      await expect(message.locator("p[data-tb-data]")).toHaveText("Here is what I see");
      await expect(named).toHaveText(["screenshot.png","server.log"]);
      expect(await named.evaluateAll(files=>files.map(file=>file.dataset.tbFileKind))).toEqual(["image","file"]);
      await expect(named.first().locator("[title]")).toHaveAttribute("title",join(harness.repo,"screenshot.png"));
    };
    await check();
    await expect(hook(page,"turn.working")).toHaveAttribute("data-tb-state","ended");
    await page.locator(`[data-tb="sidebar.row"][data-tb-thread-id="${other.id}"]`).click();
    await expect(hook(page,"thread")).toHaveAttribute("data-tb-thread-id",other.id);
    await page.locator(`[data-tb="sidebar.row"][data-tb-thread-id="${thread.id}"]`).click();
    await expect(hook(page,"thread")).toHaveAttribute("data-tb-thread-id",thread.id);
    await check();
    await page.reload();
    await check();
  }finally{await harness.close()}
});

test("CONV-ERROR-01 b: a turn the harness began by itself that failed before any item shows its line and its error in its place, between two turns and as the thread's first, live and after a reload, and a failure with no words says so",async({page})=>{
  const {harness}=await startScriptedRelay();
  try{
    const failure="Trebell Native could not sign in to the provider. Add the key again in Settings.";
    const said=(id,text)=>[{type:"agentMessage",id,text}];
    const between=harness.seedThread("Check in the background",[{user:"Start the background check",items:said("a1","Started it in the background.")},{status:"failed",error:{message:failure}},{user:"Anything new?",items:said("a2","Nothing new yet.")}]);
    const first=harness.seedThread("Woken first",[{status:"failed",error:{message:failure}},{user:"What happened?",items:said("a3","The background check could not sign in.")}]);
    const wordless=harness.seedThread("Woken without a word",[{status:"failed"},{user:"What happened?",items:said("a4","It did not say.")}]);
    await openThread(page,harness,between.id);
    const rows=()=>page.locator('[data-tb="conv"] [data-tb-row-id]').evaluateAll(rows=>rows.map(row=>[row.getBoundingClientRect().top,row.dataset.tb+(row.dataset.tbKind?":"+row.dataset.tbKind:"")]).sort((a,b)=>a[0]-b[0]).map(([,name])=>name));
    const message="turn.item:userMessage",line="turn.working",reply="turn.item:agentMessage",error="turn.error";
    for(const [thread,order,words] of [[between,[message,line,reply,line,error,message,line,reply],failure],[first,[line,error,message,line,reply],failure],[wordless,[line,error,message,line,reply],"The turn failed without saying why."]]){
      for(const reloaded of [false,true]){
        if(reloaded)await page.reload();
        else await page.locator(`[data-tb="sidebar.row"][data-tb-thread-id="${thread.id}"]`).click();
        await expect(hook(page,"conv")).toHaveAttribute("data-tb-thread-id",thread.id);
        await expect.poll(rows).toEqual(order);
        await expect(hook(page,"turn.error")).toHaveText(words);
        const woken=harness.turns(thread).find(turn=>turn.status==="failed");
        await expect(workingLine(page,woken.id)).toHaveAttribute("data-tb-outcome","failed");
      }
    }
  }finally{await harness.close()}
});
