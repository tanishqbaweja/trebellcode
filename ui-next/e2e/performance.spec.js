import { test as base, expect } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { markdownReply } from "../../scripts/perf/lib/fake-openai.mjs";
import { commandItem, replyItem } from "../../ui/e2e/relay-history-harness.js";
import { FIRST_REPLY_PIECES } from "../src/player/conversation-sequences.ts";
import { hook } from "./helpers.js";
import { countCommits, watchTextNodes, withoutStates } from "./perf-helpers.js";
import { bridgeToRelay, gate, routeNativeModels, startScriptedRelay, streamText } from "./relay-bridge.js";

// The whole app at /next/, on the same relay as the live turn tests. The bridge sees the page's requests on the routed socket,
// including those on a replacement after a reconnect. Playwright sees any other sockets directly. Server pushes are not requests.
const test=base.extend({
  relay:async({page},use)=>{
    const {harness,script}=await startScriptedRelay();
    try{
      const http=[],sockets=[];
      page.on("request",request=>{
        const url=new URL(request.url());
        if(/^https?:$/.test(url.protocol))http.push(`${request.method()} ${url.pathname}`);
      });
      page.on("websocket",socket=>{
        if(new URL(socket.url()).pathname==="/api/agent/ws")return;
        socket.on("framesent",({payload})=>{
          let message;
          try{message=JSON.parse(String(payload))}catch{}
          if(message?.id!==undefined&&!message.method)return;
          sockets.push(message?.method||new URL(socket.url()).pathname);
        });
      });
      const bridge=await bridgeToRelay(page,harness,{answer:request=>{sockets.push(request.method);return null}});
      await routeNativeModels(page);
      await use({harness,script,bridge,http,sockets,reset(){http.length=0;sockets.length=0}});
    }finally{await harness.close()}
  },
});

const row=(page,id)=>page.locator(`[data-tb="sidebar.row"][data-tb-thread-id="${id}"]`);
const input=page=>hook(page,"composer.input");
const history=(page,shown)=>hook(page,"turn.item").filter({hasText:shown});
const settle=async page=>{await page.mouse.move(2,2);await page.waitForTimeout(1500)};
async function home(page){
  await page.goto("/next/");
  await expect(hook(page,"layout.shell")).toHaveAttribute("data-tb-connection","ready");
  await expect(hook(page,"start")).toBeVisible();
}
async function send(page){
  await input(page).fill("How does the relay order turns?");
  await expect(hook(page,"composer.send")).toHaveAttribute("data-tb-state","ready");
  await input(page).press("Enter");
}

const short=name=>({name,shown:`${name}: each turn in order.`,turns:[{user:"Say how the relay orders turns",items:[replyItem("short-"+name,`${name}: each turn in order.`)]}]});
const forty=()=>({name:"Forty turns",shown:"turn 39 in order",turns:Array.from({length:40},(_,i)=>({
  user:`Turn ${i}: say how the relay keeps the order of items.`,
  items:[commandItem(`command-${i}`,"npm test",{output:`ok ${i}\n`}),replyItem(`reply-${i}`,`The relay keeps **turn ${i}** in order.\n\n- It writes \`item/completed\` once.\n- A reload reads the same history.`)],
}))});
async function open(page,thread){
  await row(page,thread.id).click();
  await expect(history(page,thread.shown)).toBeVisible();
}
function seed(relay,thread){
  const {id}=relay.harness.seedThread(thread.name,thread.turns);
  return {id,shown:thread.shown};
}

// Store a finished history in one write. The memory test opens existing threads, so it need not start and finish hundreds of
// turns one at a time before the browser can even begin. Each open still reads the real store through the relay.
function seedHistory({harness},thread){
  const stored=harness.seedThread(thread.name),now=Date.now();
  const turns=thread.turns.map(({user,items},index)=>{
    const id=randomUUID(),startedAtMs=now-(thread.turns.length-index)*1000,startedAt=Math.floor(startedAtMs/1000);
    const message={type:"userMessage",id:`user-${id}`,clientId:null,content:[{type:"text",text:user}]};
    return {id,startedAt,startedAtMs,completedAt:startedAt+1,durationMs:1000,status:"completed",error:null,items:[message,...items]};
  });
  harness.threadStore.update(stored.id,{turns});
  expect(harness.turns(stored)).toHaveLength(turns.length);
  return {id:stored.id,shown:thread.shown};
}

