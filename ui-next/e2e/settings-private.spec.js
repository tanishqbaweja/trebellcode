import { test, expect } from "@playwright/test";
import { agentStandIn, feedRecord, standInFeed, storedThread, WITH_FEED } from "./agent-stand-in.js";
import { hook } from "./helpers.js";
import { routeNativeModels } from "./relay-bridge.js";

// "Cover private details" (SETTINGS-PRIVATE-01) on the real page. The bars are the browser's own highlights over the text, so what lies under one
// is read from them here, and one test looks at the picture itself. What counts as private is in tests/report-text.test.mjs.
const threadId="east",turnId="tu-1",at=Date.parse("2026-12-24T09:00:00Z"),said="Write to ada@example.com or 10.0.0.5, it costs $12.40 (v1.2.3.4 runs)";
const segment=(id,text,phase="final")=>({type:"textSegment",id,text,phase,superseded:null,reply:phase==="final"?{itemId:`assistant-${turnId}`,offset:0}:null});
const turn=(items,more={})=>({id:turnId,status:"inProgress",startedAt:at/1000,startedAtMs:at,completedAt:null,durationMs:null,error:null,model:"gpt-5.6",permissionProfile:"supervised",itemsView:"full",items:[{type:"userMessage",id:"user-1",clientId:null,content:[{type:"text",text:"Mail eve@example.net"}]},...items],...more});
const ended=items=>turn(items,{status:"completed",completedAt:at/1000+10,durationMs:10_000});
const covered=page=>page.evaluate(()=>[...CSS.highlights.get("tb-cover")??[]].map(({startContainer,startOffset,endContainer,endOffset})=>{const range=document.createRange();range.setStart(startContainer,startOffset);range.setEnd(endContainer,endOffset);return range.toString()}).sort());
const root=page=>page.locator("html"),pick=async(page,name)=>{await page.keyboard.press("Control+k");await hook(page,"palette.field").fill(name);await page.keyboard.press("Enter")};

async function open(page,{history=[],settings={},title="Ask bob@example.org"}={}){
  await page.addInitScript(()=>{window.copies=[];Object.defineProperty(navigator,"clipboard",{value:{writeText:async text=>{window.copies.push(text)}}})});
  let held=settings;const posts=[],reading={wait:null};
  await page.route(/\/api\/settings$/,async route=>{if(route.request().method()==="POST"){const patch=route.request().postDataJSON();posts.push(patch);held={...held,...patch,nextUi:Object.fromEntries(Object.entries({...held.nextUi,...patch.nextUi}).filter(([,value])=>value!==null))}}else await reading.wait;return route.fulfill({json:held})});
  await routeNativeModels(page);const feed=standInFeed([feedRecord(threadId,{title})]);
  const socket=await agentStandIn(page,{features:[...WITH_FEED,"submit"],answer:(method,params)=>{
    if(method==="trebell/threads/list")return feed.list(params);
    if(method==="thread/resume")return {thread:storedThread(params.threadId,{name:title}),turnsBackwardsCursor:null,itemsBackwardsCursor:null};
    if(method==="thread/turns/list")return {data:history,nextCursor:null};
    if(method==="trebell/thread/seen")return {};
    if(method==="trebell/turn/submit")return {submissionId:"sent"};
  }});
  await page.goto(`/next/thread/${threadId}`);await expect.poll(()=>socket.sent("thread/turns/list").length).toBe(1);
  return {posts,reading,socket,frame:(method,params)=>socket.sockets.at(-1).send(JSON.stringify({method,params:{threadId,turnId,...params}}))};
}

test("SETTINGS-PRIVATE-01 a, c and d, PALETTE-LIST-01: switched on in the palette, addresses, keys and sums are covered in the replies, the person's messages and the titles at once, Settings shows it on, and what is copied, typed and sent is what it was",async({page})=>{
  const {posts,socket}=await open(page,{history:[ended([segment("answer",said)])]});await expect(hook(page,"turn.item").last()).toContainText("ada@example.com");expect(await covered(page)).toEqual([]);
  await pick(page,"Cover private");await expect(root(page)).toHaveAttribute("data-tb-private","true");const all=["$12.40","10.0.0.5","ada@example.com","eve@example.net"];await expect.poll(async()=>[...new Set(await covered(page))].sort()).toEqual([...all,"bob@example.org"].sort());expect(posts).toEqual([{nextUi:{coverPrivate:true}}]);
  await hook(page,"reply.copy").click();expect(await page.evaluate(()=>window.copies)).toEqual([said]);
  // The browser's own tooltip holds no address while the pointer rests on what it names, and has it again after.
  const named=page.locator('[title*="bob@example.org"]').first(),kept=await named.count()?await named.elementHandle():null;if(kept){await kept.hover();expect(await kept.getAttribute("title")).toContain("█████");await page.mouse.move(1,1);await expect.poll(()=>kept.getAttribute("title")).toContain("bob@example.org")}
  const input=hook(page,"composer.input");await input.fill("I am ada@example.com");await expect(input).toHaveValue("I am ada@example.com");await page.keyboard.press("Enter");await expect.poll(()=>socket.sent("trebell/turn/submit").length).toBe(1);expect(JSON.stringify(socket.sent("trebell/turn/submit")[0].params)).toContain("I am ada@example.com");
  await page.keyboard.press("Control+,");await page.locator('[data-tb="settings.section"][data-tb-section="general"]').click();const control=page.locator('[data-tb="settings.row"][data-tb-setting="general.private"] [data-tb="settings.control"]');await expect(control).toHaveAttribute("aria-checked","true");await page.keyboard.press("Escape");
  await pick(page,"Show private");await expect(root(page)).not.toHaveAttribute("data-tb-private",/.*/);expect(await covered(page)).toEqual([]);
});

