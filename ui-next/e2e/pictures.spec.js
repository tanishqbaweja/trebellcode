import { test, expect } from "@playwright/test";
import { onHarness, say } from "./harness-page.js";
import { hook } from "./helpers.js";

// Pictures from the web in the model's text (CONV-TEXT-04). A picture's address alone tells its site what the agent wrote into it, so
// what counts here is what the page asked for outside this computer, and when: every such request is kept, and answered by the test.
const PNG=Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==","base64");
const SITE="pictures.example",LATENCY=`https://${SITE}/latency.png`,TOLD=`https://${SITE}/p.png?q=the%20parser%20counts%20from%20one`,BADGE="https://badges.example/build.png",CI="https://ci.example/parser";
const picture=(page,address)=>hook(page,"md.picture").filter({hasText:address}),drawn=(page,address)=>page.locator(`img[src="${address}"]`);
/** What the page asked for outside this computer, in order, with the pages that sent it on. answers: the status each address answers with first. */
async function outside(page,answers={}){
  const asked=[],own=[];
  page.on("request",request=>{const url=new URL(request.url());(url.hostname==="127.0.0.1"?own:/^https?:$/.test(url.protocol)?asked:[]).push(request.url())});
  const referers=[];
  await page.route(url=>/^https?:$/.test(url.protocol)&&url.hostname!=="127.0.0.1",route=>{
    const url=route.request().url();referers.push(route.request().headers().referer??null);
    const status=answers[url]?.shift()??200;return route.fulfill({status,contentType:"image/png",body:status===200?PNG:""});
  });
  return {asked,own,referers};
}
const TEXT=["The week in pictures.",`![Latency by day](${LATENCY})`,`![](${TOLD})`,`[![Build status](${BADGE})](${CI}) and ![the plan](docs/plan.png).`].join("\n\n");

test("CONV-TEXT-04: no picture from the web in a reply or a thought loads by itself: its address stands in its place, a press loads that one alone, and a site the person trusts loads from then on, after a reload too",async({page})=>{
  const {asked,own,referers}=await outside(page);
  await onHarness(page,"claude",{},async({thread,store,open,reload,rows})=>{
    const id=thread(),turn=store.addTurn(id,{inputText:"Show the week.",items:[{type:"reasoning",id:"r",content:[`A look at ![it](${TOLD}&from=thought) first.`],summary:[]},{type:"agentMessage",id:"a",text:TEXT}]});store.finishTurn(id,turn.id);
    await open(id);await expect(rows.answer).toContainText("The week in pictures.");await rows.line.click();await hook(page,"reasoning.toggle").click();
    await expect(hook(page,"md.picture")).toHaveCount(4);for(const address of [LATENCY,TOLD,BADGE])await expect(picture(page,address).last()).toHaveAttribute("data-tb-state","waiting");
    await expect(picture(page,LATENCY)).toContainText("Latency by day");await page.waitForTimeout(500);expect(asked,"nothing left this computer").toEqual([]);
    // One press, one address, and the site is not told which page showed it.
    await hook(picture(page,LATENCY),"md.picture.show").click();await expect(drawn(page,LATENCY)).toBeVisible();await expect(drawn(page,LATENCY)).toHaveAttribute("alt","Latency by day");expect(asked).toEqual([LATENCY]);expect(referers).toEqual([null]);
    // A picture that is a link's face: the link keeps its words and its target, and the press for the picture is not the link's.
    const link=page.locator('[data-tb="md.link"]');await expect(link).toHaveText("Build status");await expect(link).toHaveAttribute("href",CI);await expect(link.locator("button, img")).toHaveCount(0);
    // A path is no picture of the web and is asked of nobody.
    await expect(hook(page,"md.pictureText")).toHaveText("the plan");await expect(hook(page,"md.pictureText")).toHaveAttribute("title","docs/plan.png");expect(own.filter(url=>url.includes("plan.png"))).toEqual([]);
    const always=hook(picture(page,TOLD).last(),"md.picture.always");await expect(always).toHaveText(`Always show pictures from ${SITE}`);await always.click();
    await expect(drawn(page,TOLD)).toBeVisible();await expect(picture(page,BADGE)).toHaveAttribute("data-tb-state","waiting");expect(new Set(asked)).toEqual(new Set([LATENCY,TOLD,TOLD+"&from=thought"]));
    const before=asked.length;await reload();await expect(drawn(page,LATENCY)).toBeVisible();await expect(drawn(page,TOLD)).toBeVisible();await expect(picture(page,BADGE)).toHaveAttribute("data-tb-state","waiting");
    expect(asked.slice(before).some(url=>url.startsWith(`https://${SITE}/`))).toBe(true);expect(asked).not.toContain(BADGE);
  });
});

test("CONV-TEXT-04, CONV-STREAM-01: a picture shown while its reply still streams stays shown as the text goes on and once it has ended, asked for once",async({page})=>{
  const {asked}=await outside(page);
  await onHarness(page,"cursor",{prompts:[{steps:[say(`Here it is.\n\n![Latency by day](${LATENCY})\n\nThe median`),{waitForRelease:true},say(" fell by a third.\n\nThat is all.")]}]},async({thread,open,say:type,release,ended,rows})=>{
    await open(thread());await type("Show the week.");await expect(picture(page,LATENCY)).toHaveAttribute("data-tb-state","waiting");expect(asked).toEqual([]);
    await hook(picture(page,LATENCY),"md.picture.show").focus();await page.keyboard.press("Enter");await expect(drawn(page,LATENCY)).toBeVisible();
    // The keyboard stays with the picture, whose button has gone.
    expect(await page.evaluate(()=>document.activeElement?.getAttribute("data-tb"))).toBe("md.picture");
    await release();await ended("finished");await expect(rows.answer).toContainText("That is all.");await expect(drawn(page,LATENCY)).toBeVisible();expect(asked).toEqual([LATENCY]);
  });
});

test("CONV-TEXT-04: a picture that cannot be had says so beside its address, and can be asked for again",async({page})=>{
  const {asked}=await outside(page,{[LATENCY]:[404]});
  await onHarness(page,"claude",{},async({thread,store,open})=>{
    const id=thread(),turn=store.addTurn(id,{inputText:"Show the week.",items:[{type:"agentMessage",id:"a",text:`![Latency by day](${LATENCY})`}]});store.finishTurn(id,turn.id);await open(id);
    const one=picture(page,LATENCY);await hook(one,"md.picture.show").click();await expect(one).toHaveAttribute("data-tb-state","failed");await expect(one).toContainText("The picture could not be loaded.");
    await hook(one,"md.picture.show").click();await expect(drawn(page,LATENCY)).toBeVisible();expect(asked).toHaveLength(2);
  });
});
