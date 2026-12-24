import { test, expect } from "@playwright/test";
import { writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { MUSE_COMPACTION_BLOCKS_MODE_CHANGE } from "../../src/muse-agent-session.mjs";
import { onMuse } from "./harness-page.js";
import { hook } from "./helpers.js";

// A Muse Code thread's composer: Muse's own models, levels and commands as its manager lists them, and what an access level that needs
// another host does while Muse's own work holds the one that runs (tests/fixtures/muse/fake-muse.cjs).
const SKILLS=fileURLToPath(new URL("../../tests/fixtures/muse/skill-list-1.4.13.json",import.meta.url)),FULL=["serve","--trust-workspace","--disable-sandbox"],SUPERVISED=["serve","--trust-workspace"];
// The list the server answers for Muse Code, read from the stand-in as the server reads it.
const listOf=async({muse})=>{
  const {models,preferred,metadata,inventory}=await muse.manager.models("muse");
  return {agentRuntime:"muse",ready:true,models,defaultModel:preferred||null,metadata:{provider:"muse",agentRuntime:"muse",models:metadata},...(inventory?{inventory}:{})};
};
const listed=async(page,{stand})=>{const json=await listOf(stand);await page.route(/\/api\/models\?(?=.*harness=muse)/,route=>route.fulfill({json}))};
const picks=(page,name)=>page.locator(`[data-tb="composer.${name}.option"]`),commands=page=>hook(page,"composer.menu.item").evaluateAll(all=>all.map(one=>one.dataset.tbCommand));

test("COMPOSER-MODEL-01, COMPOSER-EFFORT-01, LEDGER-COMP-78, LEDGER-COMP-70: a Muse Code thread lists Muse's models with what Muse says of them and the Thinking levels each offers, and a turn runs on what is picked",async({page},info)=>{
  const world={};
  await onMuse(page,info,{route:listed,services:{models:()=>listOf(world.stand)}},async({thread,open,say,rows,ended,frames,stand})=>{
    world.stand=stand;const id=thread("Models",{patch:{model:"muse-spark-1.2"}});await open(id);const model=hook(page,"composer.model"),thinking=hook(page,"composer.thinking");
    await expect(model).toContainText("Muse Code, Muse Spark 1.2");await expect(page.locator(`[data-tb="sidebar.row"][data-tb-thread-id="${id}"]`)).toContainText("Muse Code");
    await model.click();await expect(picks(page,"model")).toHaveCount(4);await expect(picks(page,"model").first()).toHaveText("Wonder 1.0 PreviewPreview release of Muse Wonder.");await expect(hook(page,"composer.model.about")).toHaveText(["Preview release of Muse Wonder."]);
    await expect(picks(page,"model").nth(1)).toHaveText("Muse Spark 1.3");await expect(page.getByText("Local coder")).toHaveCount(0);await picks(page,"model").first().click();
    await thinking.click();await expect(picks(page,"thinking")).toHaveText([/Default/,"Minimal","Low","Medium","High",/^Extra high/,"Max"]);await picks(page,"thinking").nth(5).click();
    await say("Hello Muse");await ended("finished");await expect(rows.answer).toHaveText("Muse fixture reply on muse-wonder-1.0 at xhigh effort.");
    // Another model's own levels take their place, and the next turn goes there in the same session.
    await model.click();await picks(page,"model").filter({hasText:"Contributor"}).click();await thinking.click();await expect(picks(page,"thinking")).toHaveText([/Default/,"Low","Medium","High"]);await picks(page,"thinking").nth(3).click();
    await say("And again");await ended("finished");await expect(rows.answer.last()).toHaveText("Muse fixture reply on muse-spark-1.3-contributor at high effort.");
    expect((await frames("session/setModel")).at(-1).params.model).toEqual({modelId:"muse-spark-1.3-contributor",providerId:"meta"});
  });
});

test("COMPOSER-SLASH-01, LEDGER-COMP-79: the / menu offers Muse's own commands, one picked runs as Muse's command with the person's words after it, and a thread runs what its own session lists and sends the rest as words",async({page},info)=>{
  const own=info.outputPath("session-skills.json");await writeFile(own,JSON.stringify({result:{skills:[{selector:"release-notes",description:"Draft the release notes from the merged work."},{selector:"grill",description:"Grill the plan until it holds."}]}}));
  await onMuse(page,info,{route:listed,environment:{MUSE_FAKE_SKILLS:SKILLS,MUSE_FAKE_SESSION_SKILLS:own}},async({thread,open,say,rows,ended,frames})=>{
    const item=name=>page.locator(`[data-tb="composer.menu.item"][data-tb-command="${name}"]`),sent=async()=>(await frames("turn/start")).at(-1).params.input;
    await open(thread());await rows.input.focus();await page.keyboard.type("/");await expect(item("doctor")).toContainText("Diagnose Muse Code product/runtime issues from installed binary evidence.");
    expect(await commands(page)).toEqual(expect.arrayContaining(["compact","doctor","grill","import","migrate"]));
    await page.keyboard.type("gri");await expect(hook(page,"composer.menu.item")).toHaveCount(1);await page.keyboard.press("Enter");await expect(rows.input).toHaveValue("/grill ");
    await page.keyboard.type("the release plan");await page.keyboard.press("Enter");await ended("finished");await expect(rows.answer).toHaveText("RAN /grill: the release plan");
    expect(await sent()).toEqual([{type:"skill",selector:"grill",arguments:"the release plan"}]);
    // The session's own list is there now: its folder's skill among them, and not one only the harness's list has.
    await rows.input.focus();await page.keyboard.type("/");await expect(item("release-notes")).toContainText("Draft the release notes from the merged work.");await expect(item("grill")).toHaveCount(1);await expect(item("doctor")).toHaveCount(0);
    await rows.input.fill("/release-notes for 2.1.4");await rows.input.press("Enter");await expect(rows.line).toHaveCount(2);await ended("finished");await expect(rows.answer.last()).toHaveText("RAN /release-notes: for 2.1.4");
    for(const text of ["/doctor the build","/tmp holds the build output"]){
      await say(text);await ended("finished");
      expect((await sent()).some(part=>part.type==="skill")).toBe(false);expect(JSON.stringify(await sent())).toContain(text);
    }
  });
});

const REPORT={MUSE_FAKE_WORKFLOW_MS:"40",MUSE_FAKE_REPORT_HOLD:"1"},SAID="The alpha and beta agents are done.",WAITS="Muse Code is still writing its report on the work it finished, and this mode needs a new Muse Code host, which would stop the report.";
test("COMPOSER-ACCESS-01, COMPOSER-SENT-01, LEDGER-COMP-80: a message at another access level while Muse Code compacts is not sent, says to wait and keeps its draft, and neither the thread's level nor its host changes",async({page},info)=>{
  await onMuse(page,info,{environment:{MUSE_FAKE_COMPACT:"hold"}},async({thread,open,say,rows,ended,access,frames,hosts,store})=>{
    const id=thread("Full",{permission:"full"});await open(id);await say("First message");await ended("finished");await hook(page,"composer.context").click();await expect.poll(async()=>(await frames("session/compact")).length).toBe(1);
    await access("supervised");await rows.input.fill("Now in Supervised");await rows.input.press("Enter");
    await expect(rows.note).toHaveText(`Your message was not sent. ${MUSE_COMPACTION_BLOCKS_MODE_CHANGE}`);await expect(rows.input).toHaveValue("Now in Supervised");await expect(rows.compaction).toHaveAttribute("data-tb-state","running");
    expect([(await frames("turn/start")).length,await hosts(),store.get(id).providerMeta.permissionProfile]).toEqual([1,[FULL],"full"]);
  });
});

test("COMPOSER-FOLLOW-01, LEDGER-COMP-80: a message steered at another access level while Muse Code writes its report is not sent and says to wait, and back at the thread's level it goes into the report",async({page},info)=>{
  await onMuse(page,info,{settings:{followUpMode:"steer"},environment:REPORT},async({thread,open,say,rows,ended,access,frames,hosts})=>{
    await open(thread("Full",{permission:"full"}));await say("Please run workflow alpha-beta");await expect(rows.text.last()).toHaveText(SAID);await expect(rows.stop).toBeVisible();
    await access("supervised");await rows.input.fill("Ask before you run anything");await expect(rows.send).toHaveAttribute("data-tb-mode","steer");await rows.input.press("Enter");
    await expect(rows.note).toContainText(`${WAITS} Wait for it to finish (or stop it), or keep the current mode, then send the message again.`);await expect(rows.input).toHaveValue("Ask before you run anything");
    expect([await frames("turn/steer"),(await frames("turn/start")).length,await hosts()]).toEqual([[],1,[FULL]]);await expect(rows.error).toHaveCount(0);
    await access("full");await rows.input.press("Enter");await ended("finished");await expect(rows.text.filter({hasText:"Steered: Ask before you run anything."})).toHaveCount(1);await expect(rows.input).toHaveValue("");await expect(rows.note).toHaveCount(0);
    expect([(await frames("turn/steer")).length,await hosts()]).toEqual([1,[FULL]]);
  });
});

test("COMPOSER-QUEUE-01, LEDGER-COMP-81: a message queued at another access level and sent now while Muse Code writes its report stays queued and says why, and goes by itself at its own level once the report ends",async({page},info)=>{
  await onMuse(page,info,{environment:REPORT,holds:["report_end"]},async({thread,open,say,rows,ended,access,frames,hosts,release})=>{
    const queued=hook(page,"queue.item"),refused=()=>expect(hook(page,"queue")).toContainText(`${WAITS} It stays queued and goes once the report ends.`);
    await open(thread());await say("Please run workflow alpha-beta");await expect(rows.text.last()).toHaveText(SAID);await access("full");
    await rows.input.fill("Now in Full access");await expect(rows.send).toHaveAttribute("data-tb-mode","queue");await rows.input.press("Enter");await expect(queued).toContainText("Now in Full access");
    await rows.input.press("Control+Shift+Enter");await refused();await hook(queued,"queue.sendNow").click();await refused();await expect(queued).toHaveCount(1);await expect(rows.stop).toBeVisible();
    expect([await frames("turn/steer"),await hosts()]).toEqual([[],[SUPERVISED]]);
    await release("report_end");await expect(rows.answer.last()).toContainText("Muse fixture reply");await ended("finished");await expect(queued).toHaveCount(0);await expect(page.getByText(WAITS)).toHaveCount(0);
    expect([await frames("turn/steer"),await hosts()]).toEqual([[],[SUPERVISED,FULL]]);
  });
});
