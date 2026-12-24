import {test,expect} from "@playwright/test";
import {once} from "node:events";
import {existsSync} from "node:fs";
import {rm,writeFile} from "node:fs/promises";
import {join} from "node:path";
import {setTimeout as wait} from "node:timers/promises";
import {WebSocket} from "ws";
import {agentStandIn,feedRecord,rpcError,standInFeed,storedThread,WITH_FEED} from "./agent-stand-in.js";
import {hook} from "./helpers.js";
import {bridgeToRelay,gate,routeNativeModels,startScriptedRelay} from "./relay-bridge.js";

const field=page=>hook(page,"composer.input");
const button=page=>hook(page,"composer.send");
const rows=page=>hook(page,"queue.item");
const row=(page,id)=>page.locator(`[data-tb="sidebar.row"][data-tb-thread-id="${id}"]`);
const stopKey="Control+Alt+x";
const settings={defaultPermissionMode:"full",keybindingRules:[{command:"threadStop",key:"Ctrl+Alt+X"}]};
const textInput=text=>({type:"text",text,textElements:[]});
const queued=(id,text,files=[])=>({id,clientUserMessageId:`trebell-queue-${id}`,input:[textInput(text),...files]});
const named=name=>({type:"mention",path:`H:/fixture/${name}`,name});
async function open(page,threadId,extra={}){
  await routeNativeModels(page);
  await page.route("**/api/settings",route=>route.fulfill({json:{...settings,...extra}}));
  await page.goto(`/next/thread/${threadId}`);
  await expect(hook(page,"layout.shell")).toHaveAttribute("data-tb-connection","ready");
}
async function send(page,text,mode="send"){
  await field(page).fill(text);
  await expect(button(page)).toHaveAttribute("data-tb-mode",mode);
  await expect(button(page)).toHaveAttribute("data-tb-state","ready");
  await field(page).press("Enter");
}
async function attach(page,name){
  await page.locator('[data-tb="composer"] input[type=file]').setInputFiles({name,mimeType:"text/plain",buffer:Buffer.from("fixture text")});
  await expect(hook(page,"composer.chip").filter({hasText:name})).toHaveAttribute("data-tb-state","attached");
}

// The person's files on a disk the server reads: each one attached is kept in the relay's folder by its name, and both checks of a
// message's files, the submit's and Send now's, look there. A file a test deletes is gone for the server too.
const PICTURE=Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==","base64");
const goneOf=paths=>paths.filter(path=>!existsSync(path));
const checkFiles={validateAttachments:async({paths})=>{
  const missing=goneOf(paths);
  if(missing.length)throw Object.assign(new Error("ENOENT: no such file or directory"),{missingPaths:missing});
}};
async function keepFiles(page,harness){
  const at=name=>join(harness.repo,name);
  await page.route("**/api/attachments/blob",async route=>{
    const {name}=route.request().postDataJSON(),picture=name.endsWith(".png");
    await writeFile(at(name),picture?PICTURE:"What the file says\n");
    await route.fulfill({json:{name,path:at(name),size:20,mime:picture?"image/png":"text/plain"}});
  });
  await page.route("**/api/attachments/validate",route=>{
    const {paths}=route.request().postDataJSON(),missing=goneOf(paths);
    return missing.length?route.fulfill({status:400,json:{error:"A file is gone",missing}}):route.fulfill({json:{files:paths.map(path=>({path}))}});
  });
  return {
    at,
    async add(name){
      await page.locator('[data-tb="composer"] input[type=file]').setInputFiles({name,mimeType:name.endsWith(".png")?"image/png":"text/plain",buffer:PICTURE});
      await expect(hook(page,"composer.chip").filter({hasText:name})).toHaveAttribute("data-tb-state","attached");
    },
  };
}
const said=page=>page.locator('[data-tb="turn.item"][data-tb-kind="userMessage"],[data-tb="turn.item"][data-tb-kind="textSegment"]');

// A classic window uses the relay without negotiating the new protocol. Close it before the queue starts.
async function classicQueue(harness,threadId,text){
  const ws=new WebSocket(harness.wsUrl);
  try{
    await once(ws,"open");
    const request=(id,method,params)=>new Promise((resolve,reject)=>{
      // A changed notification and the answer can arrive in the same packet.
      const receive=raw=>{
        const frame=JSON.parse(String(raw));
        if(frame.id!==id)return;
        ws.off("message",receive);
        if(frame.error)reject(new Error(frame.error.message));else resolve(frame.result);
      };
      ws.on("message",receive);
      ws.send(JSON.stringify({id,method,params}));
    });
    await request(1,"initialize",{clientInfo:{name:"classic",version:"0"}});
    ws.send(JSON.stringify({method:"initialized",params:{}}));
    const {input,clientUserMessageId}=queued("classic",text);
    await request(2,"thread/queue/add",{threadId,input,clientUserMessageId});
  }finally{ws.close()}
}

