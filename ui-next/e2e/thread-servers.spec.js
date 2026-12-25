import { test, expect } from "@playwright/test";
import { mcpWeb, programDoing } from "../../tests/fixtures/mcp-stand-ins.mjs";
import { providerStandIn, providerWorld } from "../../tests/fixtures/provider-stand-in.mjs";
import { hook } from "./helpers.js";

// What a thread says of the person's MCP servers (18-connections CONNECT-REACH-01, 03-conversation CONV-NOTICE-01). The page is the GUI server's own, and the
// provider and the servers are stand-ins on this computer. What each harness gets of the list is in tests/connections-reach.test.mjs.
const input=page=>hook(page,"composer.input"),gone=page=>page.locator('[data-tb="turn.notice"][data-tb-kind="server"]'),line=(page,server)=>page.locator(`[data-tb="turn.notice"][data-tb-kind="server"][data-tb-server="${server}"]`);
async function app(page,run){
  const closes=[];
  try{
    const standIn=providerStandIn(),w=await providerWorld(close=>closes.push(close),{settings:{modelProvider:"anthropic"},secrets:{anthropic:"anthropic-good"},standIn:{...standIn,fetchFn:(url,init)=>/^http:\/\/127\.0\.0\.1/.test(String(url))?fetch(url,init):standIn.fetchFn(url,init)}});
    const web=async options=>{const stand=await mcpWeb(options);closes.push(stand.close);return stand},change=async body=>(await w.ask("/api/connections",body)).body.server;
    await page.goto(w.url+"/next/");await expect(input(page)).toBeVisible();await expect(hook(page,"layout.shell")).toHaveAttribute("data-tb-connection","ready");
    await hook(page,"composer.model").click();await hook(page,"composer.model.option").first().click();
    const say=async words=>{
      await input(page).fill(words);await expect(hook(page,"composer.send")).toHaveAttribute("data-tb-state","ready");await input(page).press("Enter");
      await expect(page.locator('[data-tb="turn.item"][data-tb-kind="userMessage"]').last()).toHaveText(words);await expect(page.locator('[data-tb="turn.item"][data-tb-phase="final"]').last()).toHaveText("Done.");await expect(hook(page,"turn.stop")).toHaveCount(0);
    };
    await run({...w,web,change,say});
  }finally{for(const close of closes.reverse())await close()}
}

test("CONNECT-REACH-01 c, CONV-NOTICE-01: a turn says in one line which server it went without and why, once in the thread, also after a reload, and says it again only after the thread has had the server",async({page})=>{
  // Tall enough for all its turns: only the rows in view are drawn.
  await page.setViewportSize({width:1280,height:1800});await app(page,async({web,change,say})=>{
    const tracker=await web({bearer:"right-key-1"}),{id}=await change({action:"add",server:{name:"tracker",kind:"web",url:tracker.url}});await change({action:"add",server:{name:"files",kind:"program",...programDoing("works"),variables:[{name:"FILES_ROOT",from:"computer"},{name:"FILES_TOKEN",from:"secret"}]}});
    await say("Hello.");await expect(gone(page)).toHaveCount(2);
    await expect(line(page,"tracker")).toHaveText("Went without tracker: it wants a key.");await expect(line(page,"tracker")).toHaveAttribute("data-tb-why","asks-key");await expect(line(page,"tracker")).toHaveAttribute("data-tb-tone","warning");await expect(line(page,"tracker").getByRole("img",{name:"Warning"})).toBeVisible();
    await expect(line(page,"files")).toHaveText("Went without files: FILES_ROOT, FILES_TOKEN are not set.");await expect(line(page,"files")).toHaveAttribute("data-tb-why","not-set");
    // Under the message and the context it went with, before anything the turn did, and still there in the next turn's time and after a reload.
    const under=()=>page.locator('[data-tb="turn.item"]').evaluateAll(items=>items.map(item=>item.dataset.tbKind).slice(0,4));expect(await under()).toEqual(["userMessage","context","notice","notice"]);
    await say("Go on.");await expect(gone(page)).toHaveCount(2);await page.reload();await expect(input(page)).toBeVisible();await expect(gone(page)).toHaveCount(2);expect(await under()).toEqual(["userMessage","context","notice","notice"]);
    // With its key the thread has it, and without it again that is news.
    // Only the rows in view are drawn, so each turn is looked at while it is the last one.
    const lastTurn=()=>page.locator('[data-tb="turn.item"]').evaluateAll(items=>{const kinds=items.map(item=>[item.dataset.tbKind,item.innerText.trim()]);return kinds.slice(kinds.findLastIndex(([kind])=>kind==="userMessage")).filter(([kind])=>kind==="notice").map(([,text])=>text)});
    await change({action:"key",id,value:"right-key-1"});await say("And now?");expect(await lastTurn()).toEqual([]);
    await change({action:"key",id,value:null});await say("Once more.");expect(await lastTurn()).toEqual(["Went without tracker: KEY is not set."]);
  });
});
