import { test, expect } from "@playwright/test";
import { approvalCard } from "../../src/approval-card.mjs";
import { openWindow } from "../../tests/fixtures/next-window.mjs";
import { runCall, writeFileCall } from "../../ui/e2e/relay-history-harness.js";
import { agentStandIn, feedRecord, standInFeed, storedThread } from "./agent-stand-in.js";
import { hook, pageScrolls } from "./helpers.js";
import { bridgeToRelay, routeNativeModels, startScriptedRelay } from "./relay-bridge.js";

const approval="item/tool/requestApproval",question="item/tool/requestUserInput",form="mcpServer/elicitation/request";
const card=(page,id)=>page.locator(`[data-tb="turn.request"][data-tb-request-id="${id}"]`);
const row=(page,thread)=>page.locator(`[data-tb="sidebar.row"][data-tb-thread-id="${thread}"]`);
const selected=page=>page.evaluate(()=>String(getSelection()));
const option=(page,id,value)=>card(page,id).locator(`[data-tb="request.option"][data-tb-decision="${value}"]`);
const ask=(id,method,extra={},threadId="east")=>({id,method,params:{threadId,...extra}});
const runner={id:"runner",header:"Test runner",question:"Which runner?",options:[{label:"node --test",description:"Built in"},{label:"vitest",value:"runner-2"}],allowCustomAnswer:false};
const formRequest=ask("form-1",form,{serverName:"tracker",message:"Which board?",requestedSchema:{type:"object"}});
const formError={code:-32601,message:"The new UI of Trebell Code cannot show forms yet, so this form was not filled in."};
const warning="tracker asked for a form, which this version of the new UI cannot show. It was refused, and the turn was told why.";

// A script at the browser end of the wire. A reconnect gets just the requests still owned by this window, before the first read.
async function openScript(page,{resume,westTurn}={}){
  const feed=standInFeed([feedRecord("east"),feedRecord("west",{harness:"claude",title:"Port parser"})]);
  const replies=[],again=[];
  const socket=await agentStandIn(page,{
    relayThreads:westTurn?()=>["claude"]:undefined,
    outgoing:(message,ws)=>{
      if(message.method==="initialized")for(const request of again)ws.send(JSON.stringify(request));
      if(!message.method)replies.push({connection:socket.sockets.indexOf(ws),...message});
    },
    answer:(method,params)=>{
      if(method==="trebell/threads/list")return feed.list(params);
      if(method==="thread/resume")return resume?.()??{thread:storedThread(params.threadId),turnsBackwardsCursor:null,itemsBackwardsCursor:null};
      if(westTurn&&params.threadId==="west"){
        if(method==="trebell/thread/view")return {thread:storedThread("west",{runtime:"claude"}),liveTurn:westTurn};
        if(method==="thread/turns/list")return {data:[westTurn],nextCursor:null};
      }
      if(method==="thread/turns/list")return {data:[],nextCursor:null};
      if(method==="trebell/thread/seen")return {};
    },
  });
  await routeNativeModels(page);
  await page.goto("/next/thread/east");
  await expect(hook(page,"layout.shell")).toHaveAttribute("data-tb-connection","ready");
  await expect.poll(()=>socket.sent("thread/resume").length).toBe(1);
  const send=frame=>socket.sockets.at(-1).send(JSON.stringify(frame));
  const resolve=id=>send({method:"serverRequest/resolved",params:{threadId:"east",requestId:id}});
  return {socket,send,replies,feed,again,resolve};
}

test("REQUEST-METHODS-01: the page names its four answers, refuses a form explicitly and never takes a malformed or unknown request",async({page})=>{
  const {socket,send,replies}=await openScript(page);
  send(formRequest);
  send(ask("not-mine","item/tool/call"));
  send(ask("unknown","unknown/request"));
  await expect.poll(()=>replies.length).toBe(3);
  expect(replies[0]).toEqual({id:"form-1",connection:0,error:formError});
  expect(socket.sent("trebell/hello")[0].params.answers).toEqual([approval,question,form,"item/tool/call"]);
  const error={code:-32601,message:"This Trebell Code window does not answer this request, so nothing was done."};
  expect(replies.slice(1)).toEqual([{id:"not-mine",connection:0,error},{id:"unknown",connection:0,error}]);
  await expect(card(page,"form-1")).toHaveAttribute("data-tb-state","refused");
  await expect(hook(page,"turn.notice")).toHaveAttribute("data-tb-kind","form");
  await expect(hook(page,"turn.notice")).toHaveAttribute("data-tb-tone","warning");
  await expect(hook(page,"turn.notice")).toHaveText(warning);
  await page.reload();
  await expect(hook(page,"thread")).toBeVisible();
  await expect(hook(page,"turn.request")).toHaveCount(0);
});

test("REQUEST-FORM-01: a session-only form gets the refusal but only a known owner gets the warning",async({page})=>{
  const {send,replies,feed}=await openScript(page);
  const params={sessionId:"s",serverName:"Grok Build",mode:"form",message:"Which board?",requestedSchema:{type:"object"}};
  send({id:"session-only",method:form,params});
  send({method:"trebell/threads/changed",params:feed.change("west",{harness:"grok"})});
  send(ask("owned",form,params,"west"));
  await expect.poll(()=>replies.length).toBe(2);
  expect(replies).toEqual([{connection:0,id:"session-only",error:formError},{connection:0,id:"owned",error:formError}]);
  await expect(hook(page,"turn.notice")).toHaveCount(0);
  await row(page,"west").click();
  await expect(hook(page,"turn.notice")).toHaveText(warning.replace("tracker","Grok Build"));
  await expect(card(page,"owned")).toHaveAttribute("data-tb-state","refused");
  await expect(card(page,"session-only")).toHaveCount(0);
});

test("REQUEST-PLACE-01: a background question never takes the composer, and the other harness's lane can answer it without starting that harness",async({page})=>{
  const {socket,send,feed,replies}=await openScript(page);
  const input=hook(page,"composer.input");
  await input.fill("Keep typing");
  send(ask("west-1",question,{questions:[runner]},"west"));
  send({method:"trebell/threads/changed",params:feed.change("west",{pending:"question"})});
  await expect(row(page,"west")).toHaveAttribute("data-tb-state","question");
  await expect(hook(page,"turn.request")).toHaveCount(0);
  await expect(input).toBeFocused();
  await row(page,"west").click();
  await expect(hook(page,"harness.otherThread")).toContainText("Claude Code");
  await expect(hook(page,"request.waitingIn")).toHaveText("Waiting in Port parser");
  await expect(hook(page,"request.question")).toContainText("Claude Code asks");
  await expect(hook(page,"question.own")).toHaveCount(0);
  await expect(hook(page,"question.attach")).toHaveCount(0);
  await expect(hook(page,"question.option").first()).toContainText("Built in");
  await hook(page,"question.option").last().click();
  await expect(hook(page,"question.option").last()).toHaveAttribute("aria-pressed","true");
  await hook(page,"question.submit").press("Enter");
  await expect.poll(()=>replies).toEqual([{connection:0,id:"west-1",result:{answers:{runner:{answers:["runner-2"]}}}}]);
  await expect(card(page,"west-1")).toHaveText("Answered");
  expect(socket.sent("thread/resume").some(read=>read.params.threadId==="west")).toBe(false);
  await row(page,"east").click();
  await expect(input).toHaveValue("Keep typing");
  await expect(hook(page,"turn.request")).toHaveCount(0);
});

test("REQUEST-PLACE-01, PRIN-NATIVE-01, LEDGER-REQ-23: approvals of two harnesses' threads wait side by side, each in its own thread as the person goes between them, and each answer goes back for its own request",async({page})=>{
  const {send,feed,replies}=await openScript(page),commands={east:"npm test",west:"npm run lint"};
  for(const [thread,command] of Object.entries(commands)){
    send(ask(thread+"-1",approval,{reason:"Run it",command},thread));send({method:"trebell/threads/changed",params:feed.change(thread,{pending:"approval"})});
  }
  // Going to the other harness's thread and back drops neither card, and answers neither.
  for(const thread of ["west","east","west"]){
    await row(page,thread).click();await expect(hook(page,"turn.request")).toHaveCount(1);
    await expect(card(page,thread+"-1")).toHaveAttribute("data-tb-state","waiting");await expect(hook(page,"request.command")).toHaveText(commands[thread]);expect(replies).toEqual([]);
  }
  await option(page,"west-1","decline").click();await expect(card(page,"west-1")).toHaveText("Denied");
  await row(page,"east").click();await expect(card(page,"east-1")).toHaveAttribute("data-tb-state","waiting");await option(page,"east-1","accept").click();await expect(card(page,"east-1")).toHaveText("Allowed once");
  expect(replies).toEqual([{connection:0,id:"west-1",result:{decision:"decline"}},{connection:0,id:"east-1",result:{decision:"accept"}}]);
});

test("REQUEST-APPROVAL-01: show an unabridged command while the thread loads, respect the exact choices and keep the second card safe",async({page})=>{
  let release;
  const reading=new Promise(resolve=>{release=resolve});
  const {send,replies,resolve}=await openScript(page,{resume:()=>reading});
  const input=hook(page,"composer.input");
  await input.focus();
  const command="npm test\nprintf '"+"abc".repeat(400)+"'";
  send(ask("command",approval,{reason:"Run the parser tests",command,trebellSessionScope:"command"}));
  send(ask("pair",approval,{trebellTitle:"Open the folder",trebellFileChanges:[{path:"src/one.mjs"}],approvalOptions:[{label:"Allow",decision:"accept"},{label:"Reject",decision:"decline"}]}));
  await expect(hook(page,"request.approval")).toHaveCount(2);
  await expect(input).toBeFocused();
  expect(await hook(page,"request.command").textContent()).toBe(command);
  await expect(hook(page,"request.files")).toHaveText("src/one.mjs");
  await expect(hook(card(page,"command"),"request.option")).toHaveText(["Deny","Allow commands this session","Allow once"]);
  await expect(hook(card(page,"pair"),"request.option")).toHaveText(["Allow","Reject"]);
  await option(page,"command","decline").press("Escape");
  expect(replies).toEqual([]);
  await option(page,"command","accept").dblclick();
  await expect(card(page,"command")).toHaveText("Allowed once");
  await expect(card(page,"pair")).toHaveAttribute("data-tb-state","waiting");
  expect(await selected(page),"the second click selects nothing").toBe("");
  await option(page,"pair","decline").press("Enter");
  resolve("command");
  await expect.poll(()=>replies).toEqual([{connection:0,id:"command",result:{decision:"accept"}},{connection:0,id:"pair",result:{decision:"decline"}}]);
  await expect(card(page,"pair")).toHaveText("Answered: Reject");
  expect(await pageScrolls(page)).toBe(false);
  release({thread:storedThread("east"),turnsBackwardsCursor:null,itemsBackwardsCursor:null});
  await expect(card(page,"command")).toHaveText("Allowed once");
});

