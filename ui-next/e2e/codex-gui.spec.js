import { test, expect } from "@playwright/test";
import { codexWorld } from "../../tests/fixtures/codex-world.mjs";
import { hook } from "./helpers.js";

// Codex threads in the page the GUI server gives, the whole way (WIRE-CODEX-01 to WIRE-CODEX-03): the page's own socket, the server that
// follows the thread, the Codex relay with its rules, and a stand-in Codex in processes of its own. Trebell Native is the app's harness
// throughout, and only a press in the page starts a turn.
async function app(page,scenario,run,options){
  const closes=[];
  try{
    const w=await codexWorld(close=>closes.push(close),scenario,options),sent=[];
    page.on("websocket",ws=>{if(ws.url().endsWith("/api/agent/ws"))ws.on("framesent",frame=>sent.push(JSON.parse(String(frame.payload))))});
    await run({...w,sent:method=>sent.filter(message=>message.method===method).map(message=>message.params)});
    // The page opened no socket of Codex's, and the app's own harness stayed as it was.
    expect((await w.api("/api/settings")).agentRuntime).toBe("native");
  }finally{for(const close of closes.reverse())await close()}
}
const input=page=>hook(page,"composer.input"),send=page=>hook(page,"composer.send");
const item=(page,kind,phase)=>page.locator(`[data-tb="turn.item"][data-tb-kind="${kind}"]${phase?`[data-tb-phase="${phase}"]`:""}`);
const final=page=>page.locator('[data-tb="turn.item"][data-tb-phase="final"]'),ended=page=>hook(page,"turn.working").last();
async function draftInCodex(page,w,text){
  await page.goto(w.url()+"/next/");await expect(hook(page,"notices")).toContainText("Trebell Native has no API key");await hook(page,"start.harnessPicker").click();await page.locator('[data-tb="start.harness"][data-tb-harness="codex"]').click();
  await expect(hook(page,"composer.model")).toHaveText("Codex, GPT-6-ASTRA");await expect(hook(page,"notice")).toHaveCount(0);await input(page).fill(text);await expect(send(page)).toHaveAttribute("data-tb-state","ready");
}
const choice=(page,name)=>page.getByRole("menuitemradio",{name,exact:true}),opened=async page=>{for(const line of [ended(page),hook(page,"turn.group")])if(await line.count()&&await line.getAttribute("aria-expanded")==="false")await line.click()};
// The rows of the conversation stand one under the other, each once.
const tidy=page=>expect.poll(()=>page.locator("[data-tb-follow]").evaluate(el=>{
  const rows=[...el.querySelectorAll("[data-index]")].sort((a,b)=>a.dataset.index-b.dataset.index).map(row=>({key:row.querySelector("[data-tb-row-id]")?.dataset.tbRowId,box:row.getBoundingClientRect()}));
  return {over:rows.filter((row,index)=>index&&row.box.top<rows[index-1].box.bottom-1).map(row=>row.key),twice:rows.length-new Set(rows.map(row=>row.key)).size};
})).toEqual({over:[],twice:0});
const option=(page,decision)=>page.locator(`[data-tb="request.option"][data-tb-decision="${decision}"]`);

test("COMPOSER-HARNESS-02 d, PRIN-NATIVE-01: a fresh install names Codex as its harness and still starts a first thread in Trebell Native; once the first run is done, Codex is the person's default",async({page})=>{
  const closes=[],picker=hook(page,"start.harnessPicker");
  try{
    const w=await codexWorld(close=>closes.push(close),{},{settings:{agentRuntime:"codex",agentRuntimeInstanceId:"codex-default",onboardingComplete:false}});
    await page.goto(w.url()+"/next/");await expect(hook(page,"sidebar.harness")).toContainText("Codex");await expect(picker).toContainText("Trebell Native");
    await w.api("/api/settings",{onboardingComplete:true});await page.reload();
    await expect(picker).toContainText("Codex");await expect(hook(page,"composer.model")).toHaveText("Codex, GPT-6-ASTRA");
    expect((await w.api("/api/settings")).agentRuntime).toBe("codex");
  }finally{for(const close of closes.reverse())await close()}
});