test("PERF-P4: heap, nodes and listeners after 30 more opens of the six warm threads",async({page,relay})=>{
  const threads=[short("First"),short("Second"),forty(),
    {name:"Long reply",shown:"Long reply ends here.",turns:[{user:"Describe the relay",items:[replyItem("long",markdownReply(24_000,{seed:3})+"\n\nLong reply ends here.")]}]},
    {name:"Long replies",shown:"Reply 39 ends here.",turns:Array.from({length:40},(_,i)=>({user:`Describe step ${i}`,items:[replyItem(`long-${i}`,markdownReply(6000,{seed:i})+`\n\nReply ${i} ends here.`)]}))},
    {name:"Three hundred turns",shown:"Assistant message 299",turns:Array.from({length:300},(_,i)=>({user:`User message ${i}: `+"request ".repeat(4+i%7),items:[replyItem(`message-${i}`,`Assistant message ${i}: `+"response ".repeat(10+i%11))]}))},
  ].map(thread=>seedHistory(relay,thread));
  await home(page);
  const cdp=await page.context().newCDPSession(page);
  await cdp.send("Performance.enable");
  await cdp.send("HeapProfiler.enable");
  const measure=async opens=>{
    for(let index=0;index<opens;index++){
      await open(page,threads[index%threads.length]);
      await page.waitForTimeout(300);
    }
    await hook(page,"sidebar.newThread").click();
    await expect(hook(page,"start")).toBeVisible();
    await settle(page);
    // Do not charge the app for the probe's own list of every parse since the last reading.
    await page.evaluate(()=>window.__tbPerf.reset());
    for(let pass=0;pass<2;pass++)await cdp.send("HeapProfiler.collectGarbage");
    const {metrics}=await cdp.send("Performance.getMetrics");
    const value=name=>metrics.find(metric=>metric.name===name).value;
    return {heapBytes:value("JSHeapUsedSize"),nodes:value("Nodes"),listeners:value("JSEventListeners")};
  };
  const before=await measure(threads.length),after=await measure(30);
  const growth={heapBytes:after.heapBytes-before.heapBytes,nodes:after.nodes-before.nodes,listeners:after.listeners-before.listeners};
  console.log("PERF-P4 30 opens:",JSON.stringify({before,after,growth}));
  expect.soft(growth.heapBytes).toBeLessThanOrEqual(1.5*1024*1024);
  expect.soft(growth.nodes).toBeLessThanOrEqual(60);
  expect.soft(growth.listeners).toBeLessThanOrEqual(10);
});

test("PERF-P5: opening an unseen short thread sends at most five requests including sockets",async({page,relay})=>{
  // The first list establishes the feed's baseline. Only the second thread finishes after it, while no window has opened it.
  const first=seed(relay,short("First"));
  await home(page);
  await expect(row(page,first.id)).toHaveAttribute("data-tb-state","idle");
  const second=seed(relay,short("Second"));
  await page.reload();
  await expect(row(page,second.id)).toHaveAttribute("data-tb-state","finished");
  await expect(hook(page,"sidebar.row")).toHaveCount(2);
  await settle(page);
  expect(relay.bridge.sent("thread/resume")).toHaveLength(0);
  relay.reset();
  await open(page,second);
  await page.waitForTimeout(1500);
  const http=relay.http.filter(request=>request.includes(" /api/")),{sockets}=relay;
  const total=http.length+sockets.length;
  console.log("PERF-P5 open:",JSON.stringify({http,sockets,total}));
  expect(sockets).toEqual(expect.arrayContaining(["thread/resume","thread/turns/list","trebell/thread/seen"]));
  expect(total).toBeLessThanOrEqual(5);
});

