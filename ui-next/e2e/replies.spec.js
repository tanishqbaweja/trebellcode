import { test, expect } from "@playwright/test";
import { agentStandIn, feedRecord, standInFeed, storedThread } from "./agent-stand-in.js";
import { hook, overlap } from "./helpers.js";
import { routeNativeModels } from "./relay-bridge.js";

// Both ends are on the same UTC date. Only the later one is today in the window's time zone.
test.use({locale:"de-DE",timezoneId:"Asia/Kolkata"});
const now=Date.parse("2025-01-16T19:45:00Z"), end=Date.parse("2025-01-16T19:32:41Z");
const threadId="east",turnId="tu-1";
const message={type:"userMessage",id:"user-tu-1",clientId:null,content:[{type:"text",text:"Check the parser"}]};
const turn={id:turnId,status:"inProgress",startedAt:end/1000-10,startedAtMs:end-10000,completedAt:null,durationMs:null,error:null,model:"gpt-5.6",permissionProfile:"supervised",items:[message]};
const ended=items=>({...turn,status:"completed",completedAt:end/1000,durationMs:10000,items:[message,...items]});
const segment=(id,text="",phase=null,reason=null)=>({type:"textSegment",id,text,phase,superseded:reason?{reason}:null,reply:phase==="final"&&!reason?{itemId:"assistant-tu-1",offset:0}:null});
const item=(page,id)=>page.locator(`[data-tb="turn.item"][data-tb-item-id="${id}"]`);
const fold=(page,id)=>hook(item(page,id),"turn.replaced");
const answer="## Result\n\nThe **offsets** are fixed.\n\n```js\nreturn index - start;\n```\n";

// Neither route to the clipboard ever reaches the system, including on a refusal.
function privateClipboard(){
  window.copies=[];
  window.copyRoute="api";
  Object.defineProperty(navigator,"clipboard",{value:{writeText:async text=>{
    if(window.copyRoute!=="api")throw new Error("Not available");
    window.copies.push(text);
  }}});
  document.execCommand=command=>{
    if(command!=="copy"||window.copyRoute!=="command")return false;
    const field=document.activeElement;
    window.copies.push(field.value.slice(field.selectionStart,field.selectionEnd));
    return true;
  };
}

async function open(page,history=[]){
  await page.addInitScript(privateClipboard);
  await routeNativeModels(page);
  const replies=[],feed=standInFeed([feedRecord(threadId),feedRecord("west")]);
  const socket=await agentStandIn(page,{
    serverNowMs:()=>now,
    outgoing:frame=>{if(!frame.method)replies.push(frame)},
    answer:(method,params)=>{
      if(method==="trebell/threads/list")return feed.list(params);
      if(method==="thread/resume")return {thread:storedThread(params.threadId),turnsBackwardsCursor:null,itemsBackwardsCursor:null};
      if(method==="thread/turns/list")return {data:history,nextCursor:null};
      if(method==="trebell/thread/seen")return {};
    },
  });
  await page.goto(`/next/thread/${threadId}`);
  await expect.poll(()=>socket.sent("thread/turns/list").length).toBe(1);
  const send=frame=>socket.sockets.at(-1).send(JSON.stringify(frame));
  const frame=(method,params)=>send({method,params:{threadId,turnId,...params}});
  return {replies,send,frame,
    start:()=>frame("turn/started",{turn}),
    stream:({id,text})=>{
      frame("item/started",{item:segment(id),startedAtMs:end-9000});
      frame("item/agentMessage/delta",{itemId:id,offset:0,delta:text});
    },
    complete:item=>frame("item/completed",{item,completedAtMs:end-5000}),
    finish:items=>{
      history.push({...ended(items),itemsView:"full"});
      frame("turn/completed",{turn:ended(items)});
    },
  };
}

