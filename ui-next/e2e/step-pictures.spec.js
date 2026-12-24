import { test, expect } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { deflateSync } from "node:zlib";
import { codexWorld } from "../../tests/fixtures/codex-world.mjs";
import { claudeResult } from "../../tests/fixtures/scripted-claude-sdk.mjs";
import { createPictureStore } from "../../src/tool-pictures.mjs";
import { onHarness } from "./harness-page.js";
import { hook } from "./helpers.js";

// The pictures of a step (CONV-PICTURE-01): small under its line, large once pressed.
const crcs=Array.from({length:256},(_,n)=>{for(let k=0;k<8;k++)n=n&1?0xedb88320^(n>>>1):n>>>1;return n>>>0}),crc=bytes=>{let sum=0xffffffff;for(const byte of bytes)sum=crcs[(sum^byte)&255]^(sum>>>8);return (sum^0xffffffff)>>>0};
/** A picture of one colour, as a PNG file. */
function png(width,height,[r,g,b]){
  const chunk=(name,data)=>{const body=Buffer.concat([Buffer.from(name),data]),out=Buffer.alloc(body.length+8);out.writeUInt32BE(data.length,0);body.copy(out,4);out.writeUInt32BE(crc(body),body.length+4);return out},head=Buffer.alloc(13);
  head.writeUInt32BE(width,0);head.writeUInt32BE(height,4);head.set([8,2,0,0,0],8);const line=Buffer.concat([Buffer.from([0]),Buffer.concat(Array(width).fill(Buffer.from([r,g,b])))]);
  return Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk("IHDR",head),chunk("IDAT",deflateSync(Buffer.concat(Array(height).fill(line)))),chunk("IEND",Buffer.alloc(0))]);
}
const pictures=page=>hook(page,"step.picture"),size=picture=>picture.boundingBox().then(box=>[Math.round(box.width),Math.round(box.height)]),drawn=picture=>expect.poll(()=>picture.locator("img").evaluate(img=>img.naturalWidth)).toBeGreaterThan(0);

test("CONV-PICTURE-01 a and b: the screenshots a Claude Code tool took show small under its step, all at one height, and one shows large in its place once it is pressed, live and after a reload, and one that is gone says so",async({page})=>{
  const shots=[png(640,400,[40,90,160]),png(300,900,[160,60,40])],served=[];
  await onHarness(page,"claude",{route:(at,world)=>at.route(/\/api\/thread-picture\?/,async found=>{
    const asked=new URL(found.request().url()).searchParams,picture=createPictureStore(dirname(world.store.path)).file(asked.get("threadId"),asked.get("id"));served.push(asked.get("id"));
    return picture&&!at.url().endsWith("#gone")?found.fulfill({status:200,contentType:picture.type,body:await readFile(picture.file)}):found.fulfill({status:404,body:"{}"});
  }),turn:async({message,emit})=>{
    emit({type:"assistant",uuid:randomUUID(),parent_tool_use_id:null,message:{id:"msg-1",content:[{type:"tool_use",id:"shot",name:"mcp__browser__screenshot",input:{}}]}});
    emit({type:"user",parent_tool_use_id:null,message:{role:"user",content:[{type:"tool_result",tool_use_id:"shot",content:[{type:"text",text:"Two shots."},...shots.map(shot=>({type:"image",source:{type:"base64",media_type:"image/png",data:shot.toString("base64")}}))]}]}});
    emit({type:"assistant",uuid:randomUUID(),parent_tool_use_id:null,message:{id:"msg-2",content:[{type:"text",text:"The page looks right."}]}});emit(claudeResult(message));
  }},async({thread,open,say,ended,reload,unfold,rows})=>{
    await open(thread());await say("Take two shots");await ended("finished");await unfold();
    await expect(rows.steps.locator('[data-tb="step.body"]')).toHaveCount(0);await expect(pictures(page)).toHaveCount(2);for(const at of [0,1])await drawn(pictures(page).nth(at));
    expect(await size(pictures(page).nth(0))).toEqual([152,96]);expect((await size(pictures(page).nth(1)))[1]).toBe(96);
    await pictures(page).nth(0).click();await expect(pictures(page).nth(0)).toHaveAttribute("data-tb-state","large");expect((await size(pictures(page).nth(0)))[1]).toBeGreaterThan(300);await expect(pictures(page).nth(1)).toHaveAttribute("data-tb-state","small");
    await pictures(page).nth(0).click();expect(await size(pictures(page).nth(0))).toEqual([152,96]);
    await reload();await unfold();await expect(pictures(page)).toHaveCount(2);await drawn(pictures(page).nth(1));expect(new Set(served).size).toBe(2);
    await page.route(/\/api\/thread-picture\?/,found=>found.fulfill({status:404,contentType:"application/json",body:"{}"}));await reload();await unfold();await expect(page.locator('[data-tb="step.picture"][data-tb-state="failed"]')).toHaveText(["The picture could not be loaded.","The picture could not be loaded."]);
  });
});

test("CONV-PICTURE-01 a and c: the file a Codex turn looked at shows in its step, and a picture it makes reads as being made, with a clock, until it is there",async({page})=>{
  const cleanups=[],item=(phase,value)=>({tell:`item/${phase}`,params:{item:value,startedAtMs:Date.now(),completedAtMs:Date.now()}});
  const w=await codexWorld(step=>cleanups.push(step),{});await writeFile(join(w.cwd,"plan.png"),png(200,100,[30,140,90]));await writeFile(join(w.cwd,"made.png"),png(400,200,[120,60,150]));
  await w.script({steps:[item("completed",{type:"imageView",id:"look",path:join(w.cwd,"plan.png")}),item("started",{type:"imageGeneration",id:"make",status:"in_progress",result:"",revisedPrompt:null}),{wait:"made"},item("completed",{type:"imageGeneration",id:"make",status:"completed",result:"",savedPath:join(w.cwd,"made.png"),revisedPrompt:"A plan"}),{wait:"said"},{say:"Here it is."}]});
  try{
    await page.goto(w.url()+"/next/");await hook(page,"start.harnessPicker").click();await page.locator('[data-tb="start.harness"][data-tb-harness="codex"]').click();await expect(hook(page,"composer.model")).toHaveText("Codex, GPT-6-ASTRA");
    await hook(page,"composer.input").fill("Draw it");await expect(hook(page,"composer.send")).toHaveAttribute("data-tb-state","ready");await hook(page,"composer.input").press("Enter");
    const make=page.locator('[data-tb="turn.item"][data-tb-kind="imageGeneration"]');await expect(make).toHaveAttribute("data-tb-state","running");await expect(make).toContainText("Make an image");await expect(hook(make,"step.clock")).toBeVisible();await expect(hook(make,"step.picture")).toHaveCount(0);
    await expect(pictures(page)).toHaveCount(1);await drawn(pictures(page));expect(await size(pictures(page))).toEqual([190,96]);
    await w.release("made");await expect(make).toHaveAttribute("data-tb-state","done");await expect(make).toContainText("Made an image");await drawn(hook(make,"step.picture"));await w.release("said");
  }finally{for(const close of cleanups.reverse())await close()}
});
