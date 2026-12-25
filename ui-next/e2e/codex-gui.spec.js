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
    // Its edit names the file and counts its lines, as every harness's does (CONV-STEP-01 f).
    const edit=item(page,"fileChange");await expect(hook(edit,"step.label")).toHaveText("Edited parser.js");await expect(hook(edit,"step.lines")).toHaveText("+1\u22121");
    await expect(hook(page,"turn.plan")).toContainText("2 of 2 done");await page.reload();await expect(final(page)).toHaveText("The offset starts at zero now.");await opened(page);expect(await kinds()).toEqual(order);
    await expect(page.locator('[data-tb="sidebar.row"]')).toContainText("Fix the offset in parser.js");
    expect(w.sent("trebell/turn/submit")).toHaveLength(1);for(const method of ["thread/start","turn/start","thread/resume"])expect(w.sent(method),method).toEqual([]);expect((await w.requests("turn/start")).length).toBe(1);
  });
});

test("CONV-STEP-01 h: a Codex command goes by what it runs, not by the shell Codex calls for it, and opens to the whole line",async({page})=>{
  const line='"C:\\Program Files\\PowerShell\\7\\pwsh.exe" -NoProfile -Command "cd parser; npm test"';
  await app(page,{steps:[{run:line,ask:false,output:"3 passing\n"},{say:"They pass."}]},async w=>{
    await draftInCodex(page,w,"Run the tests");await hook(page,"composer.access").click();await page.locator('[data-tb="composer.access.option"][data-tb-access="edits"]').click();await input(page).press("Enter");await expect(final(page)).toHaveText("They pass.");await opened(page);
    const step=item(page,"commandExecution");await expect(hook(step,"step.label")).toHaveText("npm test");await hook(step,"step.toggle").click();await expect(hook(step,"step.command")).toHaveText(line,{useInnerText:true});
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

test("COMPOSER-FOLLOW-01 h, COMPOSER-SEND-01 f: a new Codex thread goes on with the models its draft had, and before a window has read them a message is queued for the thread's own model, or waits and then goes by itself",async({page})=>{
  await app(page,{scripts:{"Then the docs":[{say:"The docs match."}]},steps:[{say:"Working on it.",phase:"commentary"},{wait:"first"},{say:"The parser is fixed."}]},async w=>{
    const reads=[],listed="**/api/models?harness=codex*";page.on("request",request=>{if(request.url().includes("/api/models?harness=codex"))reads.push(request.url())});
    await draftInCodex(page,w,"Fix the parser");await input(page).press("Enter");await expect(item(page,"textSegment","commentary")).toHaveText("Working on it.");await expect(hook(page,"composer.model")).toHaveText("Codex, GPT-6-ASTRA");
    await input(page).fill("Read");await expect(send(page)).toHaveAttribute("data-tb-state","ready");await input(page).fill("");expect(reads).toHaveLength(1);
    // The window opens on the running thread, and the list does not come.
    let go;const hold=async()=>{const held=new Promise(resolve=>{go=resolve});await page.unroute(listed);await page.route(listed,async route=>{await held;await route.continue()})};
    await hold();await page.reload();await expect(item(page,"textSegment","commentary")).toHaveText("Working on it.");
    await input(page).fill("Then the docs");await expect(send(page)).toHaveAttribute("data-tb-mode","queue");await input(page).press("Enter");await expect(hook(page,"queue.item")).toContainText("Then the docs");
    expect(w.sent("trebell/turn/submit").at(-1).model).toBe("gpt-6-astra");go();await w.release("first");
    await expect(final(page)).toHaveText(["The parser is fixed.","The docs match."]);expect((await w.requests("turn/start")).map(({params})=>params.model)).toEqual(["gpt-6-astra","gpt-6-astra"]);
    // No turn runs: the message waits for the list, and one press is enough.
    await hold();await page.reload();await expect(final(page)).toHaveCount(2);await input(page).fill("Then the docs");await input(page).press("Enter");await expect(send(page)).toHaveAttribute("data-tb-state","waiting");await expect(send(page)).toHaveText("Waiting");
    expect(await w.requests("turn/start")).toHaveLength(2);go();await expect(final(page)).toHaveCount(3);await expect(input(page)).toHaveValue("");expect((await w.requests("turn/start")).map(({params})=>params.model)).toEqual(Array(3).fill("gpt-6-astra"));
    await page.unrouteAll({behavior:"ignoreErrors"});
  });
});

test("COMPOSER-CONTINUE-01, WIRE-CONTINUE-01 c: Continue in the empty composer carries a stopped Codex turn on with no message, once, also after a reload, and gives way to what is typed",async({page})=>{
  await app(page,{scripts:{"Fix the parser":[{say:"Half of it.",phase:"commentary"},{wait:"never"}]},steps:[{say:"The other half."}]},async w=>{
    const go=hook(page,"turn.continue");await draftInCodex(page,w,"Fix the parser");await input(page).press("Enter");await expect(item(page,"textSegment","commentary")).toHaveText("Half of it.");await expect(go).toHaveCount(0);
    await hook(page,"turn.stop").click();await expect(go).toHaveText("Continue");await expect(go).toHaveAttribute("title","Go on from where the last turn stopped, without a message");
    await input(page).fill("Wait");await expect(send(page)).toHaveAttribute("data-tb-mode","send");await expect(go).toHaveCount(0);await input(page).fill("");await expect(go).toHaveCount(1);
    await input(page).press("Enter");await expect(go).toHaveAttribute("data-tb-state","offered");await page.reload();await go.dblclick();await expect(final(page)).toHaveText("The other half.");await expect(go).toHaveCount(0);await expect(input(page)).toBeFocused();
    await expect(item(page,"userMessage")).toHaveCount(1);await tidy(page);expect((await w.requests("turn/start")).map(({params})=>params.input.length)).toEqual([1,0]);expect(w.sent("trebell/turn/continue")).toHaveLength(1);
  });
});

test("COMPOSER-FOLLOW-01 c: a message sent into a Codex turn that ends at that very moment starts the next turn by itself, once",async({page})=>{
  await app(page,{endsAtSteer:true,steps:[{say:"Working on it.",phase:"commentary"},{wait:"steer"},{say:"Done."}],scripts:{"And the docs":[{say:"The docs match."}]}},async w=>{
    await draftInCodex(page,w,"Fix the parser");await input(page).press("Enter");await expect(item(page,"textSegment","commentary")).toHaveText("Working on it.");
    await input(page).fill("And the docs");await expect(send(page)).toHaveAttribute("data-tb-mode","steer");await input(page).press("Enter");await expect(input(page)).toHaveValue("");
    await expect(final(page)).toHaveText(["Done.","The docs match."]);await expect(item(page,"userMessage")).toHaveText(["Fix the parser","And the docs"]);await tidy(page);
    expect([(await w.requests("turn/steer")).length,(await w.requests("turn/start")).length]).toEqual([1,2]);await expect(input(page)).toHaveValue("");await expect(hook(page,"composer.note")).toHaveCount(0);
  },{settings:{followUpMode:"steer"}});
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

test("CONV-RETRY-01 e, WIRE-LIMIT-01 a: a Codex model with no room is waited for in the open, with a clock and Stop, and the turn goes on by itself",async({page})=>{
  const busy={fail:"No room on this model right now.",info:"serverOverloaded"};
  await app(page,{scripts:{"Fix the parser":[{say:"Half of it.",phase:"commentary"},busy]},goesOn:[[{say:"The other half."}]]},async w=>{
    const live=hook(page,"turn.live"),lines=hook(page,"turn.working");await draftInCodex(page,w,"Fix the parser");await input(page).press("Enter");
    await expect(hook(page,"turn.retry")).toHaveText("Retrying. No room on this model right now. Codex goes on by itself, try 1 of 2.");
    await expect(live).toHaveAttribute("data-tb-state","retry");await expect(live).toContainText("Waiting to send the request again");await expect(live.locator("[data-tb-clock]")).toBeVisible();await expect(hook(page,"turn.stop")).toBeVisible();
    const check=async()=>{await expect(final(page)).toHaveText("The other half.");await expect(lines).toHaveCount(2);await expect(page.locator('[data-tb="turn.end"],[data-tb="turn.error"],[data-tb="turn.continue"]')).toHaveCount(0);await expect(item(page,"userMessage")).toHaveCount(1);await tidy(page)};
    await check();await page.reload();await check();await lines.first().click();await expect(hook(page,"turn.retry")).toContainText("Recovered after a retry");await expect(item(page,"textSegment","commentary")).toHaveText("Half of it.");
    // Stop ends the wait too.
    await input(page).fill("Fix the parser");await input(page).press("Enter");await expect(live).toHaveAttribute("data-tb-state","retry");await hook(page,"turn.stop").click();
    await expect(hook(page,"turn.continue")).toHaveText("Continue");await expect(live).toHaveCount(0);expect(await w.requests("turn/start")).toHaveLength(3);
  },{options:{busyWaitsMs:[2500,2500]}});
});

test("CONV-MSG-01 g: a message sent into a Codex turn stands there waiting until Codex reads it, and comes back to the composer when the turn is stopped first",async({page})=>{
  await app(page,{slowSteer:true,steps:[{run:"npm test",ask:false,output:"ok\n",hold:"tests"},{wait:"never"}]},async w=>{
    const steer=async text=>{await input(page).fill(text);await expect(send(page)).toHaveAttribute("data-tb-mode","steer");await input(page).press("Enter")},sent=page.locator('[data-tb="turn.item"][data-tb-item-id^="steer-"]');
    await draftInCodex(page,w,"Test it");await hook(page,"composer.access").click();await page.locator('[data-tb="composer.access.option"][data-tb-access="edits"]').click();await input(page).press("Enter");await expect(item(page,"commandExecution")).toBeVisible();
    await steer("And the docs");await expect(sent).toHaveAttribute("data-tb-state","waiting");await expect(sent).toContainText("Waits until Codex reads it");await expect(sent).toContainText("And the docs");await tidy(page);
    await page.reload();await expect(sent).toHaveAttribute("data-tb-state","waiting");await w.release("tests");await expect(sent).toHaveAttribute("data-tb-state","steered");await expect(sent).toContainText("Sent during the turn");
    await steer("Not the tests");await expect(sent.last()).toHaveAttribute("data-tb-state","waiting");await hook(page,"turn.stop").click();
    await expect(sent.last()).toHaveAttribute("data-tb-state","notSent");await expect(sent.last()).toContainText("Not sent: Codex had not read this message when the turn was stopped.");await expect(input(page)).toHaveValue("Not the tests");await tidy(page);
  },{settings:{followUpMode:"steer"}});
});

test("CONV-LIVE-02 j, WIRE-PHASE-01: a first Codex turn names the MCP servers it still waits for, one fewer as each is ready, until its first step",async({page})=>{
  await app(page,{servers:{linear:"linear",github:"github"},steps:[{wait:"model"},{say:"Both are there."}]},async w=>{
    const live=hook(page,"turn.live");await draftInCodex(page,w,"What is open in Linear?");await input(page).press("Enter");
    await expect(live).toHaveAttribute("data-tb-state","servers");await expect(live).toContainText("Starting the MCP servers linear, github");await w.release("linear");await expect(live).toContainText("Starting the MCP server github");
    // Also in a window that opens the thread meanwhile. The answer comes whether or not the last one is ready.
    await page.reload();await expect(live).toContainText("Starting the MCP server github");await w.release("model");await expect(final(page)).toHaveText("Both are there.");await expect(live).toHaveCount(0);
  });
});

test("WIRE-CODEX-04 d, COMPOSER-HARNESS-01: the security access an account has shows beside the Codex model that offers it, and the turn names the one picked",async({page})=>{
  await app(page,{modelFacts:{"gpt-6-astra":{availableAccessPrograms:{cyber:["standard","daybreakBlue"]}}}},async w=>{
    await draftInCodex(page,w,"Check parser.js");const access=page.locator('[data-tb="composer.modelOption"][data-tb-option="cyberAccessProgram"]');await expect(access).toHaveText("Security access Default");
    await access.click();await choice(page,"Daybreak Blue").click();await expect(access).toHaveText("Security access Daybreak Blue");await input(page).press("Enter");await expect(final(page)).toHaveText("Checked.");
    expect((await w.requests("turn/start")).map(({params})=>params.cyberAccessProgram)).toEqual(["daybreakBlue"]);
    // The other model offers none.
    await hook(page,"composer.model").click();await page.locator('[data-tb="composer.model.option"][data-tb-model="gpt-5.6-sol"]').click();await expect(access).toHaveCount(0);
  });
});

test("CONV-LIMIT-01 c, WIRE-LIMIT-01 d: a Codex turn that a used-up allowance ended says which one, when it resets and what would help, live and after a reload",async({page})=>{
  const resetsAt=Math.floor(Date.now()/1000)+5*86_400,window=(usedPercent,windowDurationMins)=>({usedPercent,windowDurationMins,resetsAt});
  await app(page,{steps:[{fail:"You've hit your usage limit.",info:"usageLimitExceeded"}],rateLimits:{rateLimits:{limitId:"codex",primary:window(40,300),secondary:window(100,10_080),credits:{hasCredits:false,unlimited:false,balance:"0"}}}},async w=>{
    await draftInCodex(page,w,"Fix the parser");await input(page).press("Enter");const line=hook(page,"turn.limit");
    const check=async()=>{await expect(line).toHaveAttribute("data-tb-state","reset-known");await expect(line).toContainText("You've hit your usage limit. See Usage for your Codex limits.");await expect(hook(line,"limit.known")).toHaveText(/^The weekly limit is used up\. It resets on \S.* at \S.*\. With credits on your account Codex can go on sooner\.$/)};
    await check();await page.reload();await check();
  });
});

test("LEDGER-REC-5: a Codex that dies during a turn says so in the turn, keeps what it wrote, and the next message goes on in a new Codex",async({page})=>{
  await app(page,{scripts:{"Try again":[{say:"Back at work."}]},steps:[{say:"Half of it.",phase:"commentary"},{wait:"death"},{die:true}]},async w=>{
    await draftInCodex(page,w,"Fix the parser");await input(page).press("Enter");await expect(item(page,"textSegment","commentary")).toHaveText("Half of it.");await w.release("death");
    await expect(hook(page,"turn.error")).toContainText("Codex");await opened(page);await expect(item(page,"textSegment","commentary")).toHaveText("Half of it.");
    await input(page).fill("Try again");await input(page).press("Enter");await expect(final(page)).toHaveText("Back at work.");expect(await w.processes()).toBeGreaterThan(1);
  });
});