// What the server sends for a card (src/approval-card.mjs), drawn.
const asCard=(id,params,given)=>ask(id,approval,approvalCard(params,given));

test("REQUEST-APPROVAL-01: a card names what a screen does not draw, shows a very long command by its start and its end with how much lies between, and says so while a part of it goes on below",async({page})=>{
  const {send,replies}=await openScript(page),long=`echo ${"start ".repeat(700)}${"middle ".repeat(500)}${"end ".repeat(400)}; git push`;
  send(asCard("turned",{reason:"Tidy up",command:"rm \u202Egpj.exe"}));
  await expect(hook(card(page,"turned"),"request.hidden")).toHaveText("right-to-left override");await expect(hook(card(page,"turned"),"request.command")).toHaveText("rm right-to-left overridegpj.exe");
  await expect(hook(card(page,"turned"),"request.below")).toHaveCount(0);await option(page,"turned","decline").click();
  send(asCard("long",{command:long}));
  const view=card(page,"long"),box=hook(view,"request.command");
  await expect(hook(view,"request.between")).toHaveText(`${(long.length-880).toLocaleString("en-US")} more characters in between`);
  expect(await box.textContent()).toMatch(/^echo start .*end ; git push$/s);await expect(box).not.toContainText("middle middle middle middle end");
  // Its start and end are in view together. The whole of it scrolls, says so, and stops saying so at its end.
  const note=box.locator("xpath=..").locator('[data-tb="request.below"]');expect(await box.evaluate(node=>node.scrollHeight-node.clientHeight)).toBeLessThan(40);
  await hook(view,"request.showAll").click();expect(await box.textContent()).toBe(long);await expect(hook(view,"request.between")).toHaveCount(0);await expect(hook(view,"request.showAll")).toHaveCount(0);
  await expect(note).toHaveText("There is more. Scroll to see all of it.");await box.evaluate(node=>{node.scrollTop=node.scrollHeight});await expect(note).toHaveCount(0);
  await expect(view).toHaveAttribute("data-tb-state","waiting");await option(page,"long","accept").click();
  await expect.poll(()=>replies.map(reply=>reply.result.decision)).toEqual(["decline","accept"]);expect(await pageScrolls(page)).toBe(false);
});

test("REQUEST-APPROVAL-01: a card shows each file a change touches with the lines that change, keeps the lines of a file with keys, lists the access asked for, and says when it goes on under its buttons",async({page})=>{
  const {send}=await openScript(page),edit=(path,oldText,newText)=>({type:"diff",path,...(oldText===null?{}:{oldText}),newText}),toolCall=content=>({toolCallId:"e1",title:"Edit",kind:"edit",content});
  send(asCard("files",{reason:"Raise the limit",toolCall:toolCall([edit("src/limits.js","max: 10\n","max: 20\n"),edit("docs/notes.md",null,"# Notes\n"),edit(".env","KEY=1","KEY=2")])}));
  const view=card(page,"files"),file=at=>hook(view,"request.file").nth(at);
  await expect(view).toContainText("File changes need approval");await expect(hook(view,"request.path")).toHaveText(["src/limits.js","docs/notes.md",".env"]);
  expect(await hook(file(0),"request.lines").textContent()).toBe("-max: 10\n+max: 20\n");await expect(hook(file(0),"request.counts")).toHaveText("1 line added 1 line removed");
  await expect(file(1)).toContainText("New file");await expect(file(2)).toContainText("can hold passwords or keys");await expect(hook(file(2),"request.lines")).toHaveCount(0);await expect(view).not.toContainText("KEY=");
  await option(page,"files","accept").click();await expect(view).toHaveText("Allowed once");
  send(asCard("many",{toolCall:toolCall(Array.from({length:12},(_,index)=>edit(`src/part-${index}.js`,"a\n","b\n")))}));
  // The last file is under the buttons until the card is scrolled, and the note beside them says that there is more.
  const many=hook(card(page,"many"),"request.approval"),below=many.locator(':scope > div:last-child [data-tb="request.below"]');
  await expect(below).toBeVisible();await expect(option(page,"many","accept")).toBeInViewport();
  await many.evaluate(node=>{node.scrollTop=node.scrollHeight});await expect(below).toHaveCount(0);await expect(hook(many,"request.path").last()).toBeInViewport();await option(page,"many","decline").click();
  send(asCard("access",{trebellTitle:"Additional access requested",reason:"To build the docs.",trebellAccess:["Use the network","Read and change H:/out"]}));
  await expect(hook(card(page,"access"),"request.access").locator("li")).toHaveText(["Use the network","Read and change H:/out"]);await expect(hook(card(page,"access"),"request.access")).toContainText("More access than this level gives:");
});

test("REQUEST-APPROVAL-01: the relay summary never takes the place of the execution command and its arguments",async({page})=>{
  const {send,replies}=await openScript(page);
  const approvalOptions=[{label:"Allow this time",decision:"accept"},{label:"Don't allow",decision:"decline"},{label:"Cancel this request",decision:"cancel"}];
  const toolCall={toolCallId:"t1",title:"Run tests",kind:"execute",rawInput:{command:"npm test"}};
  send(asCard("grok",{reason:"Run tests",toolCall,approvalOptions}));
  await expect(card(page,"grok")).toContainText("Run tests");
  await expect(hook(page,"request.command")).toHaveText("npm test");
  await expect(hook(page,"request.option")).toHaveText(["Allow this time","Don't allow","Cancel this request"]);
  await option(page,"grok","decline").press("Enter");
  await expect.poll(()=>replies).toEqual([{connection:0,id:"grok",result:{decision:"decline"}}]);
  const rawInput={command:"node",args:["--test","two words.test.js"]};
  send(asCard("args",{reason:"Run tests",toolCall:{...toolCall,toolCallId:"t2",rawInput},approvalOptions}));
  await expect(hook(card(page,"args"),"request.command")).toHaveText('node --test "two words.test.js"');
});

test("REQUEST-REFUSE-01: a card's line takes why the person says no: the refusing button and Enter send it, a step allowed all the same leaves it in the composer, and Deny and stop ends the turn",async({page})=>{
  const {send,replies}=await openScript(page),trebellRefusal=["note","stop"],input=hook(page,"composer.input"),note=id=>hook(card(page,id),"request.note");
  for(const id of ["enter","button","allow","stop"])send(asCard(id,{command:"npm test",trebellRefusal,...(id==="button"?{approvalOptions:[{decision:"accept",label:"Allow"},{decision:"decline",label:"Reject"}]}:{})}));
  // A card nobody can explain a refusal to has no line and no stop.
  send(asCard("plain",{trebellTitle:"docs asks you to open a page",trebellLink:"https://example.com/"}));await expect(note("plain")).toHaveCount(0);await expect(hook(card(page,"plain"),"request.stop")).toHaveCount(0);
  await expect(option(page,"enter","decline")).toHaveText("Deny");await note("enter").press("Enter");await expect(card(page,"enter")).toHaveAttribute("data-tb-state","waiting");
  await note("enter").pressSequentially("Use yarn here.");await note("enter").press("Shift+Enter");await note("enter").pressSequentially("Not npm.");
  await expect(option(page,"enter","decline")).toHaveText("Deny with this note");await expect(option(page,"enter","accept")).toHaveText("Allow once");await note("enter").press("Enter");
  await expect(card(page,"enter")).toHaveText("Denied, and told the agent: Use yarn here.\nNot npm.");
  await note("button").fill("Later");await expect(option(page,"button","decline")).toHaveText("Reject with this note");await option(page,"button","decline").click();
  await note("allow").fill("And lint it too");await option(page,"allow","accept").click();await expect(card(page,"allow")).toHaveText("Allowed once");await expect(input).toHaveValue("And lint it too");
  await note("stop").fill("Wrong branch");await hook(card(page,"stop"),"request.stop").click();await expect(card(page,"stop")).toHaveText("Denied, and the turn stopped");await expect(input).toHaveValue("Wrong branch\n\nAnd lint it too");
  expect(replies.map(({id,result})=>[id,result])).toEqual([["enter",{decision:"decline",note:"Use yarn here.\nNot npm."}],["button",{decision:"decline",note:"Later"}],["allow",{decision:"accept"}],["stop",{decision:"decline",stop:true}]]);
});

test("REQUEST-REFUSE-01, COMPOSER-FOLLOW-01: on a real Native turn a message written while a card waits goes as its refusal, the model reads it, and the step still says it after a reload",async({page})=>{
  test.setTimeout(60_000);
  const {harness,script}=await startScriptedRelay(),told=[];
  try{
    const thread=harness.seedThread("Count the lines",[]);harness.threadStore.update(thread.id,{providerMeta:{...thread.providerMeta,permissionProfile:"supervised"}});
    script.push(()=>({toolCalls:[runCall("call-run","console.log(2)")]}),request=>{told.push(String(request.messages.at(-1).content));return {text:"With wc, then."}});
    await bridgeToRelay(page,harness);await routeNativeModels(page);await page.goto(`/next/thread/${encodeURIComponent(thread.id)}`);
    const input=hook(page,"composer.input"),deny=hook(page,"composer.deny");await input.fill("Count the lines");await expect(hook(page,"composer.send")).toHaveAttribute("data-tb-state","ready");await input.press("Enter");
    await expect(hook(page,"request.approval")).toBeVisible();await expect(deny).toHaveCount(0);
    await input.fill("Use wc instead.");await expect(hook(page,"composer.send")).toHaveAttribute("data-tb-mode","queue");await deny.click();
    await expect(input).toHaveValue("");await expect(hook(page,"turn.request")).toHaveText("Denied, and told the agent: Use wc instead.");await expect(deny).toHaveCount(0);
    await expect(hook(page,"turn.working")).toHaveAttribute("data-tb-outcome","finished");expect(told[0]).toContain("Tool execution was not approved. The user said: Use wc instead.");
    await page.reload();await hook(page,"turn.working").click();await hook(page,"step.toggle").click();
    await expect(hook(page,"step.why")).toHaveText("Not run: it was not approved. You said: Use wc instead.");
  }finally{await harness.close()}
});