test("WIRE-COEXIST-03: a classic follow-up and the composer's Queue use one server list and start once in order",async({page})=>{
  const {harness,script}=await startScriptedRelay();
  const first=gate(),next=gate();
  try{
    const thread=harness.seedThread("Parser");
    script.push(async request=>{await first.at(request);return {text:"First answer"}},async request=>{await next.at(request);return {text:"Next answer"}},()=>({text:"Last answer"}));
    const bridge=await bridgeToRelay(page,harness);
    await open(page,thread.id);
    await send(page,"Start here");await first.reached;
    await classicQueue(harness,thread.id,"From classic");
    await expect(rows(page)).toHaveCount(1);
    await send(page,"From here","queue");
    await expect(rows(page)).toHaveCount(2);
    await expect(rows(page).first()).toContainText("From classic");
    await expect(rows(page).last()).toContainText("From here");
    expect(bridge.sent("trebell/turn/submit").map(m=>m.params.followUp)).toEqual([null,"queue"]);
    first.go();await next.reached;
    await expect(rows(page)).toHaveCount(1);
    await expect(rows(page)).toContainText("From here");
    next.go();
    await expect(page.locator('[data-tb="turn.working"][data-tb-outcome="finished"]')).toHaveCount(3);
    await expect(hook(page,"queue")).toHaveCount(0);
    expect(harness.turns(thread).map(t=>t.items[0].content[0].text)).toEqual(["Start here","From classic","From here"]);
    expect(bridge.sent("thread/queue/start")).toEqual([]);
    expect(bridge.sent("thread/queue/add")).toEqual([]);
  }finally{first.go();next.go();await harness.close()}
});

test("CONV-STOP-01: the real relay waits 15 seconds on an unresponsive provider, then Force stop ends the turn with commentary and holds the queue",async({page})=>{
  const {harness,script}=await startScriptedRelay();
  const stalled=gate();
  try{
    const thread=harness.seedThread("Parser"),other=harness.seedThread("Notes");
    script.push(async(_request,stream)=>{stream({type:"text",delta:"Still reading the parser"});await stalled.at(null);return {text:"Late answer"}},()=>({text:"Done"}));
    const bridge=await bridgeToRelay(page,harness);
    await open(page,thread.id);
    await send(page,"Start here");await stalled.reached;
    const segment=page.locator('[data-tb="turn.item"][data-tb-kind="textSegment"]');
    await expect(segment).toContainText("Still reading the parser");
    const turnId=await segment.getAttribute("data-tb-turn-id");
    await send(page,"After the stop","queue");
    await expect(hook(page,"turn.stop")).toBeVisible();
    const start=Date.now();
    await hook(page,"turn.stop").dblclick();
    await expect(hook(page,"turn.working")).toHaveAttribute("data-tb-state","stopping");
    await row(page,other.id).click();
    await expect(hook(page,"turn.stop")).toHaveCount(0);
    await expect(hook(page,"turn.forceStop")).toHaveCount(0);
    await row(page,thread.id).click();
    await expect(hook(page,"turn.stop")).toHaveAttribute("data-tb-state","stopping");
    await field(page).fill("My next draft");await page.keyboard.press(stopKey);
    await expect(hook(page,"turn.forceStop")).toHaveCount(0);
    // No clock replacement or shorter server wait. The provider deliberately ignores its abort signal.
    await wait(Math.max(0,15000-(Date.now()-start)));
    await expect(hook(page,"turn.forceStop")).toBeVisible();
    await expect(hook(page,"turn.working")).toHaveAttribute("data-tb-state","unanswered");
    await expect(hook(page,"turn.live")).toContainText("15 seconds after Stop");
    const phases=bridge.links.flatMap(link=>link.received).filter(m=>m.method==="trebell/turn/phase"&&m.params.turnId===turnId).map(m=>m.params.phase);
    expect(phases.find(p=>p.kind==="stop-unanswered").startedAtMs-phases.find(p=>p.kind==="stopping").startedAtMs).toBeGreaterThanOrEqual(14990);
    await hook(page,"turn.forceStop").dblclick();
    await expect(hook(page,"turn.working")).toHaveAttribute("data-tb-outcome","stopped");
    await expect(segment).toHaveAttribute("data-tb-phase","commentary");
    await expect(page.locator('[data-tb-phase="final"]')).toHaveCount(0);
    await expect(field(page)).toHaveValue("My next draft");
    await expect(hook(page,"queue")).toHaveAttribute("data-tb-state","waiting");
    for(const method of ["turn/interrupt","turn/forceStop"])expect(bridge.sent(method).map(m=>m.params)).toEqual([{threadId:thread.id,turnId}]);
    expect(harness.turns(thread)).toHaveLength(1);
    await field(page).press("Control+Shift+Enter");
    await expect(rows(page)).toHaveCount(0);
    await expect(field(page)).toHaveValue("My next draft");
    expect(bridge.sent("thread/queue/start")).toHaveLength(1);
    expect(harness.turns(thread)).toHaveLength(2);
  }finally{stalled.go();await harness.close()}
});

test("CONV-STOP-01: the Stop command with a draft cancels a checkpoint, then targets one running turn without touching text or files",async({page})=>{
  const checkpoint=gate(),running=gate();
  const {harness,script}=await startScriptedRelay({submit:{checkpoint:async()=>{await checkpoint.at(null);return {id:"point"}}}});
  try{
    const thread=harness.seedThread("Parser");
    const bridge=await bridgeToRelay(page,harness);
    await open(page,thread.id);
    await send(page,"Read the file");await checkpoint.reached;
    await field(page).fill("Then fix it");
    await field(page).press(stopKey);await field(page).press(stopKey);
    await expect(field(page)).toHaveValue("Read the file\n\nThen fix it");
    expect(bridge.sent("trebell/submission/cancel")).toHaveLength(1);
    expect(harness.turns(thread)).toHaveLength(0);
    checkpoint.go();
    script.push(async request=>{await running.at(request);return {text:"done"}});
    await send(page,"Read it");await running.reached;
    const turnId=harness.turns(thread)[0].id;
    await field(page).fill("Draft");await attach(page,"next.txt");
    await field(page).press(stopKey);await field(page).press(stopKey);
    await expect(hook(page,"turn.working")).toHaveAttribute("data-tb-outcome","stopped");
    expect(bridge.sent("turn/interrupt").map(m=>m.params)).toEqual([{threadId:thread.id,turnId}]);
    await expect(field(page)).toHaveValue("Draft");
    await expect(hook(page,"composer.chip")).toContainText("next.txt");
  }finally{checkpoint.go();running.go();await harness.close()}
});

