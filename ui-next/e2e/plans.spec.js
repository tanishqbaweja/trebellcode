import { test, expect } from "@playwright/test";
import { agentStandIn, feedRecord, standInFeed, storedThread, WITH_FEED } from "./agent-stand-in.js";
import { hook } from "./helpers.js";
import { routeNativeModels } from "./relay-bridge.js";

// The plan or to-do list a harness keeps for its turn (CONV-PLAN-01), as the server sends it: whole each time, in the harness's words.
const threadId="parser",turnId="run",at=Date.now();
const names=["Read the parser","Fix the offsets","Run every test of the parser and of the two readers that depend on it","Update the docs"];
const plan=(done,{now=done,revision=1,steps=names}={})=>({id:null,steps:steps.map((text,i)=>({text,status:i<done?"completed":i===now?"inProgress":"pending"})),afterItemId:"intro",startedAtMs:at,updatedAtMs:at+revision});
const intro={type:"textSegment",id:"intro",phase:"commentary",text:"I will read the parser first.",reply:null,superseded:null};
const command=i=>({id:"step-"+i,type:"commandExecution",command:"node --test part-"+i+".test.mjs",status:"completed",exitCode:0,aggregatedOutput:"ok\n"});

async function open(page,{turn,grants=true}={}){
  const running=turn??{id:turnId,status:"inProgress",startedAtMs:at,model:"demo",permissionProfile:"supervised",plan:plan(1),items:[{type:"userMessage",id:"ask",content:[{type:"text",text:"Fix the parser"}]},intro,command(0)]};
  let current=running;
  const feed=standInFeed([feedRecord(threadId,{harness:"claude",title:"Fix the parser",run:"working"})]);
  const socket=await agentStandIn(page,{features:[...WITH_FEED,"submit"],relayThreads:()=>["claude"],harnessSends:()=>grants?["claude"]:undefined,answer:(method,params)=>{
    if(method==="trebell/threads/list")return feed.list(params);
    if(method==="trebell/thread/view")return {thread:storedThread(threadId,{runtime:"claude",runtimeInstanceId:"claude-default"}),...(current.status==="inProgress"?{liveTurn:current}:{})};
    if(method==="thread/turns/list")return {data:[current],nextCursor:null};
    if(method==="thread/queue/list")return {data:[],nextCursor:null};
    if(method==="trebell/thread/seen")return {ok:true};
  }});
  await routeNativeModels(page);
  await page.goto(`/next/thread/${threadId}`);
  await expect(hook(page,"turn.plan")).toHaveCount(1);
  return {socket,give:value=>socket.frame("trebell/turn/plan",{threadId,turnId,plan:value}),keep:value=>{current=value},running};
}
const states=steps=>hook(steps,"plan.step").evaluateAll(all=>all.map(step=>step.dataset.tbState));

test("CONV-PLAN-01, LEDGER-CONV-55: a running turn's plan shows its steps where it came, ticks them off in place, and stays in view over the composer however long the turn grows",async({page})=>{
  const {socket,give}=await open(page);
  const row=hook(page,"turn.plan"),strip=hook(page,"plan.strip");
  await expect(row).toContainText("Plan");await expect(row).toContainText("1 of 4 done");
  await expect.poll(()=>states(row)).toEqual(["completed","inProgress","pending","pending"]);
  await expect(hook(row,"plan.step").nth(1)).toHaveAttribute("aria-current","step");await expect(hook(row,"plan.step").nth(1)).toContainText("Running");
  const order=()=>page.locator('[data-tb="turn.item"],[data-tb="turn.plan"]').evaluateAll(all=>all.map(item=>item.dataset.tbItemId??"plan"));
  expect(await order()).toEqual(["ask","intro","plan","step-0"]);
  await expect(strip).toHaveText("1 of 4 doneFix the offsets");
  const place=await row.elementHandle();
  give(plan(2,{revision:2}));
  await expect(row).toContainText("2 of 4 done");await expect.poll(()=>states(row)).toEqual(["completed","completed","inProgress","pending"]);
  expect(await place.evaluate(node=>node.isConnected),"the same row").toBe(true);expect(await order()).toEqual(["ask","intro","plan","step-0"]);
  // A long turn scrolls the row away. The strip goes on saying where the work is.
  for(let i=1;i<40;i++){socket.frame("item/started",{threadId,turnId,item:{...command(i),status:"inProgress",aggregatedOutput:""},startedAtMs:at+i});socket.frame("item/completed",{threadId,turnId,item:command(i),completedAtMs:at+i})}
  await expect(page.locator('[data-tb-item-id="step-39"]')).toBeInViewport();await expect(row).toHaveCount(0);
  give(plan(3,{revision:3}));
  await expect(strip).toHaveText("3 of 4 doneUpdate the docs");
  await hook(strip,"plan.step").first().waitFor({state:"hidden"});
  await strip.getByRole("button").dblclick();await expect(strip.getByRole("button")).toHaveAttribute("aria-expanded","true");
  await expect.poll(()=>states(strip)).toEqual(["completed","completed","completed","inProgress"]);
  const box=await strip.boundingBox(),composer=await hook(page,"composer").boundingBox();expect(box.y+box.height).toBeLessThanOrEqual(composer.y+1);
  await strip.getByRole("button").click();await expect(hook(strip,"plan.step")).toHaveCount(0);
});

test("CONV-PLAN-01, LEDGER-CONV-83: an emptied plan goes, a step the harness gave up is neither done nor left, and the person's fold holds while the plan goes on",async({page})=>{
  const {give}=await open(page);
  const row=hook(page,"turn.plan");
  const gaveUp=plan(1,{revision:2});gaveUp.steps[3].status="cancelled";give(gaveUp);
  await expect(row).toContainText("1 of 3 done");await expect(hook(row,"plan.step").nth(3)).toContainText("Stopped");
  await hook(row,"plan.toggle").click();await expect(hook(row,"plan.step")).toHaveCount(0);
  give(plan(2,{revision:3}));await expect(row).toContainText("2 of 4 done");await expect(hook(row,"plan.step")).toHaveCount(0);
  give({...plan(0,{revision:4}),steps:[]});
  await expect(row).toHaveCount(0);await expect(hook(page,"plan.strip")).toHaveCount(0);
});

for(const grants of [true,false])test(`CONV-PLAN-01, CONV-FOLD-01: once the turn ends its plan folds with it, opens to one line, and reads the same after a reload, ${grants?"with a composer":"in a thread open for reading only"}`,async({page})=>{
  const {socket,keep,running}=await open(page,{grants});
  await expect(hook(page,"plan.strip")).toHaveCount(grants?1:0);
  const ended={...running,status:"completed",durationMs:61000,plan:plan(4,{revision:9}),items:[...running.items,{type:"textSegment",id:"answer",phase:"final",text:"All done.",reply:null,superseded:null}]};
  keep(ended);socket.frame("turn/completed",{threadId,turn:ended});
  const check=async()=>{
    await expect(page.locator('[data-tb-item-id="answer"]')).toHaveText("All done.");
    await expect(hook(page,"plan.strip")).toHaveCount(0);await expect(hook(page,"turn.plan")).toHaveCount(0);
    await hook(page,"turn.working").click();
    const row=hook(page,"turn.plan");await expect(row).toContainText("4 of 4 done");await expect(hook(row,"plan.step")).toHaveCount(0);
    await hook(row,"plan.toggle").press("Enter");await expect(hook(row,"plan.step")).toHaveCount(4);
  };
  await check();await page.reload();await check();
});