test("PERF-P5, PRIN-THIN-01: a window that starts with threads listed and one of them shown, and starts again, only reads: it writes no thread, no catalog and no setting back to the server",async({page,relay})=>{
  const thread=seed(relay,short("Shown"));
  for(let index=0;index<12;index+=1)seed(relay,short(`Listed ${index}`));
  await page.goto(`/next/thread/${thread.id}`);
  for(const start of ["the first start","a reload"]){
    if(start==="a reload"){relay.reset();await page.reload()}
    await expect(history(page,thread.shown)).toBeVisible();
    await expect(hook(page,"sidebar.count")).toHaveText("13");
    await settle(page);
    expect(relay.http.filter(request=>!request.startsWith("GET ")),start).toEqual([]);
    const asked=new Set(relay.sockets);
    for(const read of ["initialize","trebell/hello","trebell/threads/list","thread/resume","thread/turns/list","thread/queue/list"])asked.delete(read);
    expect([...asked],start).toEqual([]);
  }
});

test("PERF-P8 (the rows drawn): a thread of 120 turns whose newest ran 300 steps draws only the rows near the view, folded, opened to every step and back at the first one, and a window resized searches the page for nothing",async({page,relay})=>{
  const turns=Array.from({length:120},(_,index)=>({user:`Question ${index}`,items:[commandItem(`command-${index}`,"npm test"),replyItem(`answer-${index}`,`Answer ${index}.`)]}));
  turns.push({user:"Check every part",items:[...Array.from({length:300},(_,index)=>commandItem(`step-${index}`,`node --test part-${index}.test.mjs`)),replyItem("reply-last","All 300 parts pass.")]});
  const thread=seedHistory(relay,{name:"Long thread",shown:"All 300 parts pass.",turns});
  await home(page);await open(page,thread);
  const rows=page.locator('[data-tb="conv.scroller"] [data-tb-row-id]'),step=index=>page.locator(`[data-tb="turn.item"][data-tb-item-id="step-${index}"]`);
  const few=async when=>{
    const ids=await rows.evaluateAll(rows=>rows.map(row=>row.dataset.tbRowId));
    expect(ids.length,when).toBeGreaterThan(3);expect(ids.length,when).toBeLessThan(100);
    expect(new Set(ids).size,`${when}: each row once`).toBe(ids.length);
  };
  await few("as it opens");
  await hook(page,"turn.working").last().click();
  const group=hook(page,"turn.group");
  await expect(group).toHaveAttribute("data-tb-count","300");
  await group.click();
  await expect(step(299)).toHaveCount(1);await expect(step(0)).toHaveCount(0);
  await few("with every step open, at its end");
  const view=await hook(page,"conv.scroller").boundingBox();
  await page.mouse.move(view.x+view.width/2,view.y+view.height/2);
  // Each turn of the wheel is less than the view is high and has landed before the next, so a busy machine cannot pass the first step unseen.
  const scroller=hook(page,"conv.scroller"),top=()=>scroller.evaluate(view=>view.scrollTop);
  for(let turns=0;turns<60&&!await step(0).count();turns++){
    const at=await top();await page.mouse.wheel(0,-600);await expect.poll(top).not.toBe(at);
    await page.evaluate(()=>new Promise(drawn=>requestAnimationFrame(()=>requestAnimationFrame(drawn))));
  }
  await expect(step(0)).toHaveCount(1);
  await expect(step(299)).toHaveCount(0);
  await few("back at the first step");
  // As the window changes size, the list measures the rows it draws and looks for nothing else.
  await page.evaluate(()=>{
    window.searched=[];
    for(const name of ["querySelector","querySelectorAll"])for(const proto of [Element.prototype,Document.prototype]){
      const own=proto[name];
      proto[name]=function(...args){if(this===document||this.closest?.('[data-tb="conv"]'))window.searched.push(`${name} ${args[0]}`);return own.apply(this,args)};
    }
  });
  for(const height of [700,620,560,980]){
    await page.setViewportSize({width:1600,height});
    await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
  }
  expect(await page.evaluate(()=>window.searched)).toEqual([]);
});