test("COMPOSER-QUEUE-01: Send now moves one queued follow-up inside the running turn",async({page})=>{
  const {harness,script}=await startScriptedRelay();
  const first=gate(),next=gate();
  try{
    const thread=harness.seedThread("Parser");
    script.push(async request=>{await first.at(request);return {text:"started"}},async request=>{await next.at(request);return {text:"done"}});
    const bridge=await bridgeToRelay(page,harness);
    await open(page,thread.id);
    await send(page,"Read the file");await first.reached;
    await send(page,"Look at the tests too","queue");
    await expect(rows(page)).toHaveCount(1);
    await hook(page,"queue.sendNow").dblclick();
    await expect(page.locator('[data-tb="turn.item"][data-tb-state="steered"]')).toContainText("Look at the tests too");
    await expect(rows(page)).toHaveCount(0);
    expect(bridge.sent("thread/queue/delete")).toHaveLength(1);
    expect(bridge.sent("turn/steer")).toHaveLength(1);
    expect(bridge.sent("thread/queue/start")).toHaveLength(0);
    expect(harness.turns(thread)).toHaveLength(1);
  }finally{first.go();next.go();await harness.close()}
});

test("COMPOSER-QUEUE-01 c: Stop starts none of the queued messages, which wait for the person also after a reload; the one sent now runs and the rest go on after it",async({page})=>{
  const {harness,script}=await startScriptedRelay();
  const first=gate(),alpha=gate();
  try{
    const thread=harness.seedThread("Parser");
    script.push(async request=>{await first.at(request);return {text:"Too late"}},async request=>{await alpha.at(request);return {text:"Alpha done"}},()=>({text:"Beta done"}));
    await bridgeToRelay(page,harness);
    await open(page,thread.id);
    await send(page,"Start here");await first.reached;
    for(const [index,text] of ["Queued alpha","Queued beta"].entries()){await send(page,text,"queue");await expect(rows(page)).toHaveCount(index+1)}
    await field(page).fill("My unsent draft");
    await expect(hook(page,"queue")).toHaveAttribute("data-tb-state","following");
    await field(page).press(stopKey);
    await expect(hook(page,"turn.working")).toHaveAttribute("data-tb-outcome","stopped");
    const holds=async()=>{
      await expect(hook(page,"queue")).toHaveAttribute("data-tb-state","waiting");
      await expect(hook(page,"queue")).toContainText("These messages are waiting. Send one now or finish another turn to continue.");
      await expect(rows(page).locator("span").first()).toHaveText("Queued alpha");
      await expect(rows(page).last()).toContainText("Queued beta");
      await expect(field(page)).toHaveValue("My unsent draft");
      await wait(600);
      expect(harness.turns(thread),"no turn started by itself").toHaveLength(1);
      await expect(rows(page)).toHaveCount(2);
    };
    await holds();
    await page.reload();
    await holds();
    await hook(page,"queue.sendNow").first().click();await alpha.reached;
    await expect(rows(page)).toHaveCount(1);
    await expect(rows(page)).toContainText("Queued beta");
    await expect(hook(page,"queue")).toHaveAttribute("data-tb-state","following");
    alpha.go();
    await expect(page.locator('[data-tb="turn.working"][data-tb-outcome="finished"]')).toHaveCount(2);
    await expect(hook(page,"queue")).toHaveCount(0);
    await expect(field(page)).toHaveValue("My unsent draft");
    expect(harness.turns(thread).map(turn=>turn.items[0].content[0].text)).toEqual(["Start here","Queued alpha","Queued beta"]);
  }finally{first.go();alpha.go();await harness.close()}
});

test("CONV-STOP-01 h, COMPOSER-QUEUE-01: a Stop the server refuses says why beside the button, which is Stop again, and leaves the turn running and the queue to go on by itself once the turn ends",async({page})=>{
  const {harness,script}=await startScriptedRelay();
  const first=gate();
  try{
    const thread=harness.seedThread("Parser");
    script.push(async request=>{await first.at(request);return {text:"First done"}},()=>({text:"Alpha done"}));
    await bridgeToRelay(page,harness,{answer:sent=>sent.method==="turn/interrupt"?{error:{code:-32000,message:"The interrupt did not go through"}}:null});
    await open(page,thread.id);
    await send(page,"Start here");await first.reached;
    await send(page,"Queued alpha","queue");await expect(rows(page)).toHaveCount(1);
    await hook(page,"turn.stop").click();
    await expect(hook(page,"turn.stopNote")).toHaveText("Could not stop the turn. The interrupt did not go through");
    await expect(hook(page,"turn.stop")).toHaveAttribute("data-tb-state","stop");
    await expect(hook(page,"turn.working")).toHaveAttribute("data-tb-state","working");
    await expect(hook(page,"queue")).toHaveAttribute("data-tb-state","following");
    first.go();
    await expect(page.locator('[data-tb="turn.working"][data-tb-outcome="finished"]')).toHaveCount(2);
    await expect(hook(page,"queue")).toHaveCount(0);
    await expect(hook(page,"turn.stopNote")).toHaveCount(0);
    expect(harness.turns(thread).map(turn=>turn.items[0].content[0].text)).toEqual(["Start here","Queued alpha"]);
  }finally{first.go();await harness.close()}
});

