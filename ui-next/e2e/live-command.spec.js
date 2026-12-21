import { test, expect } from "@playwright/test";
import { writeFile } from "node:fs/promises";
import { join } from "node:path";
import { hook } from "./helpers.js";
import { bridgeToRelay, gate, routeNativeModels, startScriptedRelay, streamText } from "./relay-bridge.js";

const CALL="call_checks",BEFORE="I'll run the checks.",AFTER="All eight checks passed.";
const lines=Array.from({length:8},(_,i)=>`Check ${i+1} passed`);
const printed=n=>lines.slice(0,n).map(line=>line+"\n").join("");

// Only the test writes the gates, after it has seen each line on screen. Even the last line must arrive before exit.
// One line goes to the other pipe so a finished step built by joining stdout and stderr would be out of order.
const printer=String.raw`
  import {existsSync} from "node:fs";
  import {setTimeout as wait} from "node:timers/promises";
  for(let n=1;n<=8;n++){
    (n===6?process.stderr:process.stdout).write("Check "+n+" passed\n");
    while(!existsSync("seen-"+n))await wait(10);
  }
`;

// A fresh socket starts at the length of the output in its resume, not at zero (WIRE-STREAM-02, WIRE-RESUME-01).
function checkDeltas(link,from,to){
  let held=printed(from);
  for(const {method,params} of link.received){
    if(method!=="item/commandExecution/outputDelta")continue;
    expect(params).toMatchObject({itemId:CALL,offset:held.length});
    held+=params.delta;
  }
  expect(held).toBe(printed(to));
}

async function withCommand(page,check){
  const {harness,script}=await startScriptedRelay();
  try{
    const thread=harness.seedThread("Run the checks"),finish=gate();
    await writeFile(join(harness.repo,"checks.mjs"),printer);
    const run={id:CALL,namespace:"trebell_terminal",name:"run",arguments:JSON.stringify({command:process.execPath,args:["checks.mjs"]})};
    script.push(
      async(_request,stream)=>{await streamText(stream,[BEFORE]);stream({type:"tool_call"});return {text:BEFORE,toolCalls:[run]}},
      async(request,stream)=>{await streamText(stream,[AFTER]);await finish.at(request);return {text:AFTER}},
    );
    const bridge=await bridgeToRelay(page,harness);
    await routeNativeModels(page);
    await page.goto(`/next/thread/${encodeURIComponent(thread.id)}`);
    await expect(hook(page,"layout.shell")).toHaveAttribute("data-tb-connection","ready");
    await expect(hook(page,"thread")).toHaveAttribute("data-tb-thread-id",thread.id);
    const input=hook(page,"composer.input");
    await input.fill("How did the checks go?");
    await expect(hook(page,"composer.send")).toHaveAttribute("data-tb-state","ready");
    await input.press("Enter");

    const step=page.locator(`[data-tb="turn.item"][data-tb-item-id="${CALL}"]`),clock=hook(step,"step.clock"),tail=hook(step,"step.tail"),toggle=hook(step,"step.toggle");
    const working=hook(page,"turn.working"),segments=page.locator('[data-tb="turn.item"][data-tb-kind="textSegment"]');
    const release=n=>writeFile(join(harness.repo,"seen-"+n),"");
    const live=async n=>{
      await expect(tail,`the last six of ${n} lines before exit`).toHaveJSProperty("textContent",lines.slice(0,n).slice(-6).join("\n"));
      await expect(tail).toBeVisible();
      await expect(step).toHaveAttribute("data-tb-state","running");
      expect(harness.providerCalls(),"the tool has not returned").toBe(1);
    };
    const opened=async n=>{
      await expect(toggle).toHaveAttribute("aria-expanded","true");
      await expect(hook(step,"step.output")).toBeVisible();
      await expect(hook(step,"step.output")).toHaveJSProperty("textContent",lines.slice(0,n).join("\n"));
    };
    await live(1);
    const first=bridge.links[0],start=first.received.find(frame=>frame.method==="item/started"&&frame.params.item.id===CALL).params;
    expect(start.item).toMatchObject({type:"dynamicToolCall",namespace:"trebell_terminal",tool:"run"});
    expect(start.startedAtMs).toBeGreaterThan(0);
    await expect(clock).toHaveAttribute("data-tb-clock",String(start.startedAtMs));
    await expect(working).toHaveAttribute("data-tb-turn-id",start.turnId);
    await expect(segments).toHaveText([BEFORE]);
    await expect(hook(step,"step.label")).toContainText("checks.mjs");
    const ended=async(status,n)=>{
      await expect(step).toHaveAttribute("data-tb-state",status);
      await expect(tail).toHaveCount(0);
      await expect(clock).toHaveCount(0);
      await opened(n);
      const ends=bridge.links.at(-1).received.filter(frame=>frame.method==="item/completed"&&frame.params.item.id===CALL);
      expect(ends).toHaveLength(1);
      expect(ends[0].params.item.aggregatedOutput).toBe(printed(n));
    };
    await check({harness,bridge,thread,start,release,finish},{step,clock,toggle,working,segments,live,opened,ended});
  }finally{await harness.close()}
}