for(const screen of ["start","conversation","error"]){
  test(`PERF-P6: no infinite animations or requests at idle on ${screen}`,async({page,relay})=>{
    if(screen==="error"){
      await page.goto("/next/gallery/crash");
      await expect(hook(page,"error.screen")).toBeVisible();
    }else if(screen==="start"){
      await home(page);
    }else{
      const thread=relay.harness.seedThread("Finished turn");
      relay.script.push(()=>({text:"The relay keeps each turn in order."}));
      await home(page);
      await row(page,thread.id).click();
      await expect(hook(page,"thread")).toHaveAttribute("data-tb-thread-id",thread.id);
      await send(page);
      await expect(history(page,"The relay keeps each turn in order.")).toBeVisible();
      await expect(hook(page,"turn.working")).toHaveAttribute("data-tb-state","ended");
    }
    await settle(page);
    const animations=await page.evaluate(()=>document.getAnimations()
      .filter(animation=>animation.playState==="running"&&animation.effect?.getTiming().iterations===Infinity)
      .map(animation=>animation.animationName||animation.constructor.name));
    relay.reset();
    await page.waitForTimeout(10_000);
    const {http,sockets}=relay;
    console.log(`PERF-P6 ${screen}:`,JSON.stringify({animations,http,sockets}));
    expect.soft(animations).toEqual([]);
    expect.soft(http).toEqual([]);
    expect.soft(sockets).toEqual([]);
  });
}

test("The perf build counts real rows, Markdown and every region, and can clear them",async({page,relay})=>{
  const first=seed(relay,short("First"));
  await home(page);
  await open(page,first);
  const id=await history(page,first.shown).getAttribute("data-tb-row-id");
  const before=await page.evaluate(()=>window.__tbPerf);
  expect(before,"the perf build exposes its probe").toBeDefined();
  expect(before.rowRenders[id]).toBeGreaterThan(0);
  expect(before.markdownParses).toContain(first.shown.length);
  for(const region of ["composer","sidebar","header","panel"])expect(before[region+"Renders"],region).toBeGreaterThan(0);
  const after=await page.evaluate(()=>{window.__tbPerf.reset();return window.__tbPerf});
  expect(after).toMatchObject({rowRenders:{},markdownParses:[],composerRenders:0,sidebarRenders:0,headerRenders:0,panelRenders:0});
  expect(Object.keys(after.rowRenders)).toHaveLength(0);

  // A request belongs to the conversation here, not the standalone stack shown while a thread loads.
  const request=hook(hook(page,"conv.scroller"),"turn.request");
  relay.bridge.links.at(-1).ws.send(JSON.stringify({id:"which",method:"item/tool/requestUserInput",
    params:{threadId:first.id,questions:[{id:"runner",question:"Which test runner?"}]}}));
  await expect(request).toBeVisible();
  await expect(request).toHaveAttribute("data-tb-state","waiting");
  const key=await request.getAttribute("data-tb-row-id");
  const draws=()=>page.evaluate(id=>window.__tbPerf.rowRenders[id],key);
  expect.soft(await draws(),"the question drew once").toBe(1);
  await page.evaluate(()=>window.__tbPerf.reset());
  await hook(request,"question.cancel").click();
  await expect(request).toHaveAttribute("data-tb-row-id",key);
  await expect(request).toHaveAttribute("data-tb-state","answered");
  await expect(request).toHaveText("Cancelled");
  expect.soft(await draws(),"the answered line drew once at the same key").toBe(1);
});

// B20 and B23 count Chrome's style work in this page's main frame. Keep the raw trace beside the run, not in the checkout.
async function traceStyles(page,browser,path,action){
  const cdp=await page.context().newCDPSession(page),{frameTree}=await cdp.send("Page.getFrameTree");
  await cdp.detach();
  await browser.startTracing(page,{path,categories:["devtools.timeline"]});
  let buffer,result;
  try{result=await action()}finally{buffer=await browser.stopTracing()}
  const trace=JSON.parse(buffer.toString("utf8"));
  const events=trace.traceEvents||trace;
  const layouts=events.filter(event=>event.name==="UpdateLayoutTree"&&event.args?.beginData?.frame===frameTree.frame.id);
  const counts=layouts.map(event=>event.args.elementCount||0);
  const elements=counts.reduce((sum,value)=>sum+value,0);
  // Input dispatches have no frame id. Read them on the renderer thread doing this frame's style work.
  const inputs=events.filter(event=>event.name==="EventDispatch"&&event.args?.data?.type==="input"&&
    event.pid===layouts[0]?.pid&&event.tid===layouts[0]?.tid).map(event=>event.ts).sort((a,b)=>a-b);
  return {result,styles:{recalcs:counts.length,elements,largest:Math.max(0,...counts)},inputs};
}