test("COMPOSER-QUEUE-01, CONV-MSG-01: a queued message's file goes with it and shows under it, sent now into the running turn or started by the queue above its answer, each once, also after a reload",async({page})=>{
  const {harness,script}=await startScriptedRelay();
  const first=gate(),second=gate();
  try{
    const thread=harness.seedThread("Parser");
    script.push(async request=>{await first.at(request);return {text:"Started"}},async request=>{await second.at(request);return {text:"Used the notes"}},()=>({text:"I see the screenshot"}));
    await bridgeToRelay(page,harness);
    const files=await keepFiles(page,harness);
    await open(page,thread.id);
    await send(page,"Start here");await first.reached;
    await files.add("notes.txt");await send(page,"Use these notes","queue");
    await files.add("shot.png");await send(page,"And this screenshot","queue");
    await expect(rows(page)).toHaveCount(2);
    await expect(rows(page).first()).toContainText("1 file");
    await expect(hook(page,"composer.chip")).toHaveCount(0);
    await hook(page,"queue.sendNow").first().click();
    const steered=page.locator('[data-tb="turn.item"][data-tb-state="steered"]');
    await expect(hook(steered,"message.file")).toHaveText("notes.txt");
    await expect(rows(page)).toHaveCount(1);
    first.go();second.go();
    const lines=page.locator('[data-tb="turn.working"][data-tb-outcome="finished"]');
    await expect(lines).toHaveCount(2);
    await expect(hook(page,"queue")).toHaveCount(0);
    const check=async()=>{
      await expect(lines).toHaveCount(2);
      await expect(said(page)).toHaveText(["Start here",/Use these notes/,"Used the notes",/^And this screenshot/,"I see the screenshot"]);
      await expect(said(page).nth(1).locator('[data-tb="message.file"]')).toHaveText("notes.txt");
      await expect(said(page).nth(3).locator('[data-tb="message.file"]')).toHaveText("shot.png");
      await expect(said(page).nth(3).locator('[data-tb="message.file"]')).toHaveAttribute("data-tb-file-kind","image");
      await expect(hook(page,"message.file")).toHaveCount(2);
    };
    await check();
    await page.reload();
    await check();
    expect(harness.turns(thread)).toHaveLength(2);
  }finally{first.go();second.go();await harness.close()}
});

test("COMPOSER-SENT-01 b, COMPOSER-FOLLOW-01: a message whose files are gone, sent on its own or while a turn runs, gives its draft back without them, names them once and starts nothing; the next press sends or queues it with the file still there",async({page})=>{
  const {harness,script}=await startScriptedRelay({submit:checkFiles});
  const running=gate();
  try{
    const thread=harness.seedThread("Parser");
    script.push(async request=>{await running.at(request);return {text:"The plan is fine"}},()=>({text:"So is this one"}));
    const bridge=await bridgeToRelay(page,harness);
    const files=await keepFiles(page,harness);
    await open(page,thread.id);
    const chip=hook(page,"composer.chip"),note=hook(page,"composer.note");
    for(const [mode,gone,kept,words] of [["send",["log.txt","shot.png"],"plan.txt","2 attached files (log.txt, shot.png) are gone. Attach them again or remove them to send."],["queue",["trace.txt"],"notes.txt","The attached file trace.txt is gone. Attach it again or remove it to send."]]){
      const turns=harness.turns(thread).length,text=mode==="send"?"Is the plan fine?":"And the notes?";
      for(const name of [...gone,kept])await files.add(name);
      for(const name of gone)await rm(files.at(name));
      await send(page,text,mode);
      await expect(note).toHaveText(`Your message was not sent. ${words}`);
      await expect(note).toHaveCount(1);
      await expect(chip).toHaveCount(1);
      await expect(chip).toContainText(kept);
      await expect(field(page)).toHaveValue(text);
      await expect(page.locator('[data-tb="turn.item"][data-tb-kind="userMessage"]').filter({hasText:text})).toHaveCount(0);
      await expect(rows(page)).toHaveCount(0);
      expect(harness.turns(thread),"nothing started").toHaveLength(turns);
      await expect(button(page)).toHaveAttribute("data-tb-state","ready");
      await field(page).press("Enter");
      await expect(note).toHaveCount(0);
      if(mode==="send"){
        await running.reached;
        await expect(page.locator('[data-tb="turn.item"][data-tb-kind="userMessage"]').locator('[data-tb="message.file"]')).toHaveText(kept);
      }else{await expect(rows(page)).toContainText(text);await expect(rows(page)).toContainText("1 file")}
      await expect(chip).toHaveCount(0);
    }
    running.go();
    await expect(page.locator('[data-tb="turn.working"][data-tb-outcome="finished"]')).toHaveCount(2);
    expect(bridge.sent("trebell/turn/submit")).toHaveLength(4);
    expect(harness.turns(thread)).toHaveLength(2);
  }finally{running.go();await harness.close()}
});

test("COMPOSER-SENT-01, WIRE-SUBMIT-04: a picture that goes after the server checked the message's files stops the send before its turn, by its name, and the draft comes back with what it had",async({page})=>{
  const {harness}=await startScriptedRelay({submit:{validateAttachments:async({paths})=>{for(const path of paths)await rm(path)}}});
  try{
    const thread=harness.seedThread("Parser");
    await bridgeToRelay(page,harness);
    const files=await keepFiles(page,harness);
    await open(page,thread.id);
    await files.add("shot.png");await send(page,"What is in this screenshot?");
    await expect(hook(page,"composer.note")).toHaveText('Your message was not sent. The attached image "shot.png" is no longer on this computer. Attach it again.');
    await expect(field(page)).toHaveValue("What is in this screenshot?");
    await expect(hook(page,"composer.chip")).toContainText("shot.png");
    await expect(hook(page,"turn.stop")).toHaveCount(0);
    await expect(page.locator('[data-tb="turn.item"]')).toHaveCount(0);
    expect(harness.turns(thread)).toHaveLength(0);
    // Without the picture the message goes.
    await hook(page,"composer.chipRemove").click();
    await send(page,"Never mind");
    await expect(page.locator('[data-tb="turn.working"][data-tb-outcome="finished"]')).toHaveCount(1);
  }finally{await harness.close()}
});