test("CONV-REPLACED-01, WIRE-SEGMENT-02: a live restart and a second completion fold in place, also on reopening",async({page})=>{
  const wire=await open(page);
  const first=segment("first","The offsets are counted from","commentary","restart");
  const second=segment("second","The old **answer**.","final");
  const replaced=segment("second",second.text,"final","replaced");
  const final=segment("last","The offsets count from the start of the line.","final");
  wire.start();
  wire.stream(first);
  await expect(item(page,"first")).toHaveText(first.text);
  const key=await item(page,"first").getAttribute("data-tb-row-id");
  await item(page,"first").evaluate(row=>{window.firstAttempt=row});
  wire.complete(first);
  const restart=fold(page,"first");
  await expect(restart).toHaveAttribute("data-tb-reason","restart");
  await expect(restart).toHaveAttribute("aria-expanded","false");
  await expect(restart).toHaveAccessibleName("Show the replaced text");
  await expect(restart).toContainText("Replaced attempt");
  await expect(restart).toContainText("The request was sent again");
  await expect(item(page,"first")).not.toContainText(first.text);
  await expect(item(page,"first")).toHaveAttribute("data-tb-row-id",key);
  expect(await item(page,"first").evaluate(row=>row===window.firstAttempt)).toBe(true);
  await restart.press("Enter");
  await expect(restart).toHaveAttribute("aria-expanded","true");
  await expect(restart).toHaveAccessibleName("Hide the replaced text");
  await expect(item(page,"first")).toContainText(first.text);
  await restart.press("Enter");
  wire.stream(second);
  wire.complete(second);
  await expect(item(page,"second")).toHaveAttribute("data-tb-phase","final");
  await expect(hook(page,"reply.actions")).toHaveCount(0);
  wire.complete(replaced);
  await expect(fold(page,"second")).toHaveAttribute("aria-expanded","false");
  await expect(page.locator('[data-tb-phase="final"]')).toHaveCount(0);
  wire.stream(final);
  wire.complete(final);
  await expect(item(page,"last")).toHaveText(final.text);
  await expect(hook(page,"turn.working")).toHaveAttribute("data-tb-steps","0");
  wire.finish([first,replaced,final]);
  for(const reopen of [false,true]){
    if(reopen)await page.reload();
    await expect(hook(page,"turn.working")).toHaveAttribute("aria-expanded","false");
    await expect(hook(page,"turn.replaced")).toHaveCount(0);
    await expect(item(page,"last")).toHaveText(final.text);
    await hook(page,"turn.working").press("Enter");
    await expect(restart).toHaveAttribute("aria-expanded","false");
    await expect(fold(page,"second")).toHaveAttribute("data-tb-reason","replaced");
    await expect(fold(page,"second")).toContainText("The turn ended with another answer");
    await expect(hook(page,"turn.item")).toHaveCount(4);
    expect(await hook(page,"turn.item").evaluateAll(rows=>rows.map(row=>row.dataset.tbItemId))).toEqual([message.id,"first","second","last"]);
    await fold(page,"second").press("Enter");
    await expect(item(page,"second").locator("strong")).toHaveText("answer");
    const colour=id=>item(page,id).locator("[data-tb-data]").evaluate(el=>getComputedStyle(el).color);
    expect(await colour("second")).not.toBe(await colour("last"));
  }
});

test("KEYS-RETURN-01: a replacement takes focus only from a control it removes",async({page})=>{
  const wire=await open(page);
  wire.start();
  for(const own of [false,true]){
    const id=own?"focused":"background";
    const provisional=segment(id,answer,"final");
    wire.stream(provisional);
    wire.complete(provisional);
    const target=own?hook(item(page,id),"code.copy"):hook(page,"composer.input");
    await target.focus();
    await expect(target).toBeFocused();
    wire.complete(segment(id,answer,"final","replaced"));
    await expect(fold(page,id)).toHaveAttribute("aria-expanded","false");
    await expect(own?fold(page,id):target).toBeFocused();
  }
});

test("CONV-SCROLL-04: switching back keeps the reading position inside a long expanded attempt",async({page})=>{
  const text=Array.from({length:100},(_,i)=>`Offset ${i} is the start of this line.`).join("\n\n");
  const first=ended([segment("long",text,"commentary","restart"),segment("last","Done.","final")]);
  const later=Array.from({length:18},(_,i)=>({...ended([]),id:`later-${i}`,itemsView:"full",
    items:[{...message,id:`question-${i}`},{type:"agentMessage",id:`reply-${i}`,text:`Answer ${i}.`}]}));
  await open(page,[...later.reverse(),{...first,itemsView:"full"}]);
  const scroller=hook(page,"conv.scroller"),row=item(page,"long");
  const line=page.locator('[data-tb="turn.working"][data-tb-turn-id="tu-1"]');
  await expect(item(page,"reply-17")).toHaveText("Answer 17.");
  // A real upward wheel releases follow mode before the jump. A scrollTop write alone is corrected on the next layout.
  await scroller.hover();
  await page.mouse.wheel(0,-100_000);
  await expect(line).toBeVisible();
  await line.click();
  await fold(page,"long").click();
  await expect(row).toContainText("Offset 99");
  const inset=()=>row.evaluate(el=>el.closest('[data-tb="conv.scroller"]').getBoundingClientRect().top-el.getBoundingClientRect().top);
  await row.evaluate(el=>{const list=el.closest('[data-tb="conv.scroller"]');list.scrollTop+=el.getBoundingClientRect().top-list.getBoundingClientRect().top+1000});
  await expect.poll(inset).toBeCloseTo(1000,0);
  for(const id of ["west",threadId]){
    await page.locator(`[data-tb="sidebar.row"][data-tb-thread-id="${id}"]`).click();
    await expect(hook(page,"conv")).toHaveAttribute("data-tb-thread-id",id);
  }
  await expect(fold(page,"long")).toHaveAttribute("aria-expanded","true");
  await expect.poll(inset).toBeCloseTo(1000,0);
});