test("CONV-SYNC-03, CONV-STEP-01/02 and CONV-LIVE-03: a fresh page resumes a Native command with its clock, its last six lines and every line once in the opened step",async({page},testInfo)=>{
  await withCommand(page,async({bridge,thread,start,release,finish},{step,clock,toggle,working,segments,live,opened,ended})=>{
    const first=bridge.links[0],{turnId,startedAtMs}=start;
    for(let n=2;n<=4;n++){await release(n-1);await live(n)}
    checkDeltas(first,0,4);
    await expect(clock).not.toHaveText(await clock.innerText());

    // The new page has no cached start or output. Its only source for both is the thread's resume.
    await page.goto("/next/");
    await expect(hook(page,"layout.shell")).toHaveAttribute("data-tb-connection","ready");
    const fresh=bridge.links.at(-1);
    expect(fresh).not.toBe(first);
    await page.locator(`[data-tb="sidebar.row"][data-tb-thread-id="${thread.id}"]`).click();
    await live(4);
    const resume=fresh.sent.find(frame=>frame.method==="thread/resume"&&frame.params.threadId===thread.id);
    const turn=fresh.received.find(frame=>frame.id===resume.id).result.liveTurn;
    expect(turn.id).toBe(turnId);
    expect(turn.items.find(item=>item.id===CALL)).toMatchObject({status:"inProgress",startedAtMs,aggregatedOutput:printed(4)});
    await expect(clock).toBeVisible();
    await expect(clock).toHaveAttribute("data-tb-clock",String(startedAtMs));
    await expect(hook(page,"turn.live")).toHaveAttribute("data-tb-step-id",CALL);
    await expect(segments).toHaveText([BEFORE]);
    await toggle.click();await opened(4);
    await release(4);await live(5);await opened(5);
    await toggle.click();
    await expect(toggle).toHaveAttribute("aria-expanded","false");
    await expect(hook(step,"step.body")).toHaveCount(0);
    await release(5);await live(6);
    await release(6);await live(7);
    await page.screenshot({path:testInfo.outputPath("running-tail.png")});
    await toggle.click();await opened(7);
    await release(7);await live(8);await opened(8);
    await expect(clock).toHaveAttribute("data-tb-clock",String(startedAtMs));
    await page.screenshot({path:testInfo.outputPath("running-open.png")});

    // Keep the reply open so the step must finish before the turn folds.
    await release(8);
    await expect(segments).toHaveText([BEFORE,AFTER]);
    await expect(working).toHaveAttribute("data-tb-state","working");
    await ended("done",8);
    await expect(hook(step,"step.facts")).toContainText("Exit code 0");
    checkDeltas(fresh,4,8);
    finish.go();
    await expect(working).toHaveAttribute("data-tb-outcome","finished");
    await expect(working).toHaveAttribute("aria-expanded","false");
    await expect(segments).toHaveText([AFTER]);
    await working.click();
    await opened(8);
    await expect(segments).toHaveText([BEFORE,AFTER]);
    expect(await hook(page,"turn.item").evaluateAll(rows=>rows.map(row=>row.getAttribute("data-tb-kind")))).toEqual(["userMessage","textSegment","dynamicToolCall","textSegment"]);
    expect(bridge.sent("trebell/turn/submit")).toHaveLength(1);
  });
});

test("CONV-STOP-01: Stop keeps the Native command's partial output in its stopped step without running the next call",async({page},testInfo)=>{
  await withCommand(page,async({harness,bridge,thread,start,release},{toggle,working,segments,live,opened,ended})=>{
    await toggle.click();await opened(1);
    await release(1);await live(2);await opened(2);
    // The gate for line two stays shut. Only Stop can end this command now.
    await hook(page,"turn.stop").click();
    await expect(working).toHaveAttribute("data-tb-outcome","stopped");
    expect(bridge.sent("turn/interrupt").map(frame=>frame.params)).toEqual([{threadId:thread.id,turnId:start.turnId}]);
    await ended("stopped",2);
    await expect(segments).toHaveText([BEFORE]);
    checkDeltas(bridge.links[0],0,2);
    expect(harness.providerCalls()).toBe(1);
    await page.screenshot({path:testInfo.outputPath("stopped.png")});
  });
});