test("COMPONENT-PRESS-01: nearby clicks with fresh counts pick a multiple-choice answer only once",async({page})=>{
  const {send,replies}=await openScript(page);
  send(ask("flags",question,{questions:[{id:"flags",question:"Which flags?",allowMultiple:true,allowCustomAnswer:false,options:[{label:"fast"},{label:"quiet"}]}]}));
  const choice=hook(page,"question.option").first();
  await choice.evaluate(async button=>{
    button.dispatchEvent(new MouseEvent("click",{bubbles:true,detail:1,clientX:188,clientY:201}));
    await new Promise(resolve=>requestAnimationFrame(resolve));
    button.dispatchEvent(new MouseEvent("click",{bubbles:true,detail:1,clientX:192,clientY:203}));
  });
  await expect(choice).toHaveAttribute("aria-pressed","true");
  await expect(hook(page,"question.submit")).toBeEnabled();
  await hook(page,"question.submit").press("Enter");
  await expect.poll(()=>replies).toEqual([{id:"flags",connection:0,result:{answers:{flags:{answers:["fast"]}}}}]);
});

test("REQUEST-QUESTION-01: only the first question waits in view, every required part counts, and a press answers only its own card",async({page})=>{
  const {send,replies,resolve}=await openScript(page);
  const input=hook(page,"composer.input");
  await input.focus();
  send(ask("one",question,{questions:[runner,{id:"flags",question:"Which flags?",allowMultiple:true,options:[{label:"fast"},{label:"quiet"}]},{id:"notes",question:"Notes?",required:false}]}));
  for(const id of ["two","three"])send(ask(id,question,{questions:[{id:"path",question:"Where?",required:false}]}));
  await expect(hook(page,"request.more")).toHaveText("2 more questions waiting");
  await expect(hook(page,"request.question")).toHaveCount(1);
  await expect(input).toBeFocused();
  await input.press("Escape");
  await expect(card(page,"one")).toHaveAttribute("data-tb-state","waiting");
  const options=hook(page,"question.option"),submit=hook(page,"question.submit");
  await options.first().click();
  await expect(submit).toBeDisabled();
  await expect(submit).toHaveAttribute("title","Answer every question to submit");
  await hook(page,"question.own").first().fill("  ");
  await expect(submit).toBeDisabled();
  await options.nth(2).click();
  await options.nth(3).click();
  await expect(options.nth(2)).toHaveAttribute("aria-pressed","true");
  await expect(options.nth(3)).toHaveAttribute("aria-pressed","true");
  await submit.dblclick();
  await expect(hook(page,"request.more")).toHaveText("1 more question waiting");
  expect(await selected(page),"the second click selects nothing").toBe("");
  await expect(card(page,"two")).toHaveAttribute("data-tb-state","waiting");
  await expect.poll(()=>replies).toEqual([{id:"one",connection:0,result:{answers:{runner:{answers:["node --test"]},flags:{answers:["fast","quiet"]},notes:{answers:[]}}}}]);
  await hook(page,"question.own").focus();
  await page.keyboard.press("Tab");
  await expect(hook(page,"question.attach")).toBeFocused();
  await page.keyboard.press("Escape");
  await page.keyboard.press("Escape");
  await expect(card(page,"two")).toHaveText("Cancelled");
  await expect(card(page,"three")).toHaveAttribute("data-tb-state","waiting");
  resolve("three");
  await expect(card(page,"three")).toHaveText("No longer waiting for an answer");
  expect(replies.slice(1)).toEqual([{connection:0,id:"two",result:{answers:{}}}]);
});

async function attach(page,files){
  const chooser=page.waitForEvent("filechooser");
  await hook(page,"question.attach").first().click();
  await (await chooser).setFiles(files.map(name=>({name,mimeType:"application/octet-stream",buffer:Buffer.from("fixture")})));
}

test("REQUEST-QUESTION-01, COMPONENT-PRESS-01: a question's files go with its answer alone, one over its limit is named while the others stay, and a double click on a file's remove button takes that one away",async({page})=>{
  await page.route("**/api/attachments/blob",route=>{const {name}=route.request().postDataJSON();return route.fulfill({json:{path:`H:/docs/${name}`,name,size:7}})});
  await page.route("**/api/attachments/validate",route=>route.fulfill({json:{files:route.request().postDataJSON().paths.map(path=>({path}))}}));
  const {send,replies}=await openScript(page);
  await page.locator('[data-tb="composer"] input[type=file]').setInputFiles({name:"mine.txt",mimeType:"text/plain",buffer:Buffer.from("mine")});
  const own=hook(page,"composer.chip"),files=hook(page,"question.file");
  await expect(own).toHaveAttribute("data-tb-state","attached");
  send(ask("logs",question,{questions:[{id:"logs",question:"Attach the failing logs?"}]}));
  const chooser=page.waitForEvent("filechooser");
  await hook(page,"question.attach").click();
  await (await chooser).setFiles([...["one.log","two.log","three.log"].map(name=>({name,mimeType:"text/plain",buffer:Buffer.from(name)})),{name:"screen.png",mimeType:"image/png",buffer:Buffer.alloc(11*1024*1024,1)}]);
  await expect(files).toHaveCount(3);
  await expect(card(page,"logs")).toContainText("screen.png is over 10 MB, the most an image can be.");
  await expect(card(page,"logs")).toContainText("3 files of 100");
  await files.first().getByRole("button").dblclick();
  await expect(files).toHaveCount(2);
  await expect(files.first()).toContainText("two.log");
  expect(await selected(page)).toBe("");
  await hook(page,"question.submit").press("Enter");
  await expect.poll(()=>replies).toEqual([{id:"logs",connection:0,result:{answers:{logs:{answers:["Attached files:\n- H:/docs/two.log\n- H:/docs/three.log"]}}}}]);
  // The composer keeps its own file and takes none of the question's.
  await expect(own).toHaveCount(1);
  await expect(own).toContainText("mine.txt");
});

test("REQUEST-QUESTION-01: a question stands as its agent wrote it, with its lines, its list and its code, and a choice's sketch stands under that choice with its lines whole",async({page})=>{
  const {send}=await openScript(page),sketch=`src/\n  parser.mjs   <- here\n  ${"x".repeat(160)}`;
  const asked="Where should the parser live?\n\n- next to the rest\n- in a package\n\n```js\nimport { parse } from \"parser\";\n  parse(text);\n```\nBoth keep `npm test` as it is.";
  send(ask("lines",question,{questions:[{id:"q1",header:"Place",question:asked,options:[{label:"Next to the rest",description:"One file,\nno new folder",preview:sketch},{label:"A package"}]}]}));
  const view=card(page,"lines"),words=view.locator("legend"),options=hook(view,"question.option"),drawn=hook(view,"question.preview");
  const lines=(await words.innerText()).split("\n");
  expect(lines).toEqual(expect.arrayContaining(["Where should the parser live?","- next to the rest","- in a package","import { parse } from \"parser\";","  parse(text);","Both keep npm test as it is."]));
  await expect(words.locator("code")).toHaveText([/^import \{ parse \} from "parser";\s+parse\(text\);$/,"npm test"]);await expect(words).not.toContainText("`");
  expect((await options.first().innerText()).split("\n")).toEqual(expect.arrayContaining(["One file,","no new folder"]));
  await expect(drawn).toHaveCount(1);expect(await drawn.textContent()).toBe(sketch);
  const at=async part=>(await part.boundingBox()).y;expect(await at(drawn)).toBeGreaterThan(await at(options.first()));expect(await at(drawn)).toBeLessThan(await at(options.last()));
  expect(await drawn.evaluate(node=>node.scrollWidth>node.clientWidth),"a long line of a sketch scrolls").toBe(true);expect(await pageScrolls(page)).toBe(false);
});

test("REQUEST-QUESTION-01: a digit picks the choice of that number while the person types nowhere, in the question that has the keyboard, which then goes on to the next one and to Submit",async({page})=>{
  const {send,replies}=await openScript(page),input=hook(page,"composer.input"),labels=names=>names.map(label=>({label}));
  send(ask("digits",question,{questions:[{id:"one",question:"Which runner?",options:labels(["node --test","vitest","jest"])},{id:"two",question:"Which checks?",allowMultiple:true,options:labels(["Types","Lint"]),allowCustomAnswer:false},
    {id:"three",question:"Where?",options:labels(["src","tests"]),allowCustomAnswer:false}]}));
  const part=at=>hook(card(page,"digits"),"question.part").nth(at),options=at=>hook(part(at),"question.option"),picked=at=>part(at).locator('[aria-pressed="true"]');
  await expect(options(0)).toHaveText(["1node --test","2vitest","3jest"]);
  // In a field a digit is a digit: the composer's, and the answer's own.
  await input.press("2");await expect(input).toHaveValue("2");await hook(part(0),"question.own").press("3");await expect(hook(part(0),"question.own")).toHaveValue("3");await expect(picked(0)).toHaveCount(0);
  await hook(part(0),"question.own").fill("");await page.evaluate(()=>document.activeElement.blur());
  await page.keyboard.press("3");await expect(picked(0)).toHaveText("3jest");await expect(options(1).first()).toBeFocused();
  for(const digit of ["1","2","1"])await page.keyboard.press(digit);await expect(picked(1)).toHaveText("2Lint");
  // The question that has the keyboard takes the digit, also one that has its answer.
  await options(0).first().focus();await page.keyboard.press("2");await expect(picked(0)).toHaveText("2vitest");await expect(options(2).first()).toBeFocused();
  await page.keyboard.press("2");await expect(picked(2)).toHaveText("2tests");await expect(hook(page,"question.submit")).toBeFocused();await page.keyboard.press("Enter");
  await expect.poll(()=>replies.map(reply=>reply.result.answers)).toEqual([{one:{answers:["vitest"]},two:{answers:["Lint"]},three:{answers:["tests"]}}]);await expect(input).toHaveValue("2");
});

