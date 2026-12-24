import { test, expect } from "@playwright/test";
import { MUSE_SANDBOX_UNAVAILABLE_CARD } from "../../src/muse-agent-session.mjs";
import { MUSE_SANDBOX_REFUSED_COMMAND } from "../../src/muse-rows.mjs";
import { onMuse } from "./harness-page.js";
import { hook } from "./helpers.js";

// What Muse Code asks of the person, from Muse's own question to the answer it gets: the stand-in Muse asks as the recorded Muse sessions
// ask and records what Trebell answers.
const TOUCH=["Allow once","Always allow in this workspace: touch ...","Reject"],COMMAND="touch trebell-approved.txt";
const decided=async frames=>(await frames("approval/decide")).map(frame=>frame.params.choiceId);

test("REQUEST-APPROVAL-01, LEDGER-REQ-28: Muse Code's approval comes with Muse's own three choices, Allow once lets the command run and Reject keeps it from running",async({page},info)=>{
  await onMuse(page,info,{},async({thread,open,say,rows,ended,card,frames})=>{
    await open(thread());await say("Please ask approval to touch trebell-approved.txt");await expect(card.title).toHaveText("Command needs approval");
    await expect(hook(card.view,"request.command")).toHaveText(COMMAND);await expect(card.options).toHaveText(TOUCH);
    await card.press("Allow once");await ended("finished");await expect(rows.answer).toHaveText("APPROVED");
    await say("Please ask approval once more");await expect(rows.request).toHaveCount(2);await expect(card.options).toHaveCount(3);
    await card.press("Reject");await ended("finished");await expect(rows.answer.last()).toHaveText("REJECTED");expect(await decided(frames)).toEqual(["allow_once","abort"]);
  });
});

test("REQUEST-APPROVAL-01, CONV-STEP-02, LEDGER-REQ-29: where Muse Code cannot use its sandbox the card says before the answer that allowing the command will not run it, and the command that never started says why on its step",async({page},info)=>{
  await onMuse(page,info,{environment:{MUSE_FAKE_SANDBOX:"unavailable"}},async({thread,open,say,rows,ended,unfold,card,frames})=>{
    await open(thread());await say("Please ask approval to touch trebell-approved.txt");await expect(card.view).toContainText(MUSE_SANDBOX_UNAVAILABLE_CARD);
    await expect(hook(card.view,"request.command")).toHaveText(COMMAND);await expect(card.options).toHaveText(TOUCH);
    await card.press("Allow once");await ended("finished");await expect(rows.answer).toHaveText("COULD NOT RUN IT");expect(await decided(frames)).toEqual(["allow_once"]);
    // The step goes by what Muse says the command is for, and opens to its line.
    await unfold();const step=rows.step("Run the command");await expect(step).toHaveAttribute("data-tb-state","failed");await expect(rows.line).toHaveAttribute("data-tb-failed","1");
    await hook(step,"step.toggle").click();const body=hook(step,"step.body");await expect(hook(step,"step.command")).toHaveText(COMMAND);await expect(body).toContainText(MUSE_SANDBOX_REFUSED_COMMAND);await expect(body).not.toContainText(/windows_elevated|environment failure/);
  });
});

test("REQUEST-APPROVAL-01, LEDGER-REQ-24: a staged command's card follows Muse to its next stage with that stage's own choices, and Always allow saves that stage's rule",async({page},info)=>{
  await onMuse(page,info,{holds:["stage"]},async({thread,open,say,rows,ended,card,frames,release})=>{
    await open(thread());await say("Please run the staged approval");await expect(card.view).toContainText("Stage 1 of 2: touch a.txt");
    await expect(hook(card.view,"request.command")).toHaveText("touch a.txt && rm b.txt");await expect(card.options).toHaveText(TOUCH);
    await release("stage");await expect(card.view).toContainText("Stage 2 of 2: rm b.txt");await expect(card.view).not.toContainText("Stage 1 of 2");await expect(rows.request.and(page.locator('[data-tb-state="waiting"]'))).toHaveCount(1);
    await expect(hook(card.view,"request.command")).toHaveText("touch a.txt && rm b.txt");await expect(card.options).toHaveText(["Allow once","Always allow in this workspace: rm ...","Reject","Always reject in this workspace: rm ..."]);
    await card.press("Always allow in this workspace: rm ...");await ended("finished");await expect(rows.answer).toHaveText("STAGE DECIDED: allow_local_prefix_rm");
    expect((await frames("approval/decide")).map(frame=>[frame.params.choiceId,frame.params.requirementId.sourceIndex])).toEqual([["allow_local_prefix_rm",1]]);
  });
});

test("REQUEST-PLACE-01, LEDGER-REQ-25: Stop leaves the approval of a workflow agent Muse still runs waiting, and Allow once then reaches Muse",async({page},info)=>{
  await onMuse(page,info,{},async({thread,open,say,rows,ended,card,frames})=>{
    await open(thread());await say("Please run the workflow whose child approval waits");await expect(card.view).toContainText("Asked by a Muse Code workflow agent.");
    await rows.stop.click();await ended("stopped");await expect(card.view).toHaveAttribute("data-tb-state","waiting");await expect(card.view).toContainText("Asked by a Muse Code workflow agent.");
    await expect(hook(card.view,"request.command")).toHaveText(COMMAND);await expect(card.options).toHaveText(TOUCH);expect(await decided(frames)).toEqual([]);
    await card.press("Allow once");await expect(card.view).toHaveText("Answered: Allow once");await expect.poll(()=>decided(frames)).toEqual(["allow_once"]);
  });
});