test("WIRE-CODEX-01 a, COMPOSER-HARNESS-02, WIRE-PLAN-01: a new Codex thread shows its thoughts, text, plan, command, edit and answer live and in order, half way through a reload too, and the same afterwards",async({page})=>{
  const words="I'll run the parser's tests first.",answer="The offset starts at **zero** now.";
  await app(page,{steps:[
    {think:["**Reading the parser**\n\nIt counts columns from one."]},{say:words,phase:"commentary"},
    {plan:[["Run the tests","inProgress"],["Fix the offset","pending"]]},{run:"node --test",trusted:true,output:"offset: expected 0, got 1\n",hold:"tests"},
    {plan:[["Run the tests","completed"],["Fix the offset","inProgress"]]},{edit:"parser.js"},{plan:[["Run the tests","completed"],["Fix the offset","completed"]]},{usage:12_000},{say:answer},
  ]},async w=>{
    await draftInCodex(page,w,"Fix the offset in parser.js");await hook(page,"composer.access").click();await page.locator('[data-tb="composer.access.option"][data-tb-access="edits"]').click();await input(page).press("Enter");await expect(page).toHaveURL(/\/next\/thread\/.+/);
    const live=async()=>{
      await expect(item(page,"userMessage")).toHaveText("Fix the offset in parser.js");await expect(hook(page,"turn.meta")).toContainText("Codex, GPT-6-ASTRA, Auto-accept edits");
      await expect(hook(page,"reasoning.line")).toContainText("Reading the parser");await expect(item(page,"textSegment","commentary")).toHaveText(words);
      await expect(hook(item(page,"commandExecution"),"step.tail")).toHaveText("offset: expected 0, got 1");await expect(hook(page,"plan.strip")).toContainText("Run the tests");
    };
    await live();await tidy(page);await page.reload();await live();await tidy(page);await w.release("tests");
    await expect(ended(page)).toHaveAttribute("data-tb-state","ended");await expect(final(page)).toHaveText("The offset starts at zero now.");await opened(page);
    const kinds=()=>page.locator('[data-tb="turn.item"]').evaluateAll(rows=>rows.map(row=>row.dataset.tbKind));
    const order=await kinds();expect(order.filter(kind=>kind!=="reasoning")).toEqual(["userMessage","textSegment","commandExecution","fileChange","textSegment"]);
    await expect(hook(page,"turn.plan")).toContainText("2 of 2 done");await page.reload();await expect(final(page)).toHaveText("The offset starts at zero now.");await opened(page);expect(await kinds()).toEqual(order);
    await expect(page.locator('[data-tb="sidebar.row"]')).toContainText("Fix the offset in parser.js");
    expect(w.sent("trebell/turn/submit")).toHaveLength(1);for(const method of ["thread/start","turn/start","thread/resume"])expect(w.sent(method),method).toEqual([]);expect((await w.requests("turn/start")).length).toBe(1);
  });
});

test("REQUEST-APPROVAL-01: in Supervised Codex asks before its first command and its first edit, each with what it would do, and a yes for the session covers the next of its kind",async({page})=>{
  await app(page,{steps:[{run:"npm test",output:"1 failed\n"},{run:"npm run lint",output:"ok\n"},{edit:"parser.js"},{say:"Fixed."}]},async w=>{
    await draftInCodex(page,w,"Fix the parser");await expect(hook(page,"composer.access")).toHaveAttribute("data-tb-access","supervised");await input(page).press("Enter");
    const card=hook(page,"request.approval");await expect(card).toContainText("Command needs approval");await expect(hook(page,"request.command")).toHaveText("npm test");await option(page,"acceptForSession").click();
    await expect(card).toContainText("File changes need approval");await expect(hook(page,"request.path")).toHaveText("parser.js");await expect(hook(page,"request.lines")).toContainText("+export const offset=0;");await option(page,"accept").click();
    await expect(final(page)).toHaveText("Fixed.");expect((await w.answers()).map(entry=>[entry.method,entry.result.decision])).toEqual([["item/commandExecution/requestApproval","acceptForSession"],["item/commandExecution/requestApproval","acceptForSession"],["item/fileChange/requestApproval","accept"]]);
  });
});