test("CONV-REPLY-01: only an ended answer has Copy, with the original Markdown, focus and 1.5 seconds of feedback",async({page})=>{
  await page.clock.install({time:new Date(now)});
  const wire=await open(page);
  const comment=segment("comment","Reading the file.","commentary");
  const step={type:"dynamicToolCall",id:"read",namespace:"trebell_repo",tool:"read_source",arguments:{path:"parser.js"},status:"completed",success:true};
  const abandoned=segment("abandoned","Discarded text.","final","rejected");
  const final=segment("answer",answer,"final");
  wire.start();
  for(const part of [comment,abandoned,final]){
    wire.stream(part);
    wire.complete(part);
    if(part===comment)wire.complete(step);
  }
  await expect(item(page,"answer")).toHaveAttribute("data-tb-phase","final");
  await expect(item(page,"comment")).toHaveText(comment.text);
  await expect(hook(page,"reply.actions")).toHaveCount(0);
  wire.finish([comment,step,abandoned,final]);
  await expect(hook(page,"turn.working")).toHaveAttribute("data-tb-state","ended");
  const actions=hook(page,"reply.actions"),copy=hook(actions,"reply.copy");
  await expect(actions).toHaveCount(1);
  await hook(page,"turn.working").press("Enter");
  await expect(fold(page,"abandoned")).toContainText("Trebell Native went on working");
  await fold(page,"abandoned").press("Enter");
  await expect(item(page,"abandoned")).toContainText(abandoned.text);
  await expect(hook(page,"reply.actions")).toHaveCount(1);
  await expect(hook(page,"code.copy")).toHaveText("Copy code");
  await expect(copy).toHaveAccessibleName("Copy the reply");
  await expect(copy).toHaveText("Copy");
  expect(overlap(await actions.boundingBox(),await item(page,"answer").locator("[data-tb-data]").boundingBox())).toBe(false);
  await page.clock.pauseAt(new Date(now+60000));
  await copy.press("Enter");
  await expect(copy).toHaveText("Copied");
  await expect(copy).toHaveAttribute("data-tb-state","copied");
  await expect(copy).toBeFocused();
  expect(await page.evaluate(()=>window.copies)).toEqual([answer]);
  await page.clock.runFor(1499);
  await expect(copy).toHaveText("Copied");
  await page.clock.runFor(1);
  await expect(copy).toHaveText("Copy");
  await expect(copy).toHaveAttribute("data-tb-state","idle");
});

test("CONV-REPLACED-01: a steer with no later answer offers no reply actions, even with the attempt open",async({page})=>{
  const steered=segment("steered","Old idea.","commentary","steer");
  await open(page,[{...ended([steered]),itemsView:"full"}]);
  await expect(hook(page,"turn.end")).toHaveAttribute("data-tb-state","noReply");
  await hook(page,"turn.working").press("Enter");
  await expect(fold(page,"steered")).toContainText("You steered the turn");
  await fold(page,"steered").press("Enter");
  await expect(item(page,"steered")).toContainText(steered.text);
  await expect(hook(page,"reply.actions")).toHaveCount(0);
});

test("CONV-REPLY-01: a clipboard refusal stays visible until retry, and the older copy command returns focus",async({page})=>{
  const cut={type:"agentMessage",id:"assistant-tu-1-restart1",text:"An interrupted reply."};
  const reply={type:"agentMessage",id:"assistant-tu-1",text:"An **older** reply."};
  await open(page,[{...ended([cut,reply]),itemsView:"full"}]);
  await hook(page,"turn.working").press("Enter");
  await expect(hook(page,"text.restartCut")).toBeVisible();
  const copy=hook(page,"reply.copy");
  await expect(copy).toHaveCount(1);
  await page.evaluate(()=>{window.copyRoute="refuse"});
  await copy.press("Enter");
  await expect(copy).toHaveText("Copy failed");
  await expect(copy).toHaveAttribute("data-tb-state","refused");
  await expect(copy).toBeFocused();
  expect(await page.evaluate(()=>window.copies)).toEqual([]);
  await page.evaluate(()=>{window.copyRoute="command"});
  await copy.press("Enter");
  await expect(copy).toHaveText("Copied");
  await expect(copy).toBeFocused();
  expect(await page.evaluate(()=>window.copies)).toEqual([reply.text]);
});