test("REQUEST-APPROVAL-01, CONV-STEP-03, LEDGER-REQ-25: a workflow agent's approval names the agent and says that it runs on past the turn that started it, also once Stop ends the message's turn it came in",async({page},info)=>{
  const LINE="Asked by the workflow agent alpha, which runs on past the turn that started it.",alpha="Workflow alpha-beta · alpha";
  await onMuse(page,info,{environment:{MUSE_FAKE_WORKFLOW_MS:"40"},holds:["workflow_agent","child_ask"]},async({thread,open,say,rows,ended,unfold,card,frames,release})=>{
    await open(thread());await say("Please run workflow alpha-beta");await ended("finished");await unfold(0);await expect(rows.step(alpha)).toHaveAttribute("data-tb-state","running");
    await say("Hello Muse, hold until steered");await expect(rows.line).toHaveCount(2);await expect(rows.stop).toBeVisible();await expect(rows.text.last()).toContainText("Muse fixture reply");
    await release("child_ask");await expect(card.view).toContainText(LINE);await expect(hook(card.view,"request.command")).toHaveText(COMMAND);
    await rows.stop.click();await ended("stopped");await expect(card.view).toContainText(LINE);await expect(card.options).toHaveText(TOUCH);expect(await decided(frames)).toEqual([]);
    await unfold(0);await expect(rows.step(alpha)).toHaveAttribute("data-tb-state","running");
    await card.press("Allow once");await expect(card.view).toHaveText("Answered: Allow once");await expect.poll(()=>decided(frames)).toEqual(["allow_once"]);
  });
});

test("REQUEST-APPROVAL-01, CONV-STEP-03, LEDGER-REQ-25: a subagent's approval names the subagent, and Stop leaves it waiting while the subagent's step says that it stopped with its turn",async({page},info)=>{
  const LINE="Asked by the subagent counter.";
  await onMuse(page,info,{},async({thread,open,say,rows,ended,unfold,card,frames})=>{
    await open(thread());await say("Please have the subagent approval wait");await expect(card.view).toContainText(LINE);await expect(card.view).not.toContainText("runs on past the turn");await expect(rows.stop).toBeVisible();
    await rows.stop.click();await ended("stopped");await expect(card.view).toContainText(LINE);expect(await decided(frames)).toEqual([]);
    await unfold();await expect(rows.steps.filter({hasText:"Stopped with its turn"})).toHaveCount(1);
    await card.press("Allow once");await expect(card.view).toHaveText("Answered: Allow once");await expect.poll(()=>decided(frames)).toEqual(["allow_once"]);
  });
});

test("REQUEST-APPROVAL-01, LEDGER-REQ-26: in Full access a workflow agent's protected write still waits for the person's own answer",async({page},info)=>{
  await onMuse(page,info,{},async({thread,open,say,rows,ended,card,frames})=>{
    await open(thread("Settings",{permission:"full"}));await expect(hook(page,"composer.access")).toHaveAttribute("data-tb-access","full");
    await say("Please have the protected child write its settings");await expect(card.title).toHaveText("Write to a protected file needs approval");
    await expect(card.view).toContainText("Asked by a Muse Code workflow agent.");await expect(card.view).toContainText(".muse/settings.json");await expect(card.options).toHaveText(["Allow once","Reject"]);expect(await decided(frames)).toEqual([]);
    await card.press("Reject");await ended("finished");await expect(rows.answer).toHaveText("REJECTED");expect(await decided(frames)).toEqual(["deny"]);
  });
});

test("REQUEST-APPROVAL-01, LEDGER-REQ-27: a file Muse asks to read outside the workspace shows with its whole path, and Allow once lets Muse read it",async({page},info)=>{
  await onMuse(page,info,{},async({thread,open,say,rows,ended,card,frames})=>{
    await open(thread());await say("Please read outside the workspace");await expect(card.title).toHaveText("Read outside the workspace needs approval");
    await expect(card.view).toContainText(/(?:[A-Za-z]:)?[\\/][^\n]*[\\/]outside-notes\.txt/);await expect(card.options).toHaveText(["Allow once","Reject"]);
    await card.press("Allow once");await ended("finished");await expect(rows.answer).toHaveText("READ IT");expect(await decided(frames)).toEqual(["allow_once"]);
  });
});

test("REQUEST-QUESTION-01, LEDGER-REQ-30: Muse Code's question comes with Muse's options, and the person's choice and own words reach Muse as its answer",async({page},info)=>{
  await onMuse(page,info,{},async({thread,open,say,rows,ended,card,frames})=>{
    await open(thread());await say("Please ask question about the approach");await expect(card.view).toContainText("Which approach should I take?");
    const options=hook(card.view,"question.option");await expect(options).toHaveCount(2);await expect(options.first()).toContainText("One file at a time");
    await options.filter({hasText:"Narrow"}).click();await hook(card.view,"question.own").fill("Leave the CLI alone");await hook(card.view,"question.submit").click();
    await ended("finished");await expect(rows.answer).toHaveText("ANSWERED: Narrow — Leave the CLI alone");
    expect((await frames("userInput/answer")).map(frame=>frame.params.answers)).toEqual([[{questionId:"approach",selectedLabel:"Narrow",note:"Leave the CLI alone"}]]);
  });
});

test("REQUEST-PLACE-01, LEDGER-REQ-31: an approval Muse's reviewer decides leaves by itself, with nothing sent for it",async({page},info)=>{
  await onMuse(page,info,{holds:["review"]},async({thread,open,say,rows,ended,card,frames,release})=>{
    await open(thread());await say("Muse's reviewer decides this one");await expect(card.options).toHaveText(TOUCH);
    await release("review");await ended("finished");await expect(rows.answer).toHaveText("THE REVIEWER ALLOWED IT");await expect(card.view).toHaveText("No longer waiting for an answer");await expect(card.options).toHaveCount(0);expect(await frames("approval/decide")).toEqual([]);
  });
});