const segment=page=>page.locator('[data-tb="turn.item"][data-tb-kind="textSegment"]').last();
const working=page=>page.locator('[data-tb="turn.working"][data-tb-state="working"]');
const received=relay=>relay.bridge.links.flatMap(link=>link.received).filter(message=>message.method==="item/agentMessage/delta");

// Sample the growing row between paints. Keep the probe running through this interval so P2 still includes the entire send.
function watchStream({growing,clock}){
  const perf=window.__tbPerf,before={...perf},rows={...perf.rowRenders};
  const from=Date.now();
  let last=rows[growing]||0,peak=0,frames=0;
  const read=()=>{
    const drawn=perf.rowRenders[growing]||0;
    peak=Math.max(peak,drawn-last);
    last=drawn;
  };
  return new Promise(resolve=>{
    let frame;
    const sample=()=>{read();frames++;frame=requestAnimationFrame(sample)};
    frame=requestAnimationFrame(sample);
    setTimeout(()=>{
      cancelAnimationFrame(frame);
      read();
      const draws=Object.fromEntries(Object.entries(perf.rowRenders).map(([id,n])=>[id,n-(rows[id]||0)]).filter(([,n])=>n));
      const others=Object.fromEntries(Object.entries(draws).filter(([id])=>id!==growing&&id!==clock));
      const regions=Object.fromEntries(["composerRenders","sidebarRenders","headerRenders","panelRenders"].map(key=>[key,perf[key]-before[key]]));
      resolve({from,until:Date.now(),frames,peak,growing:draws[growing]||0,clock:draws[clock]||0,others,regions});
    },4000);
  });
}

