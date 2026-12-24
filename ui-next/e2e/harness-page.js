import { expect } from "@playwright/test";
import { writeFile } from "node:fs/promises";
import { mock } from "node:test";
import { harnessWorld } from "../../tests/fixtures/harness-world.mjs";
import { hook } from "./helpers.js";
import { bridgeToRelay } from "./relay-bridge.js";

// The new UI's page on Trebell's real relay with one harness behind it, its turns played by that harness's stand-in
// (tests/fixtures/harness-world.mjs), while Trebell Native is the app's own harness. The page types and presses as a person does, and
// reads the thread the relay keeps; nothing between the harness and the row it draws is made up here.

export const HARNESS_NAMES={claude:"Claude Code",cursor:"Cursor",grok:"Grok Build",opencode:"OpenCode",antigravity:"Antigravity",muse:"Muse Code"};
const json=(route,value)=>route.fulfill({status:200,contentType:"application/json",body:JSON.stringify(value)});

/** One of an ACP harness's updates of its session, as a scenario's step (tests/fixtures/scripted-acp-agent.mjs). */
export const update=value=>({update:value});
/** A piece of an ACP harness's reply. */
export const say=text=>update({sessionUpdate:"agent_message_chunk",content:{type:"text",text}});

/** The parts of the page these tests read, by their data-tb hooks. */
export function harnessRows(page){
  const items=page.locator('[data-tb="turn.item"]');
  return {
    input:hook(page,"composer.input"),send:hook(page,"composer.send"),note:hook(page,"composer.note"),stop:hook(page,"turn.stop"),
    /** The line of each turn, the oldest first: the working line, then its fold line. */
    line:hook(page,"turn.working"),
    /** The steps whose line says exactly this. */
    step:words=>items.filter({has:page.locator('[data-tb="step.label"]').getByText(words,{exact:true})}),
    steps:items.filter({has:page.locator('[data-tb="step.label"]')}),
    /** The person's messages, and the model's text as it shows: every stretch of it, and the turns' answers alone. */
    messages:page.locator('[data-tb="turn.item"][data-tb-kind="userMessage"]'),
    text:page.locator('[data-tb="turn.item"][data-tb-phase]'),
    answer:page.locator('[data-tb="turn.item"][data-tb-phase="final"]'),
    error:hook(page,"turn.error"),limit:hook(page,"turn.limit"),retry:hook(page,"turn.retry"),notice:hook(page,"turn.notice"),live:hook(page,"turn.live"),
    compaction:hook(page,"conv.compaction"),request:hook(page,"turn.request"),
  };
}