test("REQUEST-QUESTION-01: an answer of the person's own runs over several lines, takes a picture from the clipboard, and goes with Enter",async({page})=>{
  await page.route("**/api/attachments/blob",route=>{const {name}=route.request().postDataJSON();return route.fulfill({json:{path:`H:/docs/${name}`,name,size:7}})});
  await page.route("**/api/attachments/validate",route=>route.fulfill({json:{files:route.request().postDataJSON().paths.map(path=>({path}))}}));
  const {send,replies}=await openScript(page);send(ask("own",question,{questions:[{id:"q1",question:"What is wrong with it?"},{id:"q2",question:"Since when?"}]}));
  const own=hook(page,"question.own"),high=async()=>(await own.first().boundingBox()).height,before=await high();
  await own.first().pressSequentially("The list jumps.");await own.first().press("Shift+Enter");await own.first().pressSequentially("Then it is empty.");expect(await high()).toBeGreaterThan(before+10);
  const paste=(type,text)=>own.first().evaluate((node,{type,text})=>{const data=new DataTransfer();data.items.add(new File(["picture"],"image.png",{type}));if(text)data.setData("text/plain",text);return !node.dispatchEvent(new ClipboardEvent("paste",{clipboardData:data,bubbles:true,cancelable:true}))},{type,text});
  // Words that carry a picture of themselves, as a table's do, are pasted as words.
  expect(await paste("image/png","a\tb")).toBe(false);await expect(hook(page,"question.file")).toHaveCount(0);
  expect(await paste("image/png","")).toBe(true);await expect(hook(page,"question.file")).toContainText("image.png");
  // Enter goes on to the question still open, and sends once all have their answer.
  await own.first().press("Enter");await expect(own.last()).toBeFocused();expect(replies).toEqual([]);
  await own.last().pressSequentially("Monday");await own.last().press("Enter");
  await expect.poll(()=>replies.map(reply=>reply.result.answers)).toEqual([{q1:{answers:["The list jumps.\nThen it is empty.","Attached files:\n- H:/docs/image.png"]},q2:{answers:["Monday"]}}]);
  await expect(hook(page,"composer.input")).toHaveValue("");
});

test("REQUEST-QUESTION-01: what the person wrote and attached to a question that goes away moves to the composer of its thread, in front of what is there; a secret answer never does",async({page})=>{
  await page.route("**/api/attachments/blob",route=>{const {name}=route.request().postDataJSON();return route.fulfill({json:{path:`H:/docs/${name}`,name,size:7}})});
  const {send,replies,resolve}=await openScript(page),input=hook(page,"composer.input");await input.fill("Then lint it.");
  send(ask("gone",question,{questions:[{id:"q1",question:"Which runner?",options:[{label:"vitest"}]},{id:"q2",question:"The key?",secret:true}]}));
  await hook(page,"question.option").click();await hook(page,"question.own").first().fill("The one we had");await hook(page,"question.own").last().fill("sk-private");await expect(hook(page,"question.own").last()).toHaveValue("sk-private");
  expect(await page.evaluate(()=>document.documentElement.outerHTML),"what is typed as a secret stands in its field alone").not.toContain("sk-private");
  const chooser=page.waitForEvent("filechooser");await hook(page,"question.attach").click();await (await chooser).setFiles({name:"run.log",mimeType:"text/plain",buffer:Buffer.from("log")});await expect(hook(page,"question.file")).toHaveText("run.log");
  // The turn that asked was stopped: the server withdraws its question.
  resolve("gone");await expect(card(page,"gone")).toHaveText("No longer waiting for an answer");
  await expect(input).toHaveValue("The one we had\n\nThen lint it.");await expect(hook(page,"composer.chip")).toHaveCount(1);await expect(hook(page,"composer.chip")).toContainText("run.log");expect(replies).toEqual([]);
  // An answer that was sent leaves nothing behind.
  await input.fill("");send(ask("sent",question,{questions:[{id:"q1",question:"Which runner?"}]}));await hook(page,"question.own").fill("vitest");await hook(page,"question.submit").click();await expect(card(page,"sent")).toHaveText("Answered");
  expect(replies.at(-1).result).toEqual({answers:{q1:{answers:["vitest"]}}});await expect(input).toHaveValue("");
});

// A turn that runs, with a question among its steps as the server keeps it.
const keptItem=(id,state,...questions)=>({type:"question",id,state,questions:questions.map(given=>({header:"",answered:state==="answered",picked:[],others:[],said:"",files:[],...given}))});
const step=(id,command,status="completed")=>({type:"commandExecution",id,command,status,...(status==="completed"?{exitCode:0,aggregatedOutput:""}:{})});
const liveTurn=(...items)=>({id:"t1",status:"inProgress",startedAt:Math.floor(Date.now()/1000)-41,items:[{type:"userMessage",id:"u1",content:[{type:"text",text:"Add a test."}]},...items]});
const resumed=turn=>()=>({thread:{...storedThread("east"),status:{type:"active"}},liveTurn:{...turn,phase:{kind:"working",startedAtMs:Date.now()-41_000}},turnsBackwardsCursor:null,itemsBackwardsCursor:null});

test("REQUEST-KEPT-01: an answered question stays where it was asked with the answer, its files and the other choices, also when the turn folds, and its card shows there while it waits",async({page})=>{
  const words="Which runner?\n\n- `node --test` is there\n- vitest is faster",labels=["node --test","vitest","jest"],turn=liveTurn(step("c1","git status"),keptItem("ask-1","waiting",{question:words,others:labels}),step("c2","npm run build","inProgress"));
  const {send,replies}=await openScript(page,{resume:resumed(turn)}),rows=()=>page.locator('[data-tb="conv"] [data-tb="step.label"], [data-tb="conv"] [data-tb="request.question"], [data-tb="conv"] [data-tb="asked.question"]').evaluateAll(nodes=>nodes.map(node=>node.dataset.tb==="step.label"?node.textContent:node.dataset.tb));
  const kept=page.locator('[data-tb="turn.request"][data-tb-state="kept"]'),change=(method,item)=>send({method,params:{threadId:"east",turnId:"t1",item,completedAtMs:Date.now()}});
  // Another window can have its card. Here it only says that it waits.
  await expect(kept).toContainText("Waiting for an answer");await expect(hook(kept,"asked.question").locator("code")).toHaveText("node --test");expect((await hook(kept,"asked.question").innerText()).split("\n")).toEqual(expect.arrayContaining(["Which runner?","- node --test is there","- vitest is faster"]));
  send(ask("q",question,{turnId:"t1",itemId:"ask-1",questions:[{id:"q1",question:words,options:labels.map(label=>({label}))}]}));await expect(hook(page,"request.question")).toBeVisible();await expect(kept).toHaveCount(0);
  expect(await rows()).toEqual(["git status","request.question","npm run build"]);
  await hook(page,"question.option").nth(1).click();await hook(page,"question.own").fill("But keep the old one.");await hook(page,"question.submit").click();
  await expect.poll(()=>replies.map(reply=>reply.result.answers)).toEqual([{q1:{answers:["vitest","But keep the old one."]}}]);await expect(card(page,"q")).toHaveText("Answered");await expect(kept).toHaveCount(0);
  const answered=keptItem("ask-1","answered",{question:words,picked:["vitest"],others:["node --test","jest"],said:"But keep the old one.",files:["run.log"]});change("item/completed",answered);
  await expect(hook(kept,"asked.answer")).toHaveText("You said: vitest\nBut keep the old one.");await expect(hook(kept,"asked.files")).toHaveText("Attached: run.log");await expect(hook(kept,"asked.others")).toHaveText("Other choices: node --test, jest");await expect(card(page,"q")).toHaveCount(0);
  expect(await rows()).toEqual(["git status","asked.question","npm run build"]);
  const unanswered=keptItem("ask-2","unanswered",{question:"The key?",secret:true}),secret=keptItem("ask-3","answered",{question:"The token?",secret:true});change("item/completed",unanswered);change("item/completed",secret);
  await expect(hook(kept,"asked.answer")).toHaveText([/^You said: vitest/,"Not answered","You gave an answer that only the agent reads"]);
  // The turn folds. What the person was asked and said stays in view.
  send({method:"turn/completed",params:{threadId:"east",turn:{...turn,status:"completed",completedAt:Math.floor(Date.now()/1000),durationMs:41_000,items:[...turn.items.slice(0,2),answered,step("c2","npm run build"),unanswered,secret]}}});
  await expect(hook(page,"turn.working")).toHaveAttribute("data-tb-outcome","finished");await expect(hook(page,"step.label")).toHaveCount(0);await expect(kept).toHaveCount(3);await expect(kept.first()).toBeVisible();
});

test("REQUEST-ASKER-01: a card names the subagent that asks, an approval over its own words and a question under its title",async({page})=>{
  const {send}=await openScript(page),line="Asked by the subagent Explore (Find where offsets are read).";
  send(asCard("step",{reason:"Check the offsets",command:"npm test"},{asker:line}));const step=hook(card(page,"step"),"request.approval");expect((await step.innerText()).split("\n").filter(Boolean).slice(0,3)).toEqual(["Command needs approval",line,"Check the offsets"]);
  await option(page,"step","decline").click();send(ask("which",question,{trebellAsker:line,questions:[runner]}));await expect(hook(card(page,"which"),"request.asker")).toHaveText(line);
  await hook(page,"question.cancel").click();send(ask("own",question,{questions:[runner]}));await expect(hook(page,"request.question")).toBeVisible();await expect(hook(page,"request.asker")).toHaveCount(0);
});

