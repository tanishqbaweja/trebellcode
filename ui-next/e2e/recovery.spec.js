import { test, expect } from "@playwright/test";
import { hook } from "./helpers.js";
import { agentStandIn, feedRecord, standInFeed, storedThread } from "./agent-stand-in.js";
import { routeNativeModels } from "./relay-bridge.js";

const threadId="th-history";
const item=(page,id)=>page.locator(`[data-tb="turn.item"][data-tb-item-id="${id}"]`);
const turn=n=>({
  id:`tu-${n}`,status:"completed",itemsView:"full",startedAtMs:1_765_000_000_000+n*10_000,durationMs:2_000,error:null,
  items:[
    {type:"userMessage",id:`question-${n}`,clientId:null,content:[{type:"text",text:`Question ${n}`}]},
    {type:"textSegment",id:`answer-${n}`,phase:"final",text:`Answer ${n}`,reply:{itemId:`assistant-${n}`,offset:0},superseded:null},
  ],
});

// The window stays open while the stand-in's stored turns change between sockets.
async function open(page,turns){
  const feed=standInFeed([feedRecord(threadId)]);
  const socket=await agentStandIn(page,{answer(method,params){
    if(method==="trebell/threads/list")return feed.list(params);
    if(method==="thread/resume")return {thread:storedThread(threadId)};
    if(method==="thread/turns/list"){
      const end=params.cursor?Number(params.cursor.slice(5)):turns.length;
      const start=Math.max(0,end-params.limit);
      return {data:turns.slice(start,end).reverse(),nextCursor:start?`from:${start}`:null};
    }
  }});
  await routeNativeModels(page);
  await page.goto(`/next/thread/${threadId}`);
  await expect(item(page,"answer-1")).toContainText("Answer 1");
  return socket;
}

test("CONV-SYNC-02: a completed segment superseded while disconnected no longer shows beside the replacement after the fold",async({page})=>{
  const turns=[turn(1)];
  const socket=await open(page,turns);
  const running=turn(2),[question,answer]=running.items;
  socket.frame("turn/started",{threadId,turn:{...running,status:"inProgress",items:[question]}});
  socket.frame("item/completed",{threadId,turnId:running.id,item:answer});
  await expect(item(page,"answer-2")).toContainText("Answer 2");
  const firstKey=await item(page,"answer-1").getAttribute("data-tb-row-id");
  await socket.sockets[0].close();
  turns.push({...running,items:[question,{...answer,superseded:{reason:"replaced"},reply:null},{...answer,id:"replacement",text:"A different result"}]});
  const line=page.locator('[data-tb="turn.working"][data-tb-turn-id="tu-2"]');
  await expect(line).toHaveAttribute("data-tb-state","ended");
  await expect(line).toHaveAttribute("aria-expanded","false");
  await expect(item(page,"replacement")).toContainText("A different result");
  await expect(item(page,"answer-2")).toHaveCount(0);
  await expect(item(page,"answer-1")).toHaveAttribute("data-tb-row-id",firstKey);
});

test("CONV-HISTORY-01: scrolling to the start after 21 turns offline still reaches the first missed message",async({page})=>{
  const turns=[turn(1)];
  const socket=await open(page,turns);
  await expect(hook(page,"history.more")).toHaveCount(0);
  await socket.sockets[0].close();
  turns.push(...Array.from({length:21},(_,index)=>turn(index+2)));
  await expect(item(page,"answer-22")).toContainText("Answer 22");
  await hook(page,"conv.scroller").hover();
  await page.mouse.wheel(0,-100_000);
  await expect(item(page,"question-1")).toBeInViewport();
  await expect(item(page,"question-2")).toBeInViewport();
  await expect(item(page,"question-3")).toBeInViewport();
  const tops=await Promise.all([1,2,3].map(async n=>(await item(page,`question-${n}`).boundingBox()).y));
  expect(tops[0]).toBeLessThan(tops[1]);
  expect(tops[1]).toBeLessThan(tops[2]);
  expect(socket.sent("thread/turns/list").map(request=>request.params.cursor??null)).toEqual([null,null,"from:2"]);
  await expect(hook(page,"history.more")).toHaveCount(0);
});

test("SIDEBAR-LIST-01: End and search reach the last of 10,001 threads after launch and reconnect",async({page})=>{
  const feed=standInFeed(Array.from({length:10_001},(_,index)=>feedRecord(`th-${index}`,{activityAtMs:1_765_000_000_000-index*1_000})));
  const socket=await agentStandIn(page,{answer:(method,params)=>method==="trebell/threads/list"?feed.list(params):undefined});
  const row=id=>page.locator(`[data-tb="sidebar.row"][data-tb-thread-id="${id}"]`);
  await page.goto("/next/");
  for(const title of ["Thread th-10000","Oldest thread renamed"]){
    await expect(hook(page,"sidebar.count")).toHaveText("10,001");
    await row("th-0").focus();
    await page.keyboard.press("End");
    await expect(row("th-10000")).toBeFocused();
    await expect(row("th-10000")).toContainText(title);
    expect(await hook(page,"sidebar.row").count()).toBeLessThanOrEqual(100);
    await hook(page,"sidebar.search").fill(title);
    await expect(hook(page,"sidebar.row")).toHaveAttribute("data-tb-thread-id","th-10000");
    if(title==="Thread th-10000"){
      await hook(page,"sidebar.searchClear").click();
      await expect(row("th-0")).toBeVisible();
      await socket.sockets[0].close();
      feed.change("th-10000",{title:"Oldest thread renamed"});
      await expect.poll(()=>socket.sent("trebell/threads/list").length).toBe(102);
    }
  }
});