test("COMPOSER-QUEUE-01 i: a queued message whose picture is gone when its turn comes stays first and says why, also after a reload, with no turn of its own; Send now names the file and takes it off, and the next press sends it",async({page})=>{
  const {harness,script}=await startScriptedRelay();
  const first=gate();
  try{
    const thread=harness.seedThread("Parser");
    script.push(async request=>{await first.at(request);return {text:"The form has two fields"}},()=>({text:"No picture, then"}),()=>({text:"Docs done"}));
    await bridgeToRelay(page,harness);
    const files=await keepFiles(page,harness);
    await open(page,thread.id);
    await send(page,"Describe the form");await first.reached;
    await files.add("shot.png");await send(page,"And this screenshot?","queue");
    await send(page,"Then the docs","queue");
    await expect(rows(page)).toHaveCount(2);
    await rm(files.at("shot.png"));
    first.go();
    const why=hook(rows(page).first(),"queue.notSent");
    const check=async()=>{
      await expect(why).toHaveText('Not sent. The attached image "shot.png" is no longer on this computer. Attach it again.');
      await expect(hook(page,"queue.notSent")).toHaveCount(1);
      await expect(hook(page,"queue")).toHaveAttribute("data-tb-state","waiting");
      await expect(rows(page).first()).toContainText("And this screenshot?");
      await expect(rows(page).last()).toContainText("Then the docs");
      await expect(hook(page,"turn.working")).toHaveCount(1);
      await expect(hook(page,"turn.working")).toHaveAttribute("data-tb-outcome","finished");
      await expect(hook(page,"turn.error")).toHaveCount(0);
      expect(harness.turns(thread)).toHaveLength(1);
    };
    await check();
    await page.reload();
    await check();
    await hook(page,"queue.sendNow").first().click();
    await expect(hook(page,"queue").locator('[data-tb="composer.note"]')).toHaveText("Not sent. Missing files: shot.png.");
    await expect(why).toHaveCount(0);
    await expect(rows(page).first()).not.toContainText("1 file");
    expect(harness.turns(thread)).toHaveLength(1);
    await hook(page,"queue.sendNow").first().click();
    await expect(page.locator('[data-tb="turn.working"][data-tb-outcome="finished"]')).toHaveCount(3);
    await expect(hook(page,"queue")).toHaveCount(0);
    expect(harness.turns(thread).map(turn=>turn.items[0].content[0].text)).toEqual(["Describe the form","And this screenshot?","Then the docs"]);
  }finally{first.go();await harness.close()}
});

test("COMPOSER-FOLLOW-01: Steer sends a file inside the live turn with one submit",async({page})=>{
  const {harness,script}=await startScriptedRelay();
  const start=gate(),after=gate();
  try{
    const thread=harness.seedThread("Parser"),path=join(harness.repo,"notes.txt");
    await writeFile(path,"More context");
    await page.route("**/api/attachments/blob",route=>route.fulfill({json:{name:"notes.txt",path,size:12,mime:"text/plain"}}));
    script.push(async request=>{await start.at(request);return {text:"started"}},async request=>{await after.at(request);return {text:"done"}});
    const bridge=await bridgeToRelay(page,harness);
    await open(page,thread.id,{followUpMode:"steer"});
    await send(page,"Start here");await start.reached;
    await attach(page,"notes.txt");await send(page,"Use these notes","steer");
    const steered=page.locator('[data-tb="turn.item"][data-tb-state="steered"]');
    await expect(steered).toContainText("Use these notes");
    await expect(steered.locator('[data-tb="message.file"]')).toContainText("notes.txt");
    expect(bridge.sent("trebell/turn/submit").map(m=>m.params.followUp)).toEqual([null,"steer"]);
    expect(bridge.sent("turn/steer")).toEqual([]);
  }finally{start.go();after.go();await harness.close()}
});

test("CONV-REPLACED-01 d: a message steered into a streaming Native turn folds the text it cut off, with why, and the steered call streams from its first character",async({page})=>{
  const {harness,script}=await startScriptedRelay();
  const cut=gate(),answering=gate(),old="The offsets count from the start of the file",next=["Columns count ","from the start of the line."];
  try{
    const thread=harness.seedThread("Parser");
    script.push(
      async(request,stream)=>{stream({type:"text",delta:old});await cut.at(request);return {text:old}},
      async(request,stream)=>{stream({type:"text",delta:next[0]});await answering.at(request);stream({type:"text",delta:next[1]});return {text:next.join("")}},
    );
    await bridgeToRelay(page,harness);
    await open(page,thread.id,{followUpMode:"steer"});
    await send(page,"Where do the offsets count from?");await cut.reached;
    const texts=page.locator('[data-tb="turn.item"][data-tb-kind="textSegment"]'),replaced=hook(page,"turn.replaced");
    await expect(texts).toHaveText([old]);
    await send(page,"I mean the columns","steer");await answering.reached;
    await expect(replaced).toHaveAttribute("data-tb-reason","steer");
    await expect(replaced).toHaveAttribute("aria-expanded","false");
    await expect(replaced).toContainText("You steered the turn");
    await expect(texts.last()).toHaveText(next[0].trim());
    await expect(page.getByText(old)).toHaveCount(0);
    expect(await hook(page,"turn.item").evaluateAll(rows=>rows.map(row=>row.dataset.tbKind))).toEqual(["userMessage","textSegment","userMessage","textSegment"]);
    answering.go();
    // The turn folds with the steered call's answer alone in view; the replaced text is never the answer.
    await expect(hook(page,"turn.working")).toHaveAttribute("data-tb-outcome","finished");
    await expect(texts).toHaveText([next.join("")]);
    await expect(texts).toHaveAttribute("data-tb-phase","final");
  }finally{cut.go();answering.go();await harness.close()}
});