// The page's language is German: its region gives a date's order and its clock, and the words are the UI's (SETTINGS-TIME-01).
test("CONV-REPLY-01: the turn's local end time includes the date outside today and always has a full tooltip",async({page})=>{
  await page.clock.setFixedTime(new Date(now));
  const prior=end-90*60000;
  const older={...ended([]),id:"import-1",startedAt:prior/1000-10,startedAtMs:prior-10000,completedAt:prior/1000,itemsView:"full",
    items:[{...message,id:"user-import-1"},{type:"agentMessage",id:"assistant-import-1",text:"An older answer."}]};
  await open(page,[{...ended([segment("answer",answer,"final")]),itemsView:"full"},older]);
  await expect(hook(page,"turn.working")).toHaveCount(2);
  const times=hook(page,"reply.time");
  await expect(times).toHaveCount(2);
  for(const [index,at] of [prior,end].entries()){
    const time=times.nth(index);
    const full=new Intl.DateTimeFormat("en-DE",{timeZone:"Asia/Kolkata",dateStyle:"medium",timeStyle:"short"}).format(at);
    await expect(time).toHaveAttribute("datetime",new Date(at).toISOString());
    await expect(time).toHaveText(index===0?full:"01:02");
    await expect(time).toHaveAttribute("title",full);
  }
});

test("CONV-REPLY-01: a mounted reply gains its date at local midnight without a new frame",async({page})=>{
  await page.clock.install({time:new Date(now)});
  await open(page,[{...ended([segment("answer",answer,"final")]),itemsView:"full"}]);
  const time=hook(page,"reply.time");
  await expect(time).toHaveText("01:02");
  const full=new Intl.DateTimeFormat("en-DE",{timeZone:"Asia/Kolkata",dateStyle:"medium",timeStyle:"short"}).format(end);
  await page.clock.fastForward(23*60*60*1000);
  await expect(time).toHaveText(full);
  await expect(time).toHaveAttribute("title",full);
});

test("KEYS-RETURN-01: Enter on Allow once sends one answer and puts the keyboard back in the same draft",async({page})=>{
  const {send,replies}=await open(page);
  const input=hook(page,"composer.input");
  await input.fill("Keep this draft");
  send({id:"allow",method:"item/tool/requestApproval",params:{threadId,command:"npm test"}});
  const allow=page.locator('[data-tb="request.option"][data-tb-decision="accept"]');
  await expect(allow).toHaveText("Allow once");
  await allow.press("Enter");
  await expect(hook(page,"turn.request")).toHaveText("Allowed once");
  await expect.poll(()=>replies).toEqual([{id:"allow",result:{decision:"accept"}}]);
  await expect(input).toBeFocused();
  await expect(input).toHaveValue("Keep this draft");
});

test("KEYS-RETURN-01: an answer that finishes in the background does not take the keyboard back",async({page})=>{
  const {send,replies}=await open(page);
  const file={name:"report.txt",path:"H:/work/report.txt",size:7};
  let release;
  const held=new Promise(resolve=>{release=resolve});
  await page.route("**/api/attachments/blob",route=>route.fulfill({json:file}));
  await page.route("**/api/attachments/validate",async route=>{
    await held;
    await route.fulfill({json:{files:[file]}});
  });
  send({id:"files",method:"item/tool/requestUserInput",params:{threadId,questions:[{id:"report",question:"Which report?"}]}});
  await hook(page,"request.question").locator('input[type="file"]').setInputFiles({name:file.name,mimeType:"text/plain",buffer:Buffer.from("fixture")});
  await expect(hook(page,"question.submit")).toBeEnabled();
  await hook(page,"question.submit").press("Enter");
  await expect(hook(page,"request.question")).toHaveAttribute("aria-busy","true");
  const sidebar=page.locator('[data-tb="sidebar.row"][data-tb-thread-id="east"]');
  await sidebar.focus();
  release();
  await expect(hook(page,"turn.request")).toHaveAttribute("data-tb-state","answered");
  await expect.poll(()=>replies.map(reply=>reply.id)).toEqual(["files"]);
  await expect(sidebar).toBeFocused();
});

test("KEYS-RETURN-01: a background resolution leaves the current control alone, and cancelling a focused question returns to the composer",async({page})=>{
  const {send,frame,replies}=await open(page);
  send({id:"elsewhere",method:"item/tool/requestApproval",params:{threadId,command:"npm test"}});
  await hook(page,"request.option").first().focus();
  const sidebar=page.locator('[data-tb="sidebar.row"][data-tb-thread-id="east"]');
  await sidebar.focus();
  frame("serverRequest/resolved",{requestId:"elsewhere"});
  await expect(hook(page,"turn.request")).toHaveAttribute("data-tb-state","settled");
  await expect(sidebar).toBeFocused();
  send({id:"question",method:"item/tool/requestUserInput",params:{threadId,questions:[{id:"where",question:"Where?"}]}});
  await hook(page,"question.own").press("Escape");
  await expect.poll(()=>replies).toEqual([{id:"question",result:{answers:{}}}]);
  await expect(hook(page,"composer.input")).toBeFocused();
});
