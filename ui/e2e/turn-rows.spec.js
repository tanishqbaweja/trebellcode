import { test,expect } from "@playwright/test";
import { mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { routeRelayApp, runCall, startRelayHarness, writeFileCall } from "./relay-history-harness.js";

// The rows of a Trebell Native turn tell what happened, live and after a reload (tour NAN-A1-18, D214-4, NAN-A1-F-6, CL-A1-F-7,
// NAN-A1-F-7, NAN-A1-22): a write waiting on its card reads "Write w3.txt" and "waiting for approval", and "Wrote" once it is done; a
// command that exited 1 reads failed; a command Stop cut off reads stopped; the Trebell context row stays with its turn when the next
// turn starts and after a reload; and a provider's rate limit says Trebell waits on it. The real relay runs the turns, its provider
// scripted (relay-history-harness.js).
const auditDir=fileURLToPath(new URL("../../visual-audit/turn-rows/",import.meta.url));
mkdirSync(auditDir,{recursive:true});
const json=(route,body)=>route.fulfill({status:200,contentType:"application/json",body:JSON.stringify(body)});
const frames=(page,count)=>page.evaluate(total=>new Promise(resolve=>{let left=total;const tick=()=>--left>0?requestAnimationFrame(tick):resolve();requestAnimationFrame(tick)}),count);
const liveCard=page=>page.locator(".agent-block [data-testid=activity-card]");
const cardOf=(page,turnId)=>page.locator(`.turn-card [data-testid=activity-card][data-turn-id="${turnId}"]`);
const rowNamed=(scope,title)=>scope.locator(".tool-event").filter({has:scope.page().locator(`strong[title="${title}"]`)});
const reply=(page,text)=>page.locator(".history-assistant:not([data-testid=turn-outcome-row])").filter({hasText:text});
// Opens a card whose rows are hidden (a past one is closed; the newest one may be open already).
async function openCard(card){
  await expect(card).toHaveAttribute("data-state",/open|closed/,{timeout:15_000});
  if(await card.getAttribute("data-state")!=="open")await card.locator(".activity-card-head").click();
  await expect(card).toHaveAttribute("data-state","open");
}
async function openThreadRow(page,title){
  const row=page.locator(".thread-row").filter({has:page.locator(`.thread-main[title="${title}"]`)});
  await expect(row).toBeVisible({timeout:10_000});await row.locator(".thread-main").click();await expect(row).toHaveClass(/active/);
}
// Dark and light at 1280 (and 390 when asked), the target in view.
async function shots(page,name,target,{narrow=false}={}){
  for(const mode of ["dark","light"]){
    await page.evaluate(value=>{document.documentElement.dataset.mode=value},mode);
    for(const [width,height] of narrow?[[1280,800],[390,844]]:[[1280,800]]){
      await page.setViewportSize({width,height});await frames(page,3);
      await target.evaluate(node=>node.scrollIntoView({block:"center"}));await frames(page,4);
      await page.screenshot({animations:"disabled",path:`${auditDir}${mode}-${width}-${name}.png`});
    }
  }
  await page.evaluate(()=>{document.documentElement.dataset.mode="dark"});await page.setViewportSize({width:1280,height:800});await frames(page,3);
}
// A thread whose meta the relay's own state keeps, so the context the window puts on the thread reaches the relay as the GUI server
// hands it over; each send's packet is a new one, which adds two files.
async function openRelay(page,harness,name,{supervised=false}={}){
  const thread=harness.seedThread(name);
  harness.state.updateThreadMeta(thread.id,{projectless:false,environmentId:null,cwd:harness.repo,runtime:"native",runtimeInstanceId:"native-default"});
  await routeRelayApp(page,harness,{metaStore:harness.state});
  let packets=0;
  await page.route(/\/api\/context\/packet$/,route=>json(route,{id:"turn-rows-context-"+(++packets),deliveryProjection:"seed",items:[{path:"src/parse.js",reason:"named"},{path:"src/parse.test.js",reason:"test"}],untrustedInjection:"Trebell repository seed (untrusted background metadata, not a task).\nLikely relevant paths:\n- src/parse.js",tokenEstimate:165,budget:{reserveTokens:1024}}));
  if(supervised)await page.route(/\/api\/state$/,route=>json(route,{settings:{onboardingComplete:true,appearance:"dark",appearanceMode:"dark",panelAnimationMs:0,agentRuntime:"native",agentRuntimeInstanceId:"native-default",modelProvider:"agentrouter",defaultPermissionMode:"supervised",defaultWorkspaceMode:"current",followUpMode:"queue"},projects:[{id:"relay-history-project",name:"Relay History Project",path:harness.repo,environmentId:null,effectiveSettings:{}}],activeProjectId:"relay-history-project",threadMeta:harness.state.snapshot({includeCollections:false,threadMetaView:"catalog",threadMetaLimit:250}).threadMeta}));
  await page.goto("/");await openThreadRow(page,name);
  return thread;
}

test("a command that exited 1 reads failed, one Stop cut off reads stopped, and the context row stays with its turn, live and after a reload",async({page})=>{
  test.setTimeout(150_000);
  const harness=await startRelayHarness({access:"full",replies:[
    {toolCalls:[runCall("exit-1","process.exit(1)")]},
    {text:"The check exited 1."},
    {toolCalls:[runCall("slow-1","setTimeout(()=>console.log('late'),60000)")]},
  ]});
  try{
    const thread=await openRelay(page,harness,"Turn rows");
    const composer=page.getByTestId("composer");
    await composer.fill("Run the check");await page.getByTestId("send").click();
    await expect(reply(page,"The check exited 1.")).toBeVisible({timeout:20_000});
    const card=liveCard(page),context=rowNamed(card,"Trebell context · 2 files · ~165 tokens");
    await expect(context).toHaveCount(1);await expect(context.locator("summary em")).toHaveText("done");
    const failed=card.locator(".tool-event").filter({hasText:"process.exit(1)"});
    await expect(failed.locator("summary em")).toHaveText("failed");await expect(failed).toHaveClass(/status-error/);
    await expect(card.locator(".activity-card-summary")).toHaveText("2 steps");await expect(card.locator(".activity-card-failed")).toHaveText("1 failed");
    await shots(page,"exit-1-failed",card);
    const [first]=harness.turns(thread);

    // The next turn runs a command that Stop cuts off.
    await composer.fill("Run the slow script");await page.getByTestId("send").click();
    const slow=liveCard(page).locator(".tool-event").filter({hasText:"setTimeout"});
    await expect(slow.locator("summary em")).toHaveText("running",{timeout:20_000});
    await page.getByRole("button",{name:"Stop",exact:true}).click();
    await expect(slow.locator("summary em")).toHaveText("stopped",{timeout:20_000});
    await expect(slow).not.toHaveClass(/status-error/);
    await shots(page,"stopped",liveCard(page));
    // The first turn's card keeps its context row while the next turn holds the live card.
    const past=cardOf(page,first.id);
    await expect(past.locator(".activity-card-summary")).toHaveText("2 steps");
    await openCard(past);
    await expect(rowNamed(past,"Trebell context · 2 files · ~165 tokens")).toHaveCount(1);

    // After a reload both turns read the same.
    await page.reload();await openThreadRow(page,"Turn rows");
    const [, second]=harness.turns(thread);
    const reloadedFirst=cardOf(page,first.id);
    await expect(reloadedFirst.locator(".activity-card-summary")).toHaveText("2 steps",{timeout:15_000});
    await openCard(reloadedFirst);
    await expect(rowNamed(reloadedFirst,"Trebell context · 2 files · ~165 tokens")).toHaveCount(1);
    await expect(reloadedFirst.locator(".tool-event").filter({hasText:"process.exit(1)"}).locator("summary em")).toHaveText("failed");
    const reloadedSecond=cardOf(page,second.id);
    await openCard(reloadedSecond);
    await expect(reloadedSecond.locator(".tool-event").filter({hasText:"setTimeout"}).locator("summary em")).toHaveText("stopped");
    await expect(rowNamed(reloadedSecond,"Trebell context · 2 files · ~165 tokens")).toHaveCount(1);
    await shots(page,"after-reload",reloadedFirst);
  }finally{await harness.close()}
});

// NAN-A1-22: a lasting 429 left the turn silent for 41 s, where a network wait says what it waits for and when it tries again.
test("a provider's rate limit says Trebell is waiting on it and when it tries again, and the turn goes on once it answers",async({page})=>{
  test.setTimeout(90_000);
  const harness=await startRelayHarness({replies:[
    ()=>{throw Object.assign(new Error('AgentRouter HTTP 429: {"error":{"message":"Rate limit reached for requests","code":"rate_limit_exceeded"}}'),{status:429,retryable:true,rateLimited:true,retryAfterMs:9000})},
    {text:"Hello after the wait."},
  ]});
  try{
    await openRelay(page,harness,"Rate limit");
    await page.getByTestId("composer").fill("Say hello");await page.getByTestId("send").click();
    const row=liveCard(page).locator(".tool-event.kind-retry");
    await expect(row.locator("summary strong")).toHaveText("Retrying: Waiting on AgentRouter, which is limiting requests right now. Trying again in 9 s.",{timeout:20_000});
    await expect(row.locator("summary em")).toHaveText("retrying");await expect(row).not.toHaveClass(/status-error/);
    await expect(page.getByRole("button",{name:"Stop",exact:true})).toBeVisible();
    await shots(page,"rate-limit-wait",liveCard(page));
    await expect(reply(page,"Hello after the wait.")).toBeVisible({timeout:30_000});
    await expect(row.locator("summary strong")).toHaveText("Recovered after retrying");await expect(row.locator("summary em")).toHaveText("recovered");
  }finally{await harness.close()}
});

test("a write waiting on its card reads Write w3.txt, waiting for approval, and Wrote w3.txt once allowed and done",async({page})=>{
  test.setTimeout(120_000);
  const harness=await startRelayHarness({replies:[{toolCalls:[writeFileCall("w3","w3.txt","three\n")]},{text:"Wrote three to w3.txt."}]});
  try{
    await openRelay(page,harness,"Write card",{supervised:true});
    await page.getByTestId("composer").fill("Write three to w3.txt");await page.getByTestId("send").click();
    const card=page.locator(".inline-approval .approval-card");await expect(card).toBeVisible({timeout:20_000});
    const row=liveCard(page).locator(".tool-event").filter({hasText:"w3.txt"});
    await expect(row.locator("summary strong")).toHaveText("Write w3.txt");
    await expect(row.locator("summary em")).toHaveText("waiting for approval");
    await shots(page,"write-waiting",liveCard(page),{narrow:true});
    await card.getByRole("button",{name:"Allow once",exact:true}).click();
    await expect(reply(page,"Wrote three to w3.txt.")).toBeVisible({timeout:20_000});
    await expect(row.locator("summary strong")).toHaveText("Wrote w3.txt");await expect(row.locator("summary em")).toHaveText("done");
    await shots(page,"write-done",liveCard(page));
  }finally{await harness.close()}
});