// Hold individual reads, changes and replies without replacing the page's own socket or composer.
async function scripted(page,initial,{handlers={},mode="queue",resume=null}={}){
  const feed=standInFeed([feedRecord("a",{run:"working"}),feedRecord("b")]);
  const queue=[...initial];
  const turn={id:"run",status:"inProgress",itemsView:"full",items:[{id:"user",type:"userMessage",content:[{type:"text",text:"Start here"}]}]};
  const changed=()=>socket.frame("thread/queue/changed",{threadId:"a"});
  const socket=await agentStandIn(page,{features:[...WITH_FEED,"submit"],answer:async(method,p)=>{
    if(handlers[method])return handlers[method](p,queue,changed);
    if(method==="trebell/threads/list")return feed.list(p);
    if(method==="thread/resume"||method==="thread/read"){
      if(resume)await resume.at(null);
      return {thread:storedThread(p.threadId,{model:"gpt-5.6",providerMeta:{permissionProfile:"supervised"}}),liveTurn:p.threadId==="a"?turn:null};
    }
    if(method==="thread/turns/list")return {data:p.threadId==="a"?[turn]:[],nextCursor:null};
    if(method==="thread/queue/list")return {data:p.threadId==="a"?queue:[],nextCursor:null};
    const at=queue.findIndex(item=>item.id===p.queuedSubmissionId);
    if(method==="thread/queue/delete"){if(at>=0)queue.splice(at,1);changed();return {deleted:at>=0}}
    if(method==="thread/queue/update"){queue[at]={...queue[at],input:p.input};changed();return {queuedSubmission:queue[at]}}
    if(method==="thread/queue/reorder"){queue.splice(0,queue.length,...p.queuedSubmissionIds.map(id=>queue.find(q=>q.id===id)));changed();return {}}
    if(method==="thread/queue/add"){const added={...p,id:"restored"};queue.push(added);changed();return {queuedSubmission:added}}
    if(method==="turn/steer")return {accepted:true,turnId:"run"};
    return {};
  }});
  await open(page,"a",{followUpMode:mode});
  return {socket,queue,turn,changed,feed};
}

test("CONV-STOP-01: a dropped interrupt without a stopping phase stays retryable, and only an explicit unanswered result offers Force stop",async({page})=>{
  const ignored=gate();
  let attempts=0;
  try{
    const {socket}=await scripted(page,[],{handlers:{"turn/interrupt":async()=>{
      if(++attempts===1)await ignored.at(null);
      return {ok:true,unanswered:true};
    }}});
    const stop=hook(page,"turn.stop");
    await expect(stop).toHaveAttribute("data-tb-state","stop");
    await field(page).fill("Unsent draft");
    await field(page).press(stopKey);await field(page).press(stopKey);await ignored.reached;
    await field(page).fill("");await expect(stop).toHaveAttribute("data-tb-state","stopping");
    expect(socket.sent("turn/interrupt").map(m=>m.params)).toEqual([{threadId:"a",turnId:"run"}]);
    await socket.sockets[0].close();
    await expect.poll(()=>socket.sent("thread/turns/list").length).toBe(2);
    await expect(stop).toHaveAttribute("data-tb-state","stop");
    await expect(hook(page,"turn.forceStop")).toHaveCount(0);
    await stop.click();
    await expect(hook(page,"turn.forceStop")).toBeVisible();
    expect(socket.sent("turn/interrupt")).toHaveLength(2);
  }finally{ignored.go()}
});

test("CONV-STOP-01: Stop is unavailable on the cached turn until reconnect confirms a live turn",async({page})=>{
  const resume=gate();let reconnect=false;
  const old={id:"old",status:"inProgress",items:[{id:"user",type:"userMessage",content:[textInput("Earlier")]}]};
  const current={...old,id:"current"};
  try{
    const {socket}=await scripted(page,[],{handlers:{
      "thread/resume":async()=>{
        if(reconnect)await resume.at(null);
        return {thread:storedThread("a",{model:"gpt-5.6",providerMeta:{permissionProfile:"supervised"}}),liveTurn:reconnect?current:old};
      },
      "thread/turns/list":()=>({data:reconnect?[current,{...old,status:"completed"}]:[old],nextCursor:null}),
    }});
    const stop=hook(page,"turn.stop");
    await expect(stop).toBeEnabled();
    reconnect=true;await socket.sockets[0].close();await resume.reached;
    await expect(hook(page,"layout.shell")).toHaveAttribute("data-tb-connection","ready");
    await expect(stop).toBeDisabled();
    await field(page).press(stopKey);
    await field(page).fill("Keep this");await field(page).press(stopKey);
    expect(socket.sent("turn/interrupt")).toHaveLength(0);
    await field(page).fill("");resume.go();await expect(stop).toBeEnabled();
    await stop.click();
    await expect.poll(()=>socket.sent("turn/interrupt").map(m=>m.params)).toEqual([{threadId:"a",turnId:"current"}]);
  }finally{resume.go()}
});