test("REQUEST-OPEN-01: a question the agent goes on working beside stands in its place with the turn still working, and hides no question that does hold the turn",async({page})=>{
  const turn=liveTurn(step("c1","git status"),keptItem("ask-1","waiting",{question:"Which folder?",others:["src","lib"]}),step("c2","npm run build","inProgress")),{send,replies}=await openScript(page,{resume:resumed(turn)});
  const asks=(id,words,extra)=>ask(id,question,{turnId:"t1",...extra,questions:[{id:"q1",question:words,options:[{label:"src"},{label:"lib"}]}]});
  send(asks("open","Which folder?",{itemId:"ask-1",trebellOptional:true}));await expect(hook(card(page,"open"),"request.open")).toHaveText("The work goes on meanwhile. Answer when you like.");
  await expect(hook(page,"turn.working")).toHaveAttribute("data-tb-state","working");await expect(hook(page,"turn.working")).toContainText("Working");
  send(asks("holds","Which name?",{}));await expect(hook(page,"request.question")).toHaveCount(2);await expect(hook(card(page,"holds"),"request.open")).toHaveCount(0);await expect(hook(page,"request.more")).toHaveCount(0);await expect(hook(page,"turn.working")).toHaveAttribute("data-tb-state","waiting");
  await hook(card(page,"holds"),"question.option").first().click();await hook(card(page,"holds"),"question.submit").click();await expect(hook(page,"turn.working")).toHaveAttribute("data-tb-state","working");
  // It outlives its turn: the fold leaves it in view.
  send({method:"turn/completed",params:{threadId:"east",turn:{...turn,status:"completed",completedAt:Math.floor(Date.now()/1000),durationMs:41_000,items:[...turn.items.slice(0,3),step("c2","npm run build")]}}});await expect(hook(page,"turn.working")).toHaveAttribute("data-tb-outcome","finished");
  await expect(card(page,"open")).toHaveAttribute("data-tb-state","waiting");await hook(card(page,"open"),"question.option").last().click();await hook(card(page,"open"),"question.submit").click();
  await expect.poll(()=>replies.map(reply=>[reply.id,reply.result.answers.q1.answers])).toEqual([["holds",["src"]],["open",["lib"]]]);
});

test("REQUEST-ANSWER-01, KEYS-LAYER-01: Escape that answers the last question runs no shortcut bound to Escape, so the turn that asked goes on; an Escape of its own, outside a text field, is the shortcut's",async({page})=>{
  await page.route("**/api/settings",route=>route.fulfill({json:{keybindingRules:[{command:"threadStop",key:"Escape"}]}}));
  const turn={id:"asking",status:"inProgress",items:[{type:"userMessage",id:"user-asking",content:[{type:"text",text:"Release it"}]}]};
  const {socket,send,replies,feed}=await openScript(page,{resume:()=>({thread:storedThread("east"),liveTurn:turn,turnsBackwardsCursor:null,itemsBackwardsCursor:null})});
  socket.frame("trebell/threads/changed",feed.change("east",{run:"working"}));
  await expect(hook(page,"turn.stop")).toHaveAttribute("data-tb-state","stop");
  send(ask("go",question,{turnId:"asking",questions:[{id:"go",question:"Go ahead with the release?",options:[{label:"yes"},{label:"no"}]}]}));
  await hook(page,"question.option").first().focus();
  await page.keyboard.press("Escape");
  await expect(card(page,"go")).toHaveText("Cancelled");
  await expect.poll(()=>replies).toEqual([{id:"go",connection:0,result:{answers:{}}}]);
  await page.waitForTimeout(600);
  expect(socket.sent("turn/interrupt"),"the turn runs on").toEqual([]);
  await expect(hook(page,"turn.stop")).toHaveAttribute("data-tb-state","stop");
  await expect(hook(page,"composer.input")).toBeFocused();
  await page.evaluate(()=>document.activeElement.blur());
  await page.keyboard.press("Escape");
  await expect.poll(()=>socket.sent("turn/interrupt").length).toBe(1);
});

test("REQUEST-PLACE-01: an approval the server asks as a fresh page connects shows at once, before its thread is read and while parts of the page still load, and is answered once, by a key",async({page})=>{
  const parts=Promise.withResolvers(),reading=Promise.withResolvers();
  let read=null;
  const {again,replies,socket}=await openScript(page,{resume:()=>read});
  read=reading.promise.then(()=>({thread:storedThread("east"),turnsBackwardsCursor:null,itemsBackwardsCursor:null}));
  again.push(ask("early",approval,{reason:"Run the parser tests",command:"npm test"}));
  await page.route(/\/assets\/Markdown-[^/]+\.js$/,async route=>{await parts.promise;await route.continue()});
  try{
    await page.reload();
    await expect(card(page,"early")).toHaveAttribute("data-tb-state","waiting");
    await expect(hook(page,"request.command")).toHaveText("npm test");
    expect(await hook(page,"conv").evaluate(view=>view.textContent.length)).toBeGreaterThan(0);
    await option(page,"early","accept").press("Enter");
    await expect.poll(()=>replies).toEqual([{connection:1,id:"early",result:{decision:"accept"}}]);
    await expect(card(page,"early")).toHaveText("Allowed once");
  }finally{parts.resolve();reading.resolve()}
  await expect.poll(()=>socket.sent("thread/resume").length).toBeGreaterThan(1);
  await expect(card(page,"early")).toHaveText("Allowed once");
});

test("REQUEST-PLACE-01, LEDGER-PERF-6: a card shows and is answered while its thread's screen still loads, and once the window stands with no code left to load",async({page})=>{
  const screen=Promise.withResolvers(),{again,send,replies}=await openScript(page),later=/\/assets\/[^/]+\.js$/;
  again.push(ask("early",approval,{reason:"Run the parser tests",command:"npm test"}));
  await page.route(/\/assets\/ThreadScreen-[^/]+\.js$/,async route=>{await screen.promise;await route.continue()});
  try{
    await page.reload();
    await expect(card(page,"early")).toHaveAttribute("data-tb-state","waiting");await expect(hook(page,"thread")).toHaveCount(0);
    await option(page,"early","accept").press("Enter");
    await expect.poll(()=>replies).toEqual([{connection:1,id:"early",result:{decision:"accept"}}]);
  }finally{screen.resolve()}
  await expect(hook(page,"thread")).toBeVisible();await expect(card(page,"early")).toHaveText("Allowed once");
  // As after an update of Trebell while its window stays open: what is not in by now cannot be had.
  const asked=[];await page.route(later,route=>{asked.push(route.request().url());return route.abort()});
  send(ask("late",approval,{reason:"Remove the build",command:"npm run clean"}));
  await expect(card(page,"late")).toHaveAttribute("data-tb-state","waiting");await option(page,"late","decline").press("Enter");
  await expect.poll(()=>replies.length).toBe(2);expect([replies[1].id,replies[1].result,asked]).toEqual(["late",{decision:"decline"},[]]);
});

test("REQUEST-QUESTION-01: answers work before the file helper loads, and a cancelled picker cannot attach to the next question",async({page})=>{
  const start=Promise.withResolvers(),release=Promise.withResolvers(),finished=Promise.withResolvers();
  let loads=0,uploads=0;
  await page.route(/\/question-files-[^/]+\.js$/,async route=>{
    loads++;start.resolve();await release.promise;
    await route.continue();finished.resolve(route.request().url());
  });
  await page.route("**/api/attachments/blob",route=>{uploads++;return route.fulfill({json:{path:"H:/docs/late.txt"}})});
  try{
    const {send,replies}=await openScript(page);
    const request=id=>ask(id,question,{questions:[{id:"docs",question:"Which file?"}]});
    send(request("before"));
    await hook(page,"question.own").fill("First");
    await expect(hook(page,"question.submit")).toBeEnabled();
    expect(loads).toBe(0);
    await attach(page,["late.txt"]);
    await start.promise;
    await expect(hook(page,"question.submit")).toBeDisabled();
    await hook(page,"question.cancel").press("Enter");
    await expect.poll(()=>replies).toEqual([{id:"before",connection:0,result:{answers:{}}}]);
    send(request("after"));
    await hook(page,"question.own").fill("Second");
    release.resolve();
    // Wait for the same module to finish evaluating, not just for the server to have started its response.
    await page.evaluate(async url=>{await import(url)},await finished.promise);
    await expect(hook(page,"question.submit")).toBeEnabled();
    await hook(page,"question.submit").press("Enter");
    await expect.poll(()=>replies[1]).toEqual({id:"after",connection:0,result:{answers:{docs:{answers:["Second"]}}}});
    expect(loads).toBe(1);expect(uploads).toBe(0);
  }finally{release.resolve()}
});

test("REQUEST-ANSWER-01: validation interrupted by a drop keeps words and the right files. Only Send again on the new socket answers",async({page})=>{
  const {socket,send,replies,again}=await openScript(page);
  const request=ask("files",question,{questions:[{id:"docs",question:"Which file?"},{id:"notes",question:"What changed?"}]});
  let release;
  const held=new Promise(resolve=>{release=resolve});
  const checks=[];
  await page.route("**/api/attachments/blob",route=>{
    const {name}=route.request().postDataJSON();
    return route.fulfill({json:{path:`H:/docs/${name}`,name,size:7}});
  });
  await page.route("**/api/attachments/validate",async route=>{
    checks.push(route.request().postDataJSON().paths);
    if(checks.length===1)await held;
    await route.fulfill({json:{files:[{path:"H:/docs/report.docx",textPath:"H:/docs/report.docx.txt"}]}});
  });
  send(request);
  await attach(page,["report.docx","old.txt"]);
  await expect(hook(page,"question.file")).toHaveCount(2);
  await hook(page,"question.file").last().getByRole("button").click();
  await hook(page,"question.own").last().fill("Only the titles");
  await hook(page,"question.submit").press("Enter");
  await expect.poll(()=>checks).toEqual([["H:/docs/report.docx"]]);
  await expect(hook(page,"question.submit")).toBeDisabled();
  again.push(request);
  await socket.sockets[0].close();
  await expect.poll(()=>socket.sent("trebell/threads/list").length).toBe(2);
  release();
  await expect(hook(page,"request.notSent")).toContainText("Your answer was not sent.");
  await expect(hook(page,"question.file")).toHaveCount(1);
  await expect(hook(page,"question.own").last()).toHaveValue("Only the titles");
  await expect(card(page,"files")).toHaveCount(1);
  expect(replies).toEqual([]);
  await hook(page,"request.sendAgain").dblclick();
  await expect.poll(()=>replies).toEqual([{id:"files",connection:1,result:{answers:{docs:{answers:["Attached files:\n- H:/docs/report.docx, readable as text at H:/docs/report.docx.txt"]},notes:{answers:["Only the titles"]}}}}]);
  expect(checks).toEqual([["H:/docs/report.docx"],["H:/docs/report.docx"]]);
  await expect(card(page,"files")).toHaveText("Answered");
});