test("WIRE-CODEX-02, REQUEST-APPROVAL-01, REQUEST-QUESTION-01: Codex's command, its questions with a secret one and a page to open are asked as cards, and each answer goes back as Codex takes it",async({page})=>{
  const link="https://docs.example.com/in?x=1";
  await app(page,{steps:[
    {run:"npm ci",ask:true,reason:"Installs the packages."},
    {request:"item/tool/requestUserInput",params:{questions:[{id:"runner",header:"Runner",question:"Which runner?",isOther:false,options:[{label:"node --test",description:"Built in"},{label:"vitest",description:"Faster"}]},{id:"key",header:"Key",question:"The registry's key?",isOther:true,isSecret:true,options:null}]},then:"Answers: ",phase:"commentary"},
    {request:"mcpServer/elicitation/request",params:{serverName:"docs",mode:"url",message:"Sign in to read the docs.",url:link,elicitationId:"e1"},then:"Page: ",phase:"commentary"},
    {say:"All set."},
  ]},async w=>{
    await draftInCodex(page,w,"Set the project up");await input(page).press("Enter");
    const approval=hook(page,"request.approval"),question=hook(page,"request.question");
    await expect(approval).toContainText("Command needs approval");await expect(approval).toContainText("Installs the packages.");await expect(hook(page,"request.command")).toHaveText("npm ci");
    // What the turn does at that moment is wait, and both of its lines and the step say so.
    const live=hook(page,"turn.live");await expect(hook(page,"turn.working")).toContainText("Waiting for you");await expect(live).toContainText("npm ci");await expect(live).toContainText("Waiting for approval");await expect(item(page,"commandExecution")).toContainText("Waiting for approval");
    await expect(option(page,"acceptForSession")).toHaveText("Allow commands this session");await option(page,"accept").click();
    await expect(question).toContainText("Codex asks");await expect(question).toContainText("Which runner?");await expect(hook(page,"question.own")).toHaveCount(1);await expect(hook(page,"question.own")).toHaveAttribute("type","password");await expect(hook(page,"question.attach")).toHaveCount(0);
    await expect(live).toHaveText("Waiting for you");
    await question.getByRole("button",{name:/node --test/}).click();await hook(page,"question.own").fill("npm_secret");await hook(page,"question.submit").click();
    await expect(approval).toContainText("docs asks you to open a page");await expect(approval).toContainText("Sign in to read the docs.");await expect(hook(page,"request.link")).toHaveAttribute("href",link);await expect(hook(page,"request.link")).toHaveAttribute("rel","noopener noreferrer");
    await approval.getByRole("button",{name:"I have done it"}).click();await expect(final(page)).toHaveText("All set.");
    expect((await w.answers()).map(entry=>entry.result)).toEqual([{decision:"accept"},{answers:{runner:{answers:["node --test"]},key:{answers:["npm_secret"]}}},{action:"accept",content:null,_meta:null}]);
    // The questions stay with their answers, the secret one without its own, in the order all three were asked.
    await expect(hook(page,"turn.request")).toHaveText(["Allowed once",/^Which runner\?You said: node --testOther choices: vitestThe registry's key\?You gave an answer that only the agent reads$/,"Answered: I have done it"]);await expect(page.locator("body")).not.toContainText("npm_secret");
  });
});

test("COMPOSER-FOLLOW-01, COMPOSER-QUEUE-01, CONV-STOP-01, LEDGER-COMP-69: behind a Codex turn a message waits its turn, Send now takes one into it, Stop ends a turn with what it wrote, and the keyboard is back in the composer after each send",async({page})=>{
  await app(page,{scripts:{"Then the docs":[{say:"The docs match."}],"Never ends":[{say:"Half of an answer",phase:"commentary"},{wait:"never"}]},steps:[{say:"Working on it.",phase:"commentary"},{wait:"first"},{say:"The parser is fixed."}]},async w=>{
    await draftInCodex(page,w,"Fix the parser");await input(page).press("Enter");await expect(item(page,"textSegment","commentary")).toHaveText("Working on it.");
    for(const text of ["Keep the tests small","Then the docs"]){await input(page).fill(text);await expect(send(page)).toHaveAttribute("data-tb-mode","queue");await input(page).press("Enter");await expect(input(page)).toHaveValue("");await expect(input(page)).toBeFocused();await expect(hook(page,"queue.item").last()).toContainText(text)}
    await hook(page,"queue.item").first().locator('[data-tb="queue.sendNow"]').click();await expect(hook(page,"queue.item")).toHaveCount(1);await expect(item(page,"userMessage")).toContainText(["Fix the parser","Keep the tests small"]);
    expect((await w.requests("turn/steer")).length).toBe(1);await w.release("first");
    await expect(final(page)).toHaveText(["The parser is fixed.","The docs match."]);await expect(hook(page,"queue.item")).toHaveCount(0);
    await input(page).fill("Never ends");await send(page).click();await expect(input(page)).toBeFocused();await expect(item(page,"textSegment","commentary").last()).toHaveText("Half of an answer");
    await hook(page,"turn.stop").click();await expect(ended(page)).toHaveAttribute("data-tb-state","ended");await expect(ended(page)).toContainText("Stopped");await expect(item(page,"textSegment","commentary").last()).toHaveText("Half of an answer");
    expect((await w.requests("turn/interrupt")).length).toBe(1);await page.reload();await expect(ended(page)).toContainText("Stopped");
  });
});

test("COMPOSER-QUEUE-01, LEDGER-COMP-131, LEDGER-COMP-130: a message queued behind a Codex turn is edited as the draft it was with its file, goes to Codex by the line it opens a file from, and shows without that line",async({page})=>{
  await app(page,{steps:[{say:"Working on it.",phase:"commentary"},{wait:"first"},{say:"Done."}],scripts:{"Read these":[{say:"Read."}]}},async w=>{
    await draftInCodex(page,w,"Fix the parser");await input(page).press("Enter");await expect(item(page,"textSegment","commentary")).toHaveText("Working on it.");
    await input(page).fill("Read this");await page.locator('[data-tb="composer"] input[type="file"]').setInputFiles([{name:"notes.txt",mimeType:"text/plain",buffer:Buffer.from("remember")}]);
    await expect(hook(page,"composer.chip")).toHaveCount(1);await expect(send(page)).toHaveAttribute("data-tb-mode","queue");await expect(send(page)).toHaveAttribute("data-tb-state","ready");await input(page).press("Enter");await expect(hook(page,"queue.item")).toContainText("Read this");
    await hook(page,"queue.edit").click();await expect(input(page)).toHaveValue("Read this");await expect(hook(page,"composer.chip")).toContainText("notes.txt");
    await input(page).fill("Read these");await input(page).press("Enter");await expect(hook(page,"queue.item")).toContainText("Read these");await expect(input(page)).toHaveValue("");await w.release("first");
    await expect(final(page)).toHaveText(["Done.","Read."]);expect((await w.requests("turn/start")).at(-1).params.input[0].text).toMatch(/^Read these\n\n\[File attachment "notes\.txt" at .+\]$/);
    const message=item(page,"userMessage").last();await expect(message).toContainText("Read these");await expect(message).toContainText("notes.txt");await expect(message).not.toContainText("File attachment");
  });
});

test("COMPOSER-SENT-01, COMPOSER-DRAFT-01, LEDGER-COMP-89: a message Codex refuses once the person has gone to a new chat comes back to the thread it was for, with why, and leaves the new chat's draft alone",async({page})=>{
  await app(page,{steps:[{say:"Ready."}],refuses:{words:"Refuse this",hold:"refusal",message:"This model is not available right now"}},async w=>{
    await draftInCodex(page,w,"First thread");await input(page).press("Enter");await expect(final(page)).toHaveText("Ready.");await expect(send(page)).toHaveAttribute("data-tb-mode","send");
    await input(page).fill("Refuse this");await input(page).press("Enter");await expect(input(page)).toHaveValue("");await expect.poll(async()=>(await w.requests("turn/start")).length).toBe(2);
    await hook(page,"sidebar.newThread").click();await input(page).fill("Another draft");await w.release("refusal");
    const row=page.locator('[data-tb="sidebar.row"]').filter({hasText:"First thread"});await row.click();
    await expect(input(page)).toHaveValue("Refuse this");await expect(hook(page,"composer.note")).toContainText("This model is not available right now");
    await hook(page,"sidebar.newThread").click();await expect(input(page)).toHaveValue("Another draft");
  });
});

test("COMPOSER-HARNESS-01, WIRE-CODEX-03, LEDGER-COMP-129: thinking and Plan picked for a Codex thread are the thread's own, shown after a reload and by another window at once",async({page,context})=>{
  await app(page,{},async w=>{
    await draftInCodex(page,w,"Plan the parser");await hook(page,"composer.mode").click();await choice(page,"Plan").click();
    await hook(page,"composer.thinking").click();await page.locator('[data-tb="composer.thinking.option"][data-tb-level="high"]').click();await input(page).press("Enter");await expect(final(page)).toHaveText("Checked.");
    const [{params}]=await w.requests("turn/start");expect([params.collaborationMode.mode,params.collaborationMode.settings.model,params.model]).toEqual(["plan","gpt-6-astra","gpt-6-astra"]);
    const other=await context.newPage();await other.goto(page.url());await expect(hook(other,"composer.thinking")).toHaveAttribute("data-tb-level",await hook(page,"composer.thinking").getAttribute("data-tb-level"));
    await hook(page,"composer.thinking").click();await page.locator('[data-tb="composer.thinking.option"][data-tb-level="low"]').click();
    await expect(hook(other,"composer.thinking")).toHaveAttribute("data-tb-level","low");await page.reload();await expect(hook(page,"composer.thinking")).toHaveAttribute("data-tb-level","low");await expect(hook(page,"composer.mode")).toContainText("Plan");
  });
});

test("CONV-TEXT-01, CONV-LIVE-03, WIRE-CODEX-01: a plan Codex proposes streams in as the turn's answer, to copy, and a connected tool says under its step how far it is",async({page})=>{
  await app(page,{steps:[{mcp:"docs",tool:"search",input:{query:"offsets"},progress:["Reading page 1 of 4","Reading page 2 of 4"],output:"Offsets count from zero.",hold:"pages"},{propose:"## Fix the offsets\n\n1. Count from zero in `parser.js`.\n2. Add a test."}]},async w=>{
    await draftInCodex(page,w,"Plan the fix");await hook(page,"composer.mode").click();await choice(page,"Plan").click();await input(page).press("Enter");
    const step=item(page,"mcpToolCall"),plan=item(page,"plan");await expect(hook(step,"step.tail")).toHaveText("Reading page 2 of 4");await w.release("pages");
    const shown=async()=>{await expect(plan.locator("h2")).toHaveText("Fix the offsets");await expect(plan.locator("li")).toHaveCount(2);await expect(hook(page,"reply.actions")).toHaveCount(1);await expect(hook(page,"turn.end")).toHaveCount(0)};
    await shown();await page.reload();await shown();
  });
});

test("REQUEST-OPEN-01, REQUEST-KEPT-01: a question Codex asks while it works on is answered into its turn, and the thread keeps both, also after a reload",async({page})=>{
  await app(page,{steps:[{say:"I start with the parser.",phase:"commentary"},{say:"",phase:"commentary",questions:[{title:"Which folder should the test go to?",options:["src","tests"]}]},{wait:"go"},{say:"Done."}]},async w=>{
    await draftInCodex(page,w,"Add a test");await input(page).press("Enter");await expect(hook(page,"request.open")).toBeVisible();await expect(hook(page,"turn.working")).toHaveAttribute("data-tb-state","working");
    await hook(page,"question.option").last().click();await hook(page,"question.submit").click();const kept=page.locator('[data-tb="turn.request"][data-tb-state="kept"]'),shown=async()=>{await expect(kept).toContainText("Which folder should the test go to?");await expect(hook(kept,"asked.answer")).toHaveText("You said: tests");await expect(hook(kept,"asked.others")).toHaveText("Other choices: src")};
    await shown();await expect.poll(async()=>(await w.requests("turn/steer")).map(entry=>entry.params.input.map(part=>part.text))).toEqual([["Which folder should the test go to?\ntests"]]);
    await w.release("go");await expect(final(page)).toHaveText("Done.");await shown();await page.reload();await shown();
  });
});

test("REQUEST-APPROVAL-01, LEDGER-REQ-22, LEDGER-PERF-26: a step Codex's reviewer refused shows in the turn with the reason, and its card only asks whether Codex should do it anyway",async({page})=>{
  await app(page,{steps:[{refuse:"npm publish",why:"It publishes to a public registry."},{say:"I left it out."}]},async w=>{
    await draftInCodex(page,w,"Release it");await input(page).press("Enter");await expect(final(page)).toHaveText("I left it out.");
    const card=hook(page,"request.approval");await expect(card).toContainText("Let Codex do it anyway?");await expect(hook(page,"request.command")).toHaveText("npm publish");
    await expect(hook(page,"turn.notice")).toContainText("Codex's reviewer refused: npm publish. It publishes to a public registry.");await expect(card).not.toContainText("registry");await expect(hook(card,"request.option")).toHaveText(["Leave it refused","Allow anyway"]);await card.getByRole("button",{name:"Allow anyway"}).click();await expect(card).toHaveCount(0);
    await expect.poll(async()=>(await w.requests("thread/approveGuardianDeniedAction")).length).toBe(1);
  });
});

test("COMPOSER-HARNESS-01, LEDGER-COMP-76: a model picked while Codex works says that the running turn takes it, and one Codex cannot change says that the next message does",async({page})=>{
  const pick=async id=>{await hook(page,"composer.model").click();await page.locator(`[role="menuitemradio"][data-tb-model="${id}"]`).click()};
  await app(page,{steps:[{say:"Working on it.",phase:"commentary"},{wait:"go"},{say:"Done."}]},async w=>{
    await draftInCodex(page,w,"Fix the parser");await input(page).press("Enter");await expect(item(page,"textSegment","commentary")).toHaveText("Working on it.");
    await pick("gpt-5.6-sol");await expect(hook(page,"composer.note")).toHaveText("Codex goes on with it from its next step.");await expect(hook(page,"turn.notice")).toContainText("From here on Codex works with GPT-5.6-SOL.");
    await expect(hook(page,"turn.meta")).toContainText("GPT-5.6-SOL");await w.release("go");await expect(final(page)).toHaveText("Done.");
  });
  await app(page,{keepsModel:true,steps:[{say:"Working on it.",phase:"commentary"},{wait:"go"},{say:"Done."}]},async w=>{
    await draftInCodex(page,w,"Fix the parser");await input(page).press("Enter");await expect(item(page,"textSegment","commentary")).toHaveText("Working on it.");
    await pick("gpt-5.6-sol");await expect(hook(page,"composer.note")).toHaveText("This turn goes on as it is. Your next message uses it.");await w.release("go");await expect(final(page)).toHaveText("Done.");
    await input(page).fill("And the docs");await input(page).press("Enter");await expect.poll(async()=>(await w.requests("turn/start")).map(entry=>entry.params.model)).toEqual(["gpt-6-astra","gpt-5.6-sol"]);await expect(final(page)).toHaveCount(2);
  });
});

test("COMPOSER-SLASH-01, LEDGER-COMP-179: /feedback sends Codex's maker the thread with the person's words once, says so, and a refusal keeps the words and says why; no other harness offers it",async({page})=>{
  await app(page,{},async w=>{
    await draftInCodex(page,w,"Fix the parser");await input(page).press("Enter");await expect(final(page)).toHaveText("Checked.");
    await input(page).fill("/fee");await expect(hook(page,"composer.menu.item")).toContainText(["Send OpenAI this thread and its logs, with your words"]);await input(page).fill("/feedback It stopped early");await input(page).press("Enter");
    await expect(hook(page,"composer.note")).toHaveText("OpenAI has your feedback.");await expect(input(page)).toHaveValue("");expect((await w.requests("feedback/upload")).map(entry=>entry.params.reason)).toEqual(["It stopped early"]);
  });
  await app(page,{feedbackFails:"Uploads are turned off."},async w=>{
    await draftInCodex(page,w,"Fix the parser");await input(page).press("Enter");await expect(final(page)).toHaveText("Checked.");await input(page).fill("/feedback Again");await input(page).press("Enter");
    await expect(hook(page,"composer.note")).toContainText("Uploads are turned off.");await expect(input(page)).toHaveValue("/feedback Again");
    await page.goto(w.url()+"/next/");await input(page).fill("/fee");await expect(hook(page,"composer.menu.item")).toHaveCount(0);
  });
});

test("CONV-ERROR-01 e, CONV-LIMIT-01, CONV-NOTICE-01, LEDGER-CONV-62, LEDGER-CONV-63, LEDGER-CONV-92, LEDGER-CONV-105: how each Codex turn ended without an answer stays said under it, live, behind the next turn and after a reload",async({page})=>{
  const hooked={run:{id:"hook-1",eventName:"userPromptSubmit",source:"project",status:"stopped",entries:[{kind:"stop",text:"Commit messages must name a ticket."}]}},out=status=>({fail:`exceeded retry limit, last status: ${status}`,info:{responseTooManyFailedAttempts:{httpStatusCode:status}}});
  await app(page,{mcpFailure:"linear",scripts:{Hooked:[{say:"On it.",phase:"commentary"},{tell:"hook/completed",params:hooked},{stopped:true}],Limit:[out(429)],Server:[out(500)],Quiet:[{think:["Nothing to do"]}]}},async w=>{
    await draftInCodex(page,w,"Hooked");await send(page).click();const lines=()=>page.locator('[data-tb="turn.end"],[data-tb="turn.limit"],[data-tb="turn.error"]');
    const said=[["turn.end","stopped","The project's UserPromptSubmit hook stopped this turn: Commit messages must name a ticket."],["turn.limit","reset-unknown","Exceeded retry limit, last status: 429. See Usage for your Codex limits."],["turn.error",null,"Exceeded retry limit, last status: 500"],["turn.end","noReply","The turn finished without a reply."]];
    // The list draws the rows about the view: the newest line is read as it comes, and the older ones again from the top.
    const check=async(row,[line,state,words])=>{await expect(row).toContainText(words);await expect(row).toHaveAttribute("data-tb",line);if(state)await expect(row).toHaveAttribute("data-tb-state",state)},linear=()=>expect(hook(page,"turn.notice")).toContainText('The MCP server "linear" did not start');
    const fromTheTop=async()=>{await page.locator("[data-tb-follow]").hover();await page.mouse.wheel(0,-5000);await linear();for(const [index,line] of said.slice(0,2).entries())await check(lines().nth(index),line)};
    await check(lines().last(),said[0]);await linear();await expect(item(page,"textSegment","commentary")).toHaveText("On it.");await tidy(page);
    for(const [index,text] of ["Limit","Server","Quiet"].entries()){await input(page).fill(text);await expect(send(page)).toHaveAttribute("data-tb-state","ready");await send(page).click();await check(lines().last(),said[index+1])}
    await check(lines().nth(-2),said[2]);await fromTheTop();
    await page.reload();await check(lines().last(),said[3]);await check(lines().nth(-2),said[2]);await fromTheTop();
  });
});

test("LEDGER-REC-5: a Codex that dies during a turn says so in the turn, keeps what it wrote, and the next message goes on in a new Codex",async({page})=>{
  await app(page,{scripts:{"Try again":[{say:"Back at work."}]},steps:[{say:"Half of it.",phase:"commentary"},{wait:"death"},{die:true}]},async w=>{
    await draftInCodex(page,w,"Fix the parser");await input(page).press("Enter");await expect(item(page,"textSegment","commentary")).toHaveText("Half of it.");await w.release("death");
    await expect(hook(page,"turn.error")).toContainText("Codex");await opened(page);await expect(item(page,"textSegment","commentary")).toHaveText("Half of it.");
    await input(page).fill("Try again");await input(page).press("Enter");await expect(final(page)).toHaveText("Back at work.");expect(await w.processes()).toBeGreaterThan(1);
  });
});