test("COMPOSER-QUEUE-01: a classic edit blocks clicks and the shortcut until the new files arrive",async({page})=>{
  const delayed=gate();let reads=0;
  try{
    const {socket,queue,changed}=await scripted(page,[queued("one","Before",[named("old.txt")])],{handlers:{
      "thread/queue/list":async(_params,items)=>{if(++reads===2)await delayed.at(null);return {data:items,nextCursor:null}},
    }});
    await expect(rows(page)).toHaveCount(1);
    queue[0]=queued("one","From classic",[named("latest.txt")]);changed();await delayed.reached;
    for(const action of ["queue.sendNow","queue.edit","queue.remove"])await expect(hook(page,action)).toBeDisabled();
    await field(page).press("Control+Shift+Enter");
    delayed.go();await expect(rows(page)).toContainText("From classic");
    await hook(page,"queue.edit").click();
    await expect(hook(page,"composer.chip")).toContainText("latest.txt");
    expect(socket.sent("thread/queue/delete")).toHaveLength(0);
    expect(socket.sent("turn/steer")).toHaveLength(0);
  }finally{delayed.go()}
});

test("COMPOSER-QUEUE-01: the first row reads Sending while the server starts it and a key cannot also start it",async({page})=>{
  const {socket,turn,feed}=await scripted(page,[queued("first","First")]);
  await expect(rows(page)).toHaveCount(1);
  socket.frame("turn/completed",{threadId:"a",turn:{...turn,status:"completed"}});
  socket.frame("trebell/threads/changed",feed.change("a",{run:"starting"}));
  await expect(rows(page)).toHaveAttribute("data-tb-state","sending");
  await expect(hook(page,"queue.sendNow")).toBeDisabled();
  await field(page).press("Control+Shift+Enter");
  expect(socket.sent("thread/queue/start")).toEqual([]);
});

test("COMPOSER-QUEUE-01: edit, Escape, save, reorder and double Remove keep the ordinary draft and its own files",async({page})=>{
  const {socket,queue}=await scripted(page,[queued("one","First",[named("one.txt")]),queued("two","Second")]);
  await expect(rows(page)).toHaveCount(2);
  await field(page).fill("Keep mine");await attach(page,"mine.txt");
  const edit=hook(page,"queue.edit");
  await edit.first().click();
  await expect(hook(page,"composer.editing")).toContainText("Editing a queued message");
  await expect(edit.last()).toBeDisabled();
  await expect(field(page)).toHaveValue("First");
  await expect(hook(page,"composer.chip")).toHaveCount(1);
  await expect(hook(page,"composer.chip")).toContainText("one.txt");
  await field(page).fill("Not this");await field(page).press("Escape");
  await expect(field(page)).toHaveValue("Keep mine");
  await expect(hook(page,"composer.chip")).toContainText("mine.txt");
  expect(socket.sent("thread/queue/update")).toHaveLength(0);
  await edit.first().click();await field(page).fill("New first");await attach(page,"extra.txt");
  await row(page,"b").click();await expect(field(page)).toHaveValue("");await expect(rows(page)).toHaveCount(0);
  await row(page,"a").click();await expect(field(page)).toHaveValue("New first");
  await field(page).press("Enter");
  await expect(rows(page).first()).toContainText("New first");
  await expect(field(page)).toHaveValue("Keep mine");
  await expect(hook(page,"composer.chip")).toHaveCount(1);
  await expect(hook(page,"composer.chip")).toContainText("mine.txt");
  expect(queue[0].input.map(part=>part.text||part.path.split(/[\\/]/).pop())).toEqual(["New first","one.txt",expect.stringContaining("extra.txt")]);
  await hook(page,"queue.menu").first().click();await hook(page,"queue.down").click();
  await expect(rows(page).first()).toContainText("Second");
  await hook(page,"queue.remove").first().dblclick();
  await expect(rows(page)).toHaveCount(1);await expect(rows(page)).toContainText("New first");
  expect(socket.sent("thread/queue/delete")).toHaveLength(1);
  expect(socket.sent("trebell/turn/submit")).toEqual([]);
});

test("COMPOSER-QUEUE-01 e, COMPONENT-PRESS-01: Enter held on a queued message's Remove takes away that message alone and leaves the keyboard on the next one's Remove, where a press of its own takes that one",async({page})=>{
  const {socket}=await scripted(page,[queued("one","First"),queued("two","Second"),queued("three","Third")]);
  await expect(rows(page)).toHaveCount(3);
  const remove=hook(page,"queue.remove");
  await expect(remove.first()).toBeEnabled();
  await remove.first().focus();
  await page.keyboard.down("Enter");
  for(let repeat=0;repeat<12;repeat+=1){await wait(33);await page.keyboard.down("Enter")}
  await page.keyboard.up("Enter");
  await expect(rows(page)).toHaveCount(2);
  await expect(rows(page).first()).toContainText("Second");
  expect(socket.sent("thread/queue/delete")).toHaveLength(1);
  await expect(remove.first()).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(rows(page)).toHaveCount(1);
  await expect(rows(page)).toContainText("Third");
  await expect(remove).toBeFocused();
});