// A real local relay with scripted Native calls. The only write in the script is inside the relay fixture's own project.
async function withWrite(page,check){
  const {harness,script}=await startScriptedRelay();
  try{
    const thread=harness.seedThread("Parser notes",Array.from({length:20},(_,index)=>({user:`Note ${index}`,items:[{type:"agentMessage",id:`before-${index}`,text:"Read the parser."}]})));
    harness.threadStore.update(thread.id,{providerMeta:{...thread.providerMeta,permissionProfile:"supervised"}});
    script.push(()=>({toolCalls:[writeFileCall("call-notes","notes.txt","hello\n")]}),()=>({text:"Done."}));
    const bridge=await bridgeToRelay(page,harness);
    await routeNativeModels(page);
    await page.goto(`/next/thread/${encodeURIComponent(thread.id)}`);
    await expect(hook(page,"composer.access")).toHaveAttribute("data-tb-access","supervised");
    await hook(page,"composer.input").fill("Write the parser notes");
    await expect(hook(page,"composer.send")).toHaveAttribute("data-tb-state","ready");
    await hook(page,"composer.input").press("Enter");
    await expect(hook(page,"request.approval")).toBeVisible();
    const request=bridge.requests().find(request=>request.method===approval);
    expect(request.params.threadId).toBe(thread.id);
    await check({bridge,harness,thread,request});
  }finally{await harness.close()}
}

test("CONV-REQ-01: a supervised write waits in place, and its answered line and the form refusal stay after the fold",async({page})=>{
  await withWrite(page,async({bridge,thread,request})=>{
    const step=page.locator('[data-tb-item-id="call-notes"]');
    const line=hook(page,"turn.working").last();
    await expect(line).toHaveAttribute("data-tb-state","waiting");
    await expect(line).toContainText("Waiting for you");
    await expect(step).toHaveAttribute("data-tb-state","awaitingApproval");
    const id=request.id,write=card(page,id);
    await expect(write).toContainText("File write needs approval");
    await expect(write).toContainText(request.params.reason);
    await expect(hook(write,"request.option")).toHaveText(["Deny","Allow session","Allow once"]);
    await expect(write).toBeInViewport({ratio:1});
    expect((await write.boundingBox()).y).toBeGreaterThan((await step.boundingBox()).y);
    bridge.links[0].ws.send(JSON.stringify({...formRequest,params:{...formRequest.params,threadId:thread.id}}));
    await expect(card(page,"form-1")).toHaveText(warning);
    await option(page,id,"accept").dblclick();
    await expect(line).toHaveAttribute("data-tb-state","ended");
    await expect(step).toHaveCount(0);
    await expect(write).toHaveText("Allowed once");
    await expect(card(page,"form-1")).toHaveText(warning);
    await expect(write).toHaveAttribute("data-tb-turn-id",await line.getAttribute("data-tb-turn-id"));
    await expect(card(page,"form-1")).toHaveAttribute("data-tb-turn-id",await line.getAttribute("data-tb-turn-id"));
    expect(bridge.sent(undefined).filter(message=>message.id===id)).toEqual([{id,result:{decision:"accept"}}]);
    expect(bridge.sent(undefined).filter(message=>message.id==="form-1")).toEqual([{id:"form-1",error:formError}]);
  });
});

test("CONV-STEP-02, CONV-STEP-03: a write the person declined and one the thread's Read only level refused read declined and not allowed, count as no failure and say why when opened, live and after a reload",async({page})=>{
  const {harness,script}=await startScriptedRelay();
  try{
    const thread=harness.seedThread("Parser notes");
    harness.threadStore.update(thread.id,{providerMeta:{...thread.providerMeta,permissionProfile:"supervised"}});
    script.push(
      ()=>({toolCalls:[writeFileCall("call-declined","notes.txt","hello\n")]}),()=>({text:"I left the notes alone."}),
      ()=>({toolCalls:[writeFileCall("call-refused","more.txt","hello\n")]}),()=>({text:"This thread only reads."}),
    );
    const bridge=await bridgeToRelay(page,harness);
    await routeNativeModels(page);
    await page.goto(`/next/thread/${encodeURIComponent(thread.id)}`);
    const send=async text=>{
      await hook(page,"composer.input").fill(text);
      await expect(hook(page,"composer.send")).toHaveAttribute("data-tb-state","ready");
      await hook(page,"composer.input").press("Enter");
    };
    await send("Write the parser notes");
    await expect(hook(page,"request.approval")).toBeVisible();
    await option(page,bridge.requests().find(request=>request.method===approval).id,"decline").click();
    await expect(hook(page,"turn.working")).toHaveAttribute("data-tb-state","ended");
    await hook(page,"composer.access").click();
    await page.locator('[data-tb-layer="picker"] [data-tb-access="read-only"]').click();
    await send("Write more notes");
    await expect(hook(page,"turn.working")).toHaveCount(2);
    await expect(hook(page,"turn.working").last()).toHaveAttribute("data-tb-state","ended");
    for(const reloaded of [false,true]){
      if(reloaded)await page.reload();
      for(const [index,id,state,status,words,why] of [[0,"call-declined","declined","Declined","Write notes.txt","Not run: it was not approved."],[1,"call-refused","notAllowed","Not allowed","Write more.txt","Not run: Read only does not allow changes or commands."]]){
        const line=hook(page,"turn.working").nth(index),step=page.locator(`[data-tb-item-id="${id}"]`);
        await expect(line).toHaveAttribute("data-tb-outcome","finished");
        await expect(line).toHaveAttribute("data-tb-failed","0");
        await expect(step,"it folds with its turn").toHaveCount(0);
        await line.click();
        await expect(step).toHaveAttribute("data-tb-state",state);
        await expect(hook(step,"step.status")).toHaveText(status);
        await expect(hook(step,"step.label")).toHaveText(words);
        await hook(step,"step.toggle").click();
        await expect(hook(step,"step.why")).toHaveText(why);
        await expect(hook(step,"step.output"),"no data of the call beside the reason").toHaveCount(0);
      }
    }
  }finally{await harness.close()}
});

test("REQUEST-APPROVAL-01: Trebell Native's cards say what they ask in plain words, a write and then a command with the line it would run, naming no tool and no policy",async({page})=>{
  const {harness,script}=await startScriptedRelay();
  try{
    const thread=harness.seedThread("Count the lines");
    harness.threadStore.update(thread.id,{providerMeta:{...thread.providerMeta,permissionProfile:"supervised"}});
    script.push(()=>({toolCalls:[writeFileCall("call-write","data.txt","alpha\nbeta\n")]}),()=>({toolCalls:[runCall("call-run","console.log(2)")]}),()=>({text:"Two lines."}));
    await bridgeToRelay(page,harness);
    await routeNativeModels(page);
    await page.goto(`/next/thread/${encodeURIComponent(thread.id)}`);
    await hook(page,"composer.input").fill("Write data.txt and count its lines");
    await expect(hook(page,"composer.send")).toHaveAttribute("data-tb-state","ready");
    await hook(page,"composer.input").press("Enter");
    const why="Supervised asks before each step other than reading this project's files.";
    const waiting=hook(page,"request.approval");
    await expect(waiting).toHaveCount(1);
    await expect(waiting).toContainText("File write needs approval");
    await expect(waiting).toContainText(`Write data.txt. ${why}`);
    await expect(waiting).not.toContainText(/trebell_|profile|requires confirmation|write_file/);
    await waiting.locator('[data-tb="request.option"][data-tb-decision="accept"]').click();
    await expect(waiting).toContainText("Command needs approval");
    await expect(waiting).toContainText(why);
    await expect(hook(waiting,"request.command")).toContainText("console.log(2)");
    await expect(waiting).not.toContainText(/trebell_|profile|requires confirmation/);
    await waiting.locator('[data-tb="request.option"][data-tb-decision="accept"]').click();
    await expect(hook(page,"turn.working")).toHaveAttribute("data-tb-outcome","finished");
  }finally{await harness.close()}
});

test("WIRE-RESYNC-02: after the socket drops, classic alone owns the write, and its answer retires the moved card",async({page})=>{
  await withWrite(page,async({bridge,harness,request})=>{
    const classic=await openWindow(harness.wsUrl);
    try{
      await classic.request("thread/list",{limit:1});
      expect(classic.asked).toEqual([]);
      // A stale press from a window that does not have the request cannot settle it. The next read is a wire barrier.
      classic.reply(request.id,{decision:"decline"});
      await classic.request("thread/list",{limit:1});
      await expect(card(page,request.id)).toHaveAttribute("data-tb-state","waiting");
      await bridge.drop();
      await expect.poll(()=>classic.asked.map(item=>item.id)).toEqual([request.id]);
      await expect(hook(page,"request.moved")).toHaveText("Waiting for an answer in another window");
      await expect(card(page,request.id).getByRole("button")).toHaveCount(0);
      await expect(hook(page,"request.sendAgain")).toHaveCount(0);
      classic.reply(request.id,{decision:"decline"});
      await expect(card(page,request.id)).toHaveText("No longer waiting for an answer");
      expect(bridge.sent(undefined).filter(frame=>frame.id===request.id)).toEqual([]);
    }finally{await classic.close()}
  });
});

test("REQUEST-ANSWER-01: a missed pending mark is read back, and a later handover asks the card here again",async({page})=>{
  const {socket,send,feed,replies}=await openScript(page);
  const request=ask("orphan",approval,{command:"npm test"});
  send(request);
  await expect(card(page,"orphan")).toHaveAttribute("data-tb-state","waiting");
  // The connection drops before the mark gets here. The new list includes the mark but initialized does not carry the request.
  feed.change("east",{pending:"approval"});
  await socket.sockets[0].close();
  await expect(hook(page,"request.moved")).toHaveText("Waiting for an answer in another window");
  await expect(hook(page,"request.option")).toHaveCount(0);
  send(request);
  await expect(card(page,"orphan")).toHaveCount(1);
  await option(page,"orphan","decline").press("Enter");
  await expect.poll(()=>replies).toEqual([{id:"orphan",connection:1,result:{decision:"decline"}}]);
  send({method:"trebell/threads/changed",params:feed.change("east",{pending:null})});
  await expect(card(page,"orphan")).toHaveText("Denied");
});