test("PERF-P1 and PERF-P2: stream 20 KB through Native into 40 turns, tracing four seconds of the same send",async({page,browser,relay},testInfo)=>{
  await page.addInitScript(countCommits);
  const thread=seed(relay,forty());
  // End on a plain paragraph, not halfway through a code fence. This keeps the last streamed block's HTML comparable to the final one.
  const corpus=markdownReply(20_000,{seed:3}),end="That is the whole reply.";
  const prefix=corpus.slice(0,corpus.lastIndexOf("\n\n",corpus.length-end.length-2)+2);
  const text=prefix.padEnd(corpus.length-end.length,"The relay keeps each turn in order. ")+end;
  expect(text).toHaveLength(20_000);
  const finish=gate(),times=[];
  relay.script.push(async(request,hook)=>{
    const start=Date.now();
    for(let offset=0;offset<text.length;offset+=24){
      const wait=start+offset/24*1000/32-Date.now();
      if(wait>0)await new Promise(resolve=>setTimeout(resolve,wait));
      times.push(Date.now());
      hook({type:"text",delta:text.slice(offset,offset+24)});
    }
    await finish.at(request);
    return {text};
  });
  try{
    await home(page);
    await open(page,thread);
    await input(page).fill("How does the relay stream a long reply?");
    await expect(hook(page,"composer.send")).toHaveAttribute("data-tb-state","ready");
    const before=await page.evaluate(()=>{window.__tbPerf.reset();return window.__tbCommits.count});
    expect(before).toBeGreaterThan(0);
    const started=Date.now();
    await input(page).press("Enter");
    const reply=segment(page),body=reply.locator(":scope > div > [data-tb-data]");
    await expect(body.locator("h2").first()).toBeVisible();
    await page.waitForTimeout(1000);
    const growing=await reply.getAttribute("data-tb-row-id"),clock=await working(page).getAttribute("data-tb-row-id");
    const callClock=hook(page,"turn.live").locator("[data-tb-clock]"),callBefore=await callClock.textContent();
    const {result,styles}=await traceStyles(page,browser,testInfo.outputPath("stream.json"),()=>page.evaluate(watchStream,{growing,clock}));
    const callAfter=await callClock.textContent();
    const {from,until,frames,peak,others,regions}=result;
    const deltas=times.filter(at=>at>=from&&at<until).length,ms=until-from;
    const elementsPerDelta=styles.elements/deltas;
    console.log("PERF-P1 streaming:",JSON.stringify({ms,deltas,frames,peak,growing:result.growing,clock:result.clock,callBefore,callAfter,others,regions,...styles,elementsPerDelta}));
    // The live tool line still tells the time of this call even though React need not draw it again for every second.
    const elapsed=value=>value.split(":").reduce((seconds,part)=>seconds*60+Number(part),0);
    expect.soft(callBefore).toMatch(/^\d+:\d\d$/);
    expect.soft(elapsed(callAfter)-elapsed(callBefore)).toBeGreaterThanOrEqual(3);
    expect.soft(deltas).toBeGreaterThanOrEqual(ms/40);
    expect.soft(result.growing).toBeGreaterThan(0);
    expect.soft(peak,"draws of the growing row per frame").toBeLessThanOrEqual(1);
    expect.soft(result.clock,"working clock draws in four seconds").toBeLessThanOrEqual(4);
    expect.soft(others,"no other rows draw").toEqual({});
    expect.soft(regions).toEqual({composerRenders:0,sidebarRenders:0,headerRenders:0,panelRenders:0});
    expect.soft(styles.recalcs).toBeGreaterThanOrEqual(ms/150);
    expect.soft(styles.elements).toBeGreaterThan(0);
    expect.soft(elementsPerDelta).toBeLessThanOrEqual(40);

    // Count through the last batch reaching the screen, not just the provider returning. B16 samples for steady text every 300 ms.
    await finish.reached;
    let shown=-1;
    await expect.poll(async()=>{
      const value=await body.textContent(),steady=value.endsWith(end)&&value.length===shown;
      shown=value.length;
      return steady;
    },{intervals:[300]}).toBe(true);
    const seconds=(Date.now()-started)/1000;
    const after=await page.evaluate(()=>({commits:window.__tbCommits.count,parsed:window.__tbPerf.markdownParses}));
    const {parsed}=after,commits=after.commits-before,commitsPerSecond=commits/seconds;
    const longest=Math.max(...parsed),charsParsed=parsed.reduce((sum,size)=>sum+size,0),batches=received(relay);
    const streamed=await body.innerHTML();
    console.log("PERF-P2 reply:",JSON.stringify({chars:text.length,deltas:times.length,batches:batches.length,seconds,commits,commitsPerSecond,parses:parsed.length,longest,charsParsed}));
    expect.soft(batches.map(frame=>frame.params.delta).join("")===text,"the relay streamed the whole text").toBe(true);
    expect.soft(parsed.length).toBeGreaterThan(100);
    expect.soft(longest).toBeLessThanOrEqual(4096);
    expect.soft(charsParsed).toBeLessThanOrEqual(200_000);
    expect.soft(commitsPerSecond).toBeLessThanOrEqual(17);
    finish.go();
    await expect(reply).toHaveAttribute("data-tb-phase","final");
    await expect(hook(page,"turn.live")).toHaveCount(0);
    await expect(body.locator('[data-tb="md.block"][data-tb-state="open"]')).toHaveCount(0);
    expect(withoutStates(await body.innerHTML())).toBe(withoutStates(streamed));
  }finally{finish.go()}
});