test("COMPOSER-QUEUE-01: check files before Send now, remove only the lost one, and put a refused steer back",async({page})=>{
  let checks=0;
  await page.route("**/api/attachments/validate",route=>{
    const paths=route.request().postDataJSON().paths;
    return ++checks===1?route.fulfill({status:400,json:{missing:[named("gone.txt").path],error:"File missing"}}):route.fulfill({json:{files:paths.map(path=>({path}))}});
  });
  const {socket,queue}=await scripted(page,[queued("one","First",[named("gone.txt"),named("kept.txt")])],{handlers:{"turn/steer":()=>{throw rpcError("Turn already ended.")}}});
  await expect(rows(page)).toHaveCount(1);
  await field(page).fill("Do not replace");
  await hook(page,"queue.sendNow").click();
  await expect(hook(page,"composer.note")).toContainText("gone.txt");
  expect(socket.sent("turn/steer")).toHaveLength(0);expect(socket.sent("thread/queue/delete")).toHaveLength(0);
  expect(queue[0].input).toEqual([textInput("First"),named("kept.txt")]);
  await field(page).press("Control+Shift+Enter");
  await expect(hook(page,"composer.note")).toContainText("Turn already ended.");
  await expect(rows(page)).toHaveAttribute("data-tb-queue-id","restored");
  expect(socket.sent("turn/steer").map(m=>m.params)).toEqual([expect.objectContaining({threadId:"a",expectedTurnId:"run",input:queue[0].input})]);
  expect(socket.sent("thread/queue/add")).toHaveLength(1);
  await expect(field(page)).toHaveValue("Do not replace");
});

test("COMPOSER-QUEUE-01: a lost steer answer never sends twice and leaves text and files in the right composer",async({page})=>{
  const steer=gate();
  try{
    await page.route("**/api/attachments/validate",route=>route.fulfill({json:{files:[named("kept.txt")]}}));
    const {socket}=await scripted(page,[queued("one","First",[named("kept.txt")])],{handlers:{"turn/steer":async()=>{await steer.at(null);return {accepted:true}}}});
    await expect(rows(page)).toHaveCount(1);
    await field(page).fill("My draft");await hook(page,"queue.sendNow").click();await steer.reached;
    await expect(rows(page)).toHaveAttribute("data-tb-state","sending");
    await socket.sockets[0].close();
    await expect(field(page)).toHaveValue("First\n\nMy draft");
    await expect(hook(page,"composer.chip")).toContainText("kept.txt");
    await expect(hook(page,"composer.note")).toContainText("Check the conversation");
    await expect(hook(page,"layout.shell")).toHaveAttribute("data-tb-connection","ready");
    expect(socket.sent("turn/steer")).toHaveLength(1);expect(socket.sent("thread/queue/add")).toEqual([]);
  }finally{steer.go()}
});

test("COMPOSER-QUEUE-01: delayed save, disconnect and a second press cannot consume a later edit or send it as chat",async({page})=>{
  const save=gate();
  const {socket}=await scripted(page,[queued("one","First")],{handlers:{"thread/queue/update":async(p,queue,changed)=>{
    await save.at(null);queue[0]={...queue[0],input:p.input};changed();return {queuedSubmission:queue[0]};
  }}});
  await expect(rows(page)).toHaveCount(1);
  await field(page).fill("Set aside");await hook(page,"queue.edit").click();
  await field(page).fill("Saved text");await field(page).press("Enter");await save.reached;
  await field(page).fill("Later edit");await field(page).press("Enter");save.go();
  await expect(rows(page)).toContainText("Saved text");await expect(field(page)).toHaveValue("Later edit");
  await socket.sockets[0].close();
  await expect(hook(page,"layout.shell")).not.toHaveAttribute("data-tb-connection","ready");
  await field(page).press(stopKey);await expect(hook(page,"turn.stopNote")).toContainText("connection");
  await expect(hook(page,"layout.shell")).toHaveAttribute("data-tb-connection","ready");
  await expect(field(page)).toHaveValue("Later edit");
  await hook(page,"queue.cancel").click();await expect(field(page)).toHaveValue("Set aside");
  expect(socket.sent("thread/queue/update")).toHaveLength(1);
  expect(socket.sent("trebell/turn/submit")).toEqual([]);expect(socket.sent("turn/interrupt")).toEqual([]);
});

test("COMPOSER-FOLLOW-01: a held thread read blocks Steer and Send now, then a refused steer restores only its own draft",async({page})=>{
  const resume=gate();
  try{
    const {socket,turn}=await scripted(page,[queued("one","First")],{mode:"steer",resume,handlers:{"trebell/turn/submit":()=>({submissionId:"sub"})}});
    await resume.reached;
    socket.frame("turn/started",{threadId:"a",turn});
    await field(page).fill("From here");
    await expect(button(page)).toHaveAttribute("data-tb-reason","opening");
    await field(page).press("Enter");await field(page).press("Control+Shift+Enter");
    expect(socket.sent("trebell/turn/submit")).toEqual([]);expect(socket.sent("thread/queue/delete")).toEqual([]);
    resume.go();await expect(button(page)).toHaveAttribute("data-tb-mode","steer");
    await attach(page,"draft.txt");await send(page,"From here","steer");
    await expect.poll(()=>socket.sent("trebell/turn/submit").length).toBe(1);
    const asked=socket.sent("trebell/turn/submit")[0].params;
    expect(asked.permissionMode).toBe("supervised");
    await field(page).fill("Later");await row(page,"b").click();
    socket.frame("trebell/submission/failed",{submissionId:"sub",threadId:"a",reason:"refused",error:{code:"steer-refused",message:"Turn ended."},draft:asked.draft});
    await expect(field(page)).toHaveValue("");await expect(hook(page,"composer.chip")).toHaveCount(0);
    await row(page,"a").click();await expect(field(page)).toHaveValue("From here\n\nLater");
    await expect(hook(page,"composer.chip")).toContainText("draft.txt");
    await expect(hook(page,"composer.note")).toContainText("Turn ended.");
  }finally{resume.go()}
});