test("SETTINGS-PRIVATE-01 b: a reply that streams a letter at a time shows no part of an address or a sum in any frame, and the words around them as they are whole",async({page})=>{
  const {frame}=await open(page,{settings:{nextUi:{coverPrivate:true}},title:"Mail"});await expect(root(page)).toHaveAttribute("data-tb-private","true");
  await page.evaluate(()=>{
    window.seen=[];
    const look=()=>{
      const block=document.querySelector('[data-tb="md.block"]'),lines=[];
      for(const walker=document.createTreeWalker(block??document.createElement("p"),NodeFilter.SHOW_TEXT);walker.nextNode();){
        const node=walker.currentNode,shown=[...node.data];
        for(const name of ["tb-cover","tb-wait"])for(const range of CSS.highlights.get(name)??[])if(range.startContainer===node)shown.fill("·",range.startOffset,range.endContainer===node?range.endOffset:undefined);
        lines.push(shown.join(""));
      }
      const text=lines.join("");if(window.seen.at(-1)!==text)window.seen.push(text);requestAnimationFrame(look);
    };look();
  });
  const words="Write to ada@example.com now, it costs 40 USD today and 12 files changed. Done.";frame("turn/started",{turn:turn([])});frame("item/started",{item:segment("answer",""),startedAtMs:at});
  for(let offset=0;offset<words.length;offset++){frame("item/agentMessage/delta",{itemId:"answer",offset,delta:words[offset]});if(offset%3===0)await page.waitForTimeout(12)}
  await expect.poll(()=>page.evaluate(()=>window.seen.at(-1))).toMatch(/12 files changed\. ·*$/);const seen=await page.evaluate(()=>window.seen);expect(seen.length).toBeGreaterThan(8);
  for(const text of seen)expect(text,text).not.toMatch(/ada|@|exam|\.com|40|USD?\b/);expect(seen.some(text=>text.startsWith("Write to ··············· now")),"what follows shows while the address is covered").toBe(true);
  frame("turn/completed",{turn:ended([segment("answer",words)])});await expect.poll(()=>page.evaluate(()=>window.seen.at(-1))).toBe("Write to ··············· now, it costs ······ today and 12 files changed. Done.");
});

test("SETTINGS-PRIVATE-01: nothing of the text shows through its bar, selected or not",async({page,context})=>{
  const looks=[];
  for(const address of ["ada@example.com","eve@example.org"]){
    const tab=await context.newPage();await open(tab,{history:[ended([segment("answer",`Ask \`${address}\` first.`)])],settings:{nextUi:{coverPrivate:true}},title:"Mail"});await expect.poll(()=>covered(tab)).toContain(address);
    const code=hook(tab,"md.block").locator("code"),bar=await code.screenshot();await tab.evaluate(()=>getSelection().selectAllChildren(document.querySelector('[data-tb="md.block"] code')));looks.push([bar,await code.screenshot()]);await tab.close();
  }
  const [[bar,selected],[other,otherSelected]]=looks;expect(bar.equals(other)).toBe(true);expect(selected.equals(otherSelected)).toBe(true);expect(selected.equals(bar),"a selection shows on the bar").toBe(false);
});

test("SETTINGS-PRIVATE-01: a window that opens again with the switch on covers what it draws before the settings are read, and a code block and a list are covered too",async({page})=>{
  const {reading}=await open(page,{history:[ended([segment("answer",`- Call +1 or write to ada@example.com\n- Pay EUR 30\n\n\`\`\`sh\ncurl -H "Authorization: Bearer abc123def456" http://10.1.2.3/ | awk '{print $1}'\n\`\`\``)])],settings:{nextUi:{coverPrivate:true}}});
  const all=["10.1.2.3","EUR 30","abc123def456","ada@example.com","bob@example.org","eve@example.net"],found=async()=>[...new Set(await covered(page))].sort();await expect.poll(found).toEqual(all);
  const settings=Promise.withResolvers();reading.wait=settings.promise;await page.reload();await expect(page.locator('[data-tb="sidebar.row"]').first()).toContainText("bob@example.org");expect(await found()).toContain("bob@example.org");await expect(root(page)).toHaveAttribute("data-tb-private","true");settings.resolve();await expect.poll(found).toEqual(all);
});