test("PERF-P3: typing 54 keys over 40 turns draws only the composer",async({page,browser,relay},testInfo)=>{
  const thread=seed(relay,forty());
  await home(page);
  await open(page,thread);
  await input(page).click();
  await page.waitForTimeout(500);
  expect(await page.locator('[data-tb="conv.scroller"] [data-tb-row-id]').count()).toBeGreaterThan(5);
  const typed="Refactor the relay so each chunk updates the live turn";
  expect(typed).toHaveLength(54);
  await page.evaluate(()=>window.__tbPerf.reset());
  const period=20;
  const {styles,inputs}=await traceStyles(page,browser,testInfo.outputPath("typing.json"),async()=>{
    // The trace measures from the first input, not the time the driver asked for the first key. On a cold
    // renderer that request can take several slots. Don't send the next keys in a burst to catch up with it.
    await page.evaluate(()=>{
      document.addEventListener("input",()=>{window.__tbFirstInput=performance.now()},{capture:true,once:true});
    });
    // Measure the two clocks before typing. Use the shortest round trip to estimate when to issue a press
    // for a given renderer time. Otherwise one slow reply after the first key shifts all 53 later deadlines.
    let shortest=Infinity,lead=0;
    for(let i=0;i<5;i++){
      const sent=performance.now();
      const renderer=await page.evaluate(()=>performance.now());
      const trip=performance.now()-sent;
      if(trip<shortest){shortest=trip;lead=renderer-sent}
    }
    await page.keyboard.press(typed[0]);
    const start=await page.evaluate(()=>window.__tbFirstInput)-lead;
    for(let i=1;i<typed.length;i++){
      const deadline=start+i*period;
      // Windows timers can wake a whole 16 ms tick late. Yield in the driver until the deadline,
      // without running a timing loop in the renderer whose work the trace measures.
      await new Promise(resolve=>{
        const check=()=>performance.now()<deadline?setImmediate(check):resolve();
        check();
      });
      await page.keyboard.press(typed[i]);
    }
    await page.waitForTimeout(300);
  });
  await expect(input(page)).toHaveValue(typed);
  const draws=await page.evaluate(()=>window.__tbPerf),elementsPerKey=styles.elements/typed.length;
  // Trace times are microseconds. Each actual input must land in its own 20 ms slot relative to the first,
  // so neither a slow sample nor a pause followed by a burst can pass on its average rate.
  const offsets=inputs.map(ts=>(ts-inputs[0])/1000);
  const maxErrorMs=Math.max(...offsets.map((ms,i)=>Math.abs(ms-i*period)));
  console.log("PERF-P3 typing:",JSON.stringify({keys:typed.length,inputs:inputs.length,spanMs:offsets.at(-1),maxErrorMs,draws,...styles,elementsPerKey}));
  expect.soft(inputs,"one browser input per key").toHaveLength(typed.length);
  expect.soft(maxErrorMs,"every input within half a key interval of its deadline").toBeLessThan(period/2);
  expect.soft(draws.composerRenders).toBeGreaterThan(0);
  expect.soft(draws.composerRenders).toBeLessThanOrEqual(typed.length);
  expect.soft(draws.rowRenders).toEqual({});
  expect.soft(draws).toMatchObject({sidebarRenders:0,headerRenders:0,panelRenders:0,markdownParses:[]});
  expect.soft(styles.recalcs).toBeGreaterThanOrEqual(typed.length);
  expect.soft(styles.elements).toBeGreaterThan(0);
  expect.soft(elementsPerKey).toBeLessThanOrEqual(12);
});

test("PERF-P7: the first reply after a fresh load waits for Markdown and never shows source",async({page,relay})=>{
  await page.addInitScript(watchTextNodes);
  const renderer=gate(),finish=gate(),thread=relay.harness.seedThread("First reply");
  await page.route(/\/next\/assets\/Markdown-[^/]*\.js$/,async route=>{await renderer.at(null);await route.continue()});
  relay.script.push(async(request,hook)=>{
    await streamText(hook,FIRST_REPLY_PIECES);
    await finish.at(request);
    return {text:FIRST_REPLY_PIECES.join("")};
  });
  try{
    await home(page);
    await renderer.reached;
    await row(page,thread.id).click();
    await expect(hook(page,"thread")).toHaveAttribute("data-tb-thread-id",thread.id);
    await send(page);
    await finish.reached;
    await expect.poll(()=>received(relay).map(frame=>frame.params.delta).join("")).toBe(FIRST_REPLY_PIECES.join(""));
    const reply=segment(page);
    await expect(reply).toHaveCount(1);
    await expect(reply).toHaveText("");
    await expect(working(page)).toBeVisible();
    renderer.go();
    await expect(reply.locator("h2")).toHaveText("The relay");
    await expect(reply.locator("strong")).toHaveText("in order");
    await expect(reply.locator('[data-tb="code.block"] pre')).toHaveText("const value = 1;");
    finish.go();
    await expect(reply).toHaveAttribute("data-tb-phase","final");
    await expect(hook(page,"turn.working")).toHaveAttribute("data-tb-state","ended");
    const nodes=await page.evaluate(()=>window.__tbTextNodes),source=nodes.filter(text=>/## |\*\*|```/.test(text));
    console.log("PERF-P7 first reply:",JSON.stringify({nodes:nodes.length,source:source.length}));
    expect(nodes).toEqual(expect.arrayContaining(["The relay","in order"]));
    expect(source).toEqual([]);
  }finally{renderer.go();finish.go()}
});