// One window on the world: the app's API as the page reads it, its socket to the relay, and what a person does in it.
async function windowOn(page,world,{kind,saved,route}){
  const {store,relay,cwd,model,profile}=world,rows=harnessRows(page);let before=null;
  // Tall enough that a conversation of a few turns is drawn whole, since the list draws only what is in view.
  await page.setViewportSize({width:1280,height:1600});
  const bridge=await bridgeToRelay(page,{wsUrl:relay.url});
  const project={id:"parser",name:"Parser tools",path:cwd,environmentId:null,effectiveSettings:{}};
  await page.route(/\/api\/bootstrap$/,found=>json(found,{agentRuntime:"native",agentRuntimeInstanceId:"native-default",agentRuntimeReady:true,provider:"openai",providerReady:true,activeEnvironment:null}));
  await page.route(/\/api\/settings$/,found=>{if(found.request().method()==="POST")Object.assign(saved,found.request().postDataJSON());return json(found,saved)});
  await page.route(/\/api\/state(\?|$)/,found=>json(found,{projects:[project],settings:saved}));
  await page.route(/\/api\/projects(\?|$)/,found=>json(found,{projects:[project]}));
  await page.route(/\/api\/harnesses$/,found=>json(found,{harnesses:[{harness:"native",profiles:[]},{harness:kind,profiles:[{id:profile,name:HARNESS_NAMES[kind]}]}]}));
  await page.route(/\/api\/models(\?|$)/,async found=>{
    const asked=new URL(found.request().url()).searchParams.get("harness");
    return json(found,asked===kind?await world.catalog():{agentRuntime:"native",ready:true,models:["gpt-5.6"],defaultModel:"gpt-5.6",metadata:{provider:"openai",models:[{id:"gpt-5.6",name:"GPT-5.6"}]}});
  });
  await route?.(page,world);
  return {
    page,rows,bridge,
    /** A thread of the harness as Trebell keeps one, in the project's folder; session: the harness's own conversation it goes on with. */
    thread(name="Parser",{session="",permission="supervised",patch={}}={}){
      const made=store.create({runtime:kind,cwd,model,name,preview:name,providerSessionId:session,providerMeta:{runtimeInstanceId:profile,environmentId:null,permissionProfile:permission,projectless:false},...patch});
      store.update(made.id,{runtimeInstanceId:profile});return made.id;
    },
    /** Opens a thread by its address, and waits until it can take a message. */
    async open(threadId){
      await page.goto(`/next/thread/${threadId}`);
      await expect(rows.input).toBeVisible({timeout:15_000});await expect(hook(page,"composer.model")).toContainText(HARNESS_NAMES[kind]);
    },
    /** Types a message and sends it with Enter. */
    async say(text){
      before=await rows.line.count()?await rows.line.last().getAttribute("data-tb-turn-id"):null;
      await rows.input.fill(text);await expect(rows.send).toHaveAttribute("data-tb-state","ready",{timeout:15_000});await rows.input.press("Enter");
    },
    /** The page loaded again, with the thread as Trebell keeps it. */
    async reload(){await page.reload();await expect(rows.input).toBeVisible({timeout:15_000})},
    /** Opens the work of the turn at a place (the newest by default), which its line folds, with its groups of steps; what is open stays so. */
    async unfold(at=-1){
      const line=at<0?rows.line.last():rows.line.nth(at);
      if(await line.getAttribute("aria-expanded")!=="true")await line.click();
      await expect(line).toHaveAttribute("aria-expanded","true");
      const closed=page.locator(`[data-tb="turn.group"][data-tb-turn-id="${await line.getAttribute("data-tb-turn-id")}"][aria-expanded="false"]`);
      while(await closed.count())await closed.first().click();
    },
    /** Picks the access level the thread's next messages go with. */
    async access(level){await hook(page,"composer.access").click();await page.locator(`[data-tb="composer.access.option"][data-tb-access="${level}"]`).click()},
    /** The card of the request the harness waits on, whose choices are named as it shows them. */
    card:{view:rows.request.last(),title:rows.request.last().locator("h3"),options:hook(rows.request.last(),"request.option"),press:label=>rows.request.last().getByRole("button",{name:label,exact:true}).click()},
    /** The newest turn, that of the message said last, once it has ended this way: finished, failed or stopped. */
    async ended(outcome,options){
      if(before)await expect(rows.line.last()).not.toHaveAttribute("data-tb-turn-id",before,{timeout:15_000,...options});
      await expect(rows.line.last()).toHaveAttribute("data-tb-outcome",outcome,{timeout:15_000,...options});
    },
    turns:threadId=>store.get(threadId).turns,
  };
}

/**
 * Runs a test in the page with harness kind behind the relay. options are harnessWorld's, with settings (the app's saved settings, the
 * server's and the page's alike), route (more of the app's API, given a page before it loads) and timers, the waits of exactly so many ms
 * that this test makes shorter ({45000: 3000}), so that a rule about a long wait is checked without waiting that long. run gets the world,
 * the page's bridge to the relay, what a person does in the page, another, which opens one more window of the same person, and classic,
 * which joins as a window of the classic app does.
 */
export async function onHarness(page,kind,{settings={},route=null,timers=null,...options},run){
  const cleanups=[],scope={after:step=>cleanups.push(step),mock},setTimer=globalThis.setTimeout;
  if(timers)globalThis.setTimeout=(callback,ms,...rest)=>setTimer(callback,timers[ms]??ms,...rest);
  try{
    const world=await harnessWorld(scope,kind,{...options,settings}),saved={modelProvider:"openai",defaultPermissionMode:"supervised",followUpMode:"queue",...settings};
    const at=async window=>windowOn(window,world,{kind,saved,route});
    // The world's own classic window goes: open, it would take a request the page's window waits on when that page loads again.
    world.relay.ws.close();
    await run({...world,...await at(page),saved,another:async()=>at(await page.context().newPage()),classic:()=>world.open(null)});
  }finally{
    try{for(const close of cleanups.reverse())await close()}finally{mock.restoreAll();globalThis.setTimeout=setTimer}
  }
}

/**
 * onHarness for Muse Code, whose stand-in (tests/fixtures/muse/fake-muse.cjs) is steered by the words of a message and by its own
 * environment. holds: what the stand-in waits to do until the test has seen what it checks, as Muse's reviewer deciding ("review");
 * release(name) lets it go on. run also gets the frames Trebell sent Muse, by method, and how each of its hosts was started.
 */
export async function onMuse(page,info,{holds=[],environment={},...options},run){
  const at=name=>info.outputPath("release-"+name),held=Object.fromEntries(holds.map(name=>[`MUSE_FAKE_${name.toUpperCase()}_HOLD`,at(name)]));
  await onHarness(page,"muse",{environment:{...environment,...held},...options},world=>run({
    ...world,frames:world.stand.muse.frames,hosts:async()=>(await world.stand.muse.hosts()).map(entry=>entry.start),release:name=>writeFile(at(name),""),
  }));
}