test("COMPONENT-PRESS-01: a nearby second click with a fresh click count cannot answer the next request and a held Escape cannot cancel it",async({page})=>{
  const {send,replies}=await openScript(page);
  for(const id of ["one","two"])send(ask(id,question,{questions:[{id:"task",question:"Next task?",required:false}]}));
  await expect(hook(page,"request.more")).toBeVisible();
  await hook(page,"question.cancel").evaluate(async button=>{
    button.dispatchEvent(new MouseEvent("click",{bubbles:true,detail:1,clientX:188,clientY:201}));
    await new Promise(resolve=>requestAnimationFrame(resolve));
    const next=document.querySelector('[data-tb="turn.request"][data-tb-request-id="two"] [data-tb="question.cancel"]');
    next.dispatchEvent(new MouseEvent("click",{bubbles:true,detail:1,clientX:192,clientY:203}));
    next.focus();
    next.dispatchEvent(new KeyboardEvent("keydown",{key:"Escape",bubbles:true,repeat:true,cancelable:true}));
  });
  await expect(card(page,"one")).toHaveText("Cancelled");
  await expect(card(page,"two")).toHaveAttribute("data-tb-state","waiting");
  await expect.poll(()=>replies).toEqual([{connection:0,id:"one",result:{answers:{}}}]);
  await hook(page,"question.submit").press("Enter");
  await expect(card(page,"two")).toHaveText("Answered");
});

const typedForm=(id,extra={})=>ask(id,form,{
  serverName:"Tracker",message:"Name this board.",_meta:{trebell_source:"native"},
  requestedSchema:{type:"object",required:["board"],properties:{board:{type:"string",title:"Board name"}}},...extra,
});
const field=(view,id)=>view.locator(`[data-tb="form.field"][data-tb-field-id="${id}"]`);

test("REQUEST-FORM-01: a narrow card shows instructions and errors as text, keeps focus and sends typed values just once",async({page})=>{
  await page.setViewportSize({width:400,height:980});
  const marker="board-draft-482",logs=[];
  page.on("console",entry=>logs.push(entry.text()));
  page.on("pageerror",error=>logs.push(error.message));
  const {send,socket,replies}=await openScript(page);
  for(let n=0;n<20;n++)send({method:"turn/completed",params:{threadId:"east",turn:{id:`past-${n}`,status:"completed",items:[
    {type:"agentMessage",id:`note-${n}`,text:`Review note ${n}.`},
  ]}}});
  const scroller=hook(page,"conv.scroller");
  await expect(page.locator('[data-tb="turn.working"][data-tb-turn-id="past-19"]')).toBeInViewport();
  await expect(scroller).toHaveAttribute("data-tb-follow","true");
  expect(await scroller.evaluate(el=>el.scrollTop)).toBeGreaterThan(0);
  const input=hook(page,"composer.input");
  await input.fill("Keep writing");
  const message="Choose <b>one board</b> for this review.";
  const properties={
    board:{type:"string",title:"Board name",description:"Use a short <i>label</i>.",minLength:2},
    notify:{type:"boolean",title:"Notify team",default:true},copies:{type:"integer",title:"Copies",default:2,minimum:1},
    share:{type:"number",title:"Share",default:0.5},
    timing:{type:"string",title:"When",oneOf:[{const:"now",title:"Right away"},{const:"later",title:"After review"}],default:"now"},
    teams:{type:"array",title:"Teams",items:{anyOf:[{const:"ui",title:"Interface"},{const:"api",title:"Services"}]}},
    tags:{type:"array",title:"Tags",items:{type:"string",enum:["later","long".repeat(70)]}},
  };
  send(typedForm("details",{message,requestedSchema:{type:"object",required:["board","teams"],properties}}));
  const view=card(page,"details"),body=hook(view,"request.form"),submit=hook(view,"form.submit");
  await expect(view).toHaveAttribute("data-tb-state","waiting");
  await expect(input).toBeFocused();
  await input.press("Escape");
  await expect(body).toContainText("Tracker");
  await expect(body).toContainText(message);
  await expect(field(body,"board")).toContainText("Use a short <i>label</i>.");
  await expect(body.locator("b,i")).toHaveCount(0);
  await expect(submit).toBeInViewport({ratio:1});
  expect(await body.evaluate(el=>el.scrollWidth<=el.clientWidth)).toBe(true);
  expect(await pageScrolls(page)).toBe(false);
  const board=field(body,"board").getByRole("textbox"),notify=field(body,"notify").getByRole("checkbox");
  const copies=field(body,"copies").getByRole("spinbutton"),share=field(body,"share").getByRole("spinbutton");
  const timing=field(body,"timing").getByRole("combobox"),teams=field(body,"teams").getByRole("checkbox");
  await expect(board).toHaveAccessibleName(/Board name/);
  await expect(notify).toHaveAccessibleName(/Notify team/);
  await expect(notify).toBeChecked();
  await expect(copies).toHaveValue("2");
  await expect(share).toHaveValue("0.5");
  await expect(timing).toHaveValue("now");
  await expect(timing.getByRole("option").last()).toHaveText("After review");
  await expect(teams.last()).toHaveAccessibleName("Services");
  await submit.press("Enter");
  await expect(hook(body,"form.error")).toContainText(/Board name.*required/i);
  await expect(hook(body,"form.error")).toBeInViewport();
  await expect(board).toHaveAttribute("aria-invalid","true");
  await board.fill(marker);
  await board.press("Tab");
  await expect(notify).toBeFocused();
  await notify.press("Space");
  await copies.fill("3");
  await share.fill("0.25");
  await timing.selectOption("later");
  await submit.press("Enter");
  await expect(hook(body,"form.error")).toContainText(/Teams.*required/i);
  expect(replies).toEqual([]);
  await teams.last().press("Space");
  await expect(hook(body,"form.error")).toHaveCount(0);
  const persisted=()=>page.evaluate(value=>JSON.stringify([localStorage,sessionStorage]).includes(value),marker);
  expect(await persisted()).toBe(false);
  await submit.dblclick();
  await expect.poll(()=>replies).toEqual([{id:"details",connection:0,result:{action:"accept",_meta:null,
    content:{board:marker,notify:false,copies:3,share:0.25,timing:"later",teams:["api"]}}}]);
  await expect(view).toHaveText("Answered");
  await expect(view).toBeInViewport({ratio:1});
  await expect.poll(()=>scroller.evaluate(el=>el.scrollHeight-el.clientHeight-el.scrollTop)).toBeLessThanOrEqual(1);
  await expect(input).toHaveValue("Keep writing");
  await expect(hook(page,"layout.shell")).not.toContainText(marker);
  expect(await persisted()).toBe(false);
  expect(JSON.stringify([logs,socket.sent()])).not.toContain(marker);
});

test("REQUEST-FORM-01: a list of choices and the field for another answer read as one question, a yes or no can be left open, and a wanted number of choices is said",async({page})=>{
  const {send,replies}=await openScript(page),properties={
    server:{type:"string",title:"Server",description:"Where it goes.",oneOf:[{const:"eu-1",title:"Production"},{const:"us-1",title:"Production"}]},server_other:{type:"string",title:"Another server",description:"Its address"},
    checks:{type:"array",title:"Checks",minItems:2,items:{enum:["Types","Lint","Tests"]}},dry:{type:"boolean",title:"Dry run"},
  };
  send(typedForm("asked",{message:"Release it?",requestedSchema:{type:"object",required:["checks"],properties}}));const view=card(page,"asked"),server=field(view,"server"),dry=field(view,"dry").getByRole("combobox");
  await expect(hook(view,"form.field")).toHaveCount(3);await expect(server.locator("option")).toHaveText(["Choose an option","Production (eu-1)","Production (us-1)"]);
  const own=server.getByRole("textbox",{name:"Another server"});await expect(own).toHaveAttribute("placeholder","Its address");await expect(hook(field(view,"checks"),"form.count")).toHaveText("Choose at least 2");
  await expect(dry).toHaveValue("");await expect(dry.locator("option")).toHaveText(["Choose an option","Yes","No"]);
  await own.fill("db.example.com");await field(view,"checks").getByLabel("Types").check();await hook(view,"form.submit").click();await expect(hook(view,"form.error")).toHaveText("Checks needs at least 2 selections.");
  await field(view,"checks").getByLabel("Tests").check();await dry.selectOption({label:"No"});await dry.selectOption({label:"Choose an option"});await hook(view,"form.submit").click();
  await expect.poll(()=>replies.map(reply=>reply.result)).toEqual([{action:"accept",content:{server_other:"db.example.com",checks:["Types","Tests"]},_meta:null}]);
  // A question says it too, and Submit waits for the second choice.
  send(ask("two",question,{questions:[{id:"q1",question:"Which checks?",allowMultiple:true,allowCustomAnswer:false,minChoices:2,options:[{label:"Types"},{label:"Lint"},{label:"Tests"}]}]}));await expect(hook(page,"question.count")).toHaveText("Choose at least 2");
  await hook(page,"question.option").first().click();await expect(hook(page,"question.submit")).toBeDisabled();await hook(page,"question.option").last().click();await expect(hook(page,"question.submit")).toBeEnabled();
});

test("REQUEST-PLACE-01: a background form waits in its own thread and neither Decline nor a local Escape sends its draft",async({page})=>{
  const {send,feed,socket,replies}=await openScript(page);
  const askWest=id=>send(typedForm(id,{threadId:"west",mode:"form",_meta:{trebell_source:"claude"}}));
  const composer=hook(page,"composer.input");
  await composer.focus();
  askWest("west-a");
  send({method:"trebell/threads/changed",params:feed.change("west",{pending:"form"})});
  await expect(row(page,"west")).toHaveAttribute("data-tb-state","form");
  await expect(composer).toBeFocused();
  await expect(hook(page,"turn.request")).toHaveCount(0);
  await row(page,"west").click();
  const first=card(page,"west-a"),firstInput=field(first,"board").getByRole("textbox");
  await expect(hook(first,"request.waitingIn")).toHaveText("Waiting in Port parser");
  await firstInput.fill("West draft");
  await row(page,"east").click();
  await expect(hook(page,"request.form")).toHaveCount(0);
  await expect(composer).toHaveValue("");
  await row(page,"west").click();
  await expect(firstInput).toHaveValue("West draft");
  await hook(first,"form.decline").press("Enter");
  await expect(first).toHaveText("Declined");
  askWest("west-b");
  const second=card(page,"west-b"),input=field(second,"board").getByRole("textbox");
  await expect(input).toHaveValue("");
  await expect(hook(second,"form.cancel")).toBeEnabled();
  await input.fill("Discard this");
  await input.dispatchEvent("keydown",{key:"Escape",repeat:true,bubbles:true,cancelable:true});
  await expect(second).toHaveAttribute("data-tb-state","waiting");
  await input.press("Escape");
  await page.keyboard.press("Escape");
  await expect(second).toHaveText("Cancelled");
  await expect.poll(()=>replies).toEqual([
    {id:"west-a",connection:0,result:{action:"decline",content:null,_meta:null}},
    {id:"west-b",connection:0,result:{action:"cancel",content:null,_meta:null}},
  ]);
  expect(socket.sent("thread/resume").some(call=>call.params.threadId==="west")).toBe(false);
  for(const method of ["thread/start","turn/start","turn/interrupt","trebell/turn/submit"])expect(socket.sent(method)).toEqual([]);
});

test("REQUEST-ANSWER-01: a form retries only on a fresh press after redelivery, and a handoff clears its private draft",async({page})=>{
  const now=Date.now();
  await page.clock.install({time:now});
  const {send,socket,again,replies,feed}=await openScript(page);
  const request=typedForm("retry"),view=card(page,"retry"),input=field(view,"board").getByRole("textbox");
  send(request);
  await input.fill("Review");
  again.push(request);
  // Hold the reconnect timer so the press really is on the dropped connection.
  await page.clock.pauseAt(new Date(now+60000));
  await socket.sockets[0].close();
  await expect(hook(page,"layout.shell")).toHaveAttribute("data-tb-connection","dropped");
  await hook(view,"form.submit").press("Enter");
  await expect(hook(view,"request.notSent")).toContainText("Your answer was not sent.");
  await page.clock.resume();
  await expect.poll(()=>socket.sent("trebell/threads/list").length).toBe(2);
  await expect(view).toHaveCount(1);
  await expect(input).toHaveValue("Review");
  expect(replies).toEqual([]);
  await hook(view,"request.sendAgain").dblclick();
  await expect.poll(()=>replies).toEqual([{id:"retry",connection:1,result:{action:"accept",content:{board:"Review"},_meta:null}}]);
  again.length=0;
  const moved=typedForm("move"),other=card(page,"move"),draft=field(other,"board").getByRole("textbox");
  send(moved);
  await draft.fill("Do not carry this over");
  feed.change("east",{pending:"form"});
  await socket.sockets[1].close();
  await expect(hook(other,"request.moved")).toBeVisible();
  await expect(other.getByRole("button")).toHaveCount(0);
  send(moved);
  await expect(draft).toHaveValue("");
  await hook(other,"form.cancel").press("Enter");
  await expect.poll(()=>replies.slice(1)).toEqual([{id:"move",connection:2,result:{action:"cancel",content:null,_meta:null}}]);
});

test("REQUEST-FORM-01: every line of a string default is visible before the exact answer goes out",async({page})=>{
  const {send,replies}=await openScript(page);
  const value="First line\nSecond line";
  send(typedForm("lines",{requestedSchema:{type:"object",properties:{note:{type:"string",title:"Note",default:value}}}}));
  const view=card(page,"lines"),note=field(view,"note").getByRole("textbox");
  await expect(note).toHaveValue(value);
  expect(replies).toEqual([]);
  await hook(view,"form.submit").press("Enter");
  await expect.poll(()=>replies).toEqual([{id:"lines",connection:0,result:{action:"accept",content:{note:value},_meta:null}}]);
  await expect(view).toHaveText("Answered");
});

const consent=(id,extra={})=>ask(id,form,{
  serverName:"Review board",message:"Continue with the review?",mode:"form",requestedSchema:{type:"object",properties:{}},
  _meta:{trebell_source:"claude",persist:["session"]},...extra,
},"west");
const choice=(view,name)=>view.getByRole("button",{name,exact:true});

test("LEDGER-REQ-18: the owning viewer asks in full and only a deliberate press grants once or for this session",async({page})=>{
  const westTurn={id:"review",status:"inProgress",permissionProfile:"read-only",items:[{type:"reasoning",id:"check",content:["Checking the board."],summary:[]}]};
  const {send,feed,replies,socket}=await openScript(page,{westTurn,resume:()=>({thread:storedThread("east",{providerMeta:{permissionProfile:"full"}})})});
  const input=hook(page,"composer.input");
  await expect(hook(page,"composer.access")).toHaveAttribute("data-tb-access","full");
  await input.fill("Keep my draft");
  const message="Review <b>note-584</b>?\n"+"Board details. ".repeat(25)+"Only this revision.";
  const request=id=>consent(id,{message});
  send(request("session"));
  send({method:"trebell/threads/changed",params:feed.change("west",{pending:"form",run:"working"})});
  await expect(row(page,"west")).toHaveAttribute("data-tb-state","form");
  await expect(input).toBeFocused();
  await input.press("Escape");
  await expect(hook(page,"turn.request")).toHaveCount(0);
  await row(page,"west").click();
  const first=card(page,"session"),second=card(page,"once");
  await expect(hook(page,"harness.relayThread")).toContainText("Claude Code");
  await expect(first).toHaveAttribute("data-tb-turn-id",westTurn.id);
  await expect(first).toHaveAttribute("data-tb-kind","form");
  await expect(first.getByRole("heading")).toHaveText("Review board asks");
  expect(await first.textContent()).toContain(message);
  await expect(first.locator("b,input,select,textarea")).toHaveCount(0);
  await expect(first.getByRole("button")).toHaveCount(4);
  for(const label of ["Cancel","Decline","Allow session","Allow once"])await expect(choice(first,label)).toBeEnabled();
  send(request("once"));
  await expect(second).toHaveAttribute("data-tb-state","waiting");
  expect(replies).toEqual([]);
  await choice(first,"Allow session").dblclick();
  await expect(first).toHaveText("Allowed for this session");
  await expect(second).toHaveAttribute("data-tb-state","waiting");
  await choice(second,"Allow once").press("Enter");
  await expect(second).toHaveText("Allowed once");
  // Only the adapter may remember permission. The same words under a new id still need a fresh answer here.
  for(const [id,label,line] of [["no","Decline","Declined"],["stop","Cancel","Cancelled"]]){
    send(request(id));
    await choice(card(page,id),label).press("Enter");
    await expect(card(page,id)).toHaveText(line);
  }
  send(request("escape"));
  const allow=choice(card(page,"escape"),"Allow session");
  await allow.focus();
  await allow.dispatchEvent("keydown",{key:"Escape",repeat:true,bubbles:true,cancelable:true});
  await expect(card(page,"escape")).toHaveAttribute("data-tb-state","waiting");
  await allow.press("Escape");
  await expect(card(page,"escape")).toHaveText("Cancelled");
  await expect.poll(()=>replies).toEqual([
    {id:"session",connection:0,result:{action:"accept",content:null,_meta:{persist:"session"}}},
    {id:"once",connection:0,result:{action:"accept",content:null,_meta:null}},
    {id:"no",connection:0,result:{action:"decline",content:null,_meta:null}},
    {id:"stop",connection:0,result:{action:"cancel",content:null,_meta:null}},
    {id:"escape",connection:0,result:{action:"cancel",content:null,_meta:null}},
  ]);
  expect(await page.evaluate(()=>JSON.stringify([localStorage,sessionStorage]))).not.toContain("note-584");
  expect(socket.sent("thread/resume").some(call=>call.params.threadId==="west")).toBe(false);
  for(const method of ["thread/start","turn/start","turn/interrupt","trebell/turn/submit"])expect(socket.sent(method)).toEqual([]);
});

test("REQUEST-ANSWER-01: session consent retries only after redelivery and a fresh press, and cannot survive a handoff or withdrawal",async({page})=>{
  const now=Date.now();
  await page.clock.install({time:now});
  const {send,feed,socket,replies,again}=await openScript(page);
  const request=consent("retry"),view=card(page,"retry"),allow=choice(view,"Allow session");
  send(request);
  await row(page,"west").click();
  await expect(hook(view,"request.waitingIn")).toHaveText("Waiting in Port parser");
  await expect(allow).toBeEnabled();
  again.push(request);
  await page.clock.pauseAt(new Date(now+60000));
  await socket.sockets[0].close();
  await expect(hook(page,"layout.shell")).toHaveAttribute("data-tb-connection","dropped");
  await allow.press("Enter");
  await expect(hook(view,"request.notSent")).toContainText("Your answer was not sent.");
  await page.clock.resume();
  await expect.poll(()=>socket.sent("trebell/threads/list").length).toBe(2);
  await expect(view).toHaveCount(1);
  await expect(allow).toHaveAttribute("aria-pressed","true");
  expect(replies).toEqual([]);
  await hook(view,"request.sendAgain").dblclick();
  await expect.poll(()=>replies).toEqual([{id:"retry",connection:1,result:{action:"accept",content:null,_meta:{persist:"session"}}}]);
  again.length=0;
  const moved=consent("move"),other=card(page,"move");
  send(moved);
  await expect(choice(other,"Allow once")).toBeEnabled();
  feed.change("west",{pending:"form"});
  await socket.sockets[1].close();
  await expect(hook(other,"request.moved")).toBeVisible();
  await expect(other.getByRole("button")).toHaveCount(0);
  send(moved);
  await expect(choice(other,"Allow session")).toBeEnabled();
  await expect(hook(other,"request.sendAgain")).toHaveCount(0);
  send({method:"serverRequest/resolved",params:{threadId:"west",requestId:"move"}});
  await expect(other).toHaveText("No longer waiting for an answer");
  await expect(other.getByRole("button")).toHaveCount(0);
  expect(replies).toHaveLength(1);
});

test("REQUEST-FORM-01: a session marker cannot upgrade a typed form or authorize a Native thread",async({page})=>{
  const {send,replies}=await openScript(page);
  const typed=typedForm("typed",{threadId:"west",mode:"form",_meta:{trebell_source:"claude"}});
  send(consent("wrong",{threadId:"east"}));
  send(consent("mixed",{requestedSchema:typed.params.requestedSchema}));
  send(typed);
  await expect.poll(()=>replies).toEqual([{connection:0,id:"wrong",error:formError},{connection:0,id:"mixed",error:formError}]);
  await expect(card(page,"wrong")).toHaveAttribute("data-tb-state","refused");
  await row(page,"west").click();
  await expect(card(page,"mixed")).toHaveAttribute("data-tb-state","refused");
  await expect(page.getByRole("button",{name:/^Allow (once|session)$/})).toHaveCount(0);
  const view=card(page,"typed");
  await field(view,"board").getByRole("textbox").fill("Review");
  await hook(view,"form.submit").press("Enter");
  await expect.poll(()=>replies.slice(2)).toEqual([{connection:0,id:"typed",result:{action:"accept",content:{board:"Review"},_meta:null}}]);
});
