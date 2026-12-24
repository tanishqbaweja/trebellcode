import { test, expect } from "@playwright/test";
import { claudeResult } from "../../tests/fixtures/scripted-claude-sdk.mjs";
import { onHarness } from "./harness-page.js";
import { hook } from "./helpers.js";

// What the other harnesses ask of the person, from the harness's own question to the answer it gets, on the real relay: each harness is
// scripted as it asks (tests/fixtures/), and what reached it is read from the script.
const said=text=>({type:"assistant",uuid:"a-"+text,parent_tool_use_id:null,message:{id:"m-"+text,content:[{type:"text",text}]}});
const reply=(emit,message,text)=>{emit(said(text));emit(claudeResult(message,{result:text}))};
const PUBLISH={matchedAskRule:{source:"projectSettings",toolName:"Bash",ruleContent:"npm publish:*"},title:"Claude wants to run npm publish --tag next",suggestions:[]};

test("REQUEST-APPROVAL-01, LEDGER-REQ-16: Claude Code's own questions in a Full access thread come with Claude's reason and exactly the choices it gives, and nothing runs before the person answers",async({page})=>{
  const RM='rm -rf -- "$OUT_DIR/$target"',WHY="Deletes a folder named only by shell variables",decisions=[];
  await onHarness(page,"claude",{turn:async({message,index,options,emit,signal})=>{
    const [command,extra,done,kept]=[["npm publish --tag next",PUBLISH,"Published the package.","Left it unpublished."],[RM,{title:"Claude wants to run "+RM,decisionReason:`\u001b[1;33m${WHY}\u001b[0m`,suppressAlwaysAllowRule:true,defaultToNo:true,suggestions:[]},"Removed the old folders.","Kept the old folders."]][index];
    const {behavior}=await options.canUseTool("Bash",{command},{toolUseID:"tool-"+index,signal,...extra});decisions.push(behavior);reply(emit,message,behavior==="allow"?done:kept);
  }},async({thread,open,say,rows,ended,card,reload})=>{
    await open(thread("Release",{permission:"full"}));await expect(hook(page,"composer.access")).toHaveAttribute("data-tb-access","full");
    await say("Publish the package");await expect(card.title).toHaveText("Command needs approval");
    await expect(card.view).toContainText("Claude Code asks even in Full access, as its ask rule Bash(npm publish:*) says: Claude wants to run npm publish --tag next");
    await expect(hook(card.view,"request.command")).toHaveText("npm publish --tag next");await expect(card.options).toHaveText(["Deny","Allow session","Allow once"]);
    await expect(rows.line).toHaveAttribute("data-tb-state","waiting");expect(decisions).toEqual([]);
    // The question outlasts a reload, still unanswered.
    await reload();await expect(card.options).toHaveText(["Deny","Allow session","Allow once"]);expect(decisions).toEqual([]);
    await card.press("Allow once");await ended("finished");await expect(rows.answer).toHaveText("Published the package.");expect(decisions).toEqual(["allow"]);
    await say("Clear the old build folders");await expect(rows.request.last()).toHaveAttribute("data-tb-state","waiting");
    // Claude's reason without the terminal's colours, and no choice for the session: Claude Code wants this decided once.
    await expect(card.view).toContainText(`Claude Code asks even in Full access: Claude wants to run ${RM} (${WHY})`);await expect(card.options).toHaveText(["Deny","Allow once"]);
    await card.press("Deny");await expect(rows.answer.last()).toHaveText("Kept the old folders.");await ended("finished");
    await expect(rows.request).toHaveText(["Allowed once","Answered: Deny"]);expect(decisions).toEqual(["allow","deny"]);
  });
});

for(const [name,setup,sentence,mode] of [
  ["Plan mode",{plan:true},"Claude Code asks in Plan mode: Edit: ","plan"],
  ["a Claude Code an administrator keeps in Supervised mode",{init:{permissionMode:"default"}},"Claude Code asks, as it runs in Supervised mode, not Full access: Edit: ","bypassPermissions"],
])test(`REQUEST-APPROVAL-01, LEDGER-REQ-16: a question of ${name} in a Full access thread names what asks`,async({page})=>{
  const asked=[];
  await onHarness(page,"claude",{init:setup.init,turn:async({message,options,emit,signal})=>{
    asked.push(options.permissionMode);const {behavior}=await options.canUseTool("Edit",{file_path:options.cwd+"/src/helper.js",old_string:"oldName",new_string:"newName"},{toolUseID:"edit",signal,suggestions:[]});
    reply(emit,message,behavior==="allow"?"Renamed the helper.":"Left the helper as it was.");
  }},async({cwd,thread,open,say,rows,ended,card})=>{
    await open(thread("Rename",{permission:"full"}));
    if(setup.plan){await hook(page,"composer.mode").click();await page.getByRole("menuitemradio",{name:"Plan",exact:true}).click()}
    await say("Rename the old helper");await expect(card.view).toContainText(`${sentence}${cwd}/src/helper.js`);expect(asked).toEqual([mode]);
    await expect(rows.answer).toHaveCount(0);await card.press("Deny");await ended("finished");await expect(rows.answer).toHaveText("Left the helper as it was.");
  });
});

test("REQUEST-PLACE-01, LEDGER-REQ-17: a Claude Code approval Claude Code withdraws leaves its place to one line, and the turn goes on",async({page})=>{
  const withdraw=new AbortController(),decisions=[];
  await onHarness(page,"claude",{turn:async({message,options,emit})=>{
    const {behavior}=await options.canUseTool("Bash",{command:"npm publish --tag next"},{toolUseID:"withdrawn",signal:withdraw.signal,...PUBLISH});
    decisions.push(behavior);reply(emit,message,"The release hook published the package.");
  }},async({thread,open,say,rows,ended,card})=>{
    await open(thread("Release",{permission:"full"}));await say("Publish the package");await expect(card.options).toHaveCount(3);
    withdraw.abort();await ended("finished");await expect(rows.answer).toHaveText("The release hook published the package.");
    await expect(card.view).toHaveAttribute("data-tb-state","settled");await expect(card.view).toHaveText("No longer waiting for an answer");await expect(card.options).toHaveCount(0);
    expect(decisions,"nobody allowed it here").toEqual(["deny"]);
  });
});

test("REQUEST-FORM-01, WIRE-REQUEST-01, LEDGER-REQ-18: what an MCP server asks through Claude Code reaches the card, Allow session answers the same question for the rest of the session, and a form's entry reaches the server",async({page})=>{
  const CONSENT={serverName:"desktop-control",message:"Allow clicking Save in the Export dialog?",mode:"form",requestedSchema:{type:"object",properties:{}}},answers=[];
  const FORM={serverName:"deploy",message:"Which environment should the preview go to?",mode:"form",requestedSchema:{type:"object",required:["target"],properties:{target:{type:"string",title:"Environment",enum:["staging","production"]}}}};
  await onHarness(page,"claude",{turn:async({message,index,options,emit,signal})=>{
    const answer=await options.onElicitation(index<2?CONSENT:FORM,{signal,requestId:"elicitation-"+index});answers.push(answer);
    reply(emit,message,index<2?"Clicked Save.":`Deployed the preview to ${answer.content?.target}.`);
  }},async({thread,open,say,rows,ended,card})=>{
    await open(thread());await say("Save the export");await expect(card.title).toHaveText("desktop-control asks");await expect(card.view).toContainText(CONSENT.message);
    await expect(card.view.getByRole("button")).toHaveText(["Cancel","Decline","Allow session","Allow once"]);await card.press("Allow session");await ended("finished");
    await say("Save it once more");await expect(rows.line).toHaveCount(2);await ended("finished");await expect(rows.request).toHaveText(["Allowed for this session"]);
    await say("Deploy a preview");await expect(rows.request).toHaveCount(2);await expect(card.title).toHaveText("deploy asks");
    await card.view.getByRole("combobox",{name:"Environment"}).selectOption("staging");await card.press("Submit");
    await expect(rows.answer.last()).toHaveText("Deployed the preview to staging.");await expect(rows.request).toHaveText(["Allowed for this session","Answered"]);
    expect(answers).toEqual([{action:"accept",content:{}},{action:"accept",content:{}},{action:"accept",content:{target:"staging"}}]);
  });
});

test("REQUEST-QUESTION-01, LEDGER-REQ-32: an OpenCode question that takes only its options offers no words of the person's own, and its step opens to what was asked and answered",async({page})=>{
  const QUESTIONS=[{header:"Color",question:"Which accent color should the theme use?",options:[{label:"Amber",description:"Warm accents"},{label:"Blue",description:"Cool accents"}],custom:false},
    {header:"Name",question:"What should the theme be called?",options:[{label:"Sunrise",description:"A morning theme"}]}];
  await onHarness(page,"opencode",{onPrompt:async({sessionID,emit,answered,part})=>{
    const input={questions:QUESTIONS.map(({custom:_custom,...question})=>question)},ask=state=>part({type:"tool",tool:"question",callID:"call_question",state:{input,...state}});
    ask({status:"running",time:{start:1}});emit({type:"question.asked",properties:{id:"que_theme",sessionID,questions:QUESTIONS,tool:{messageID:"msg_question",callID:"call_question"}}});
    const {answers}=await answered("que_theme"),told=QUESTIONS.map((question,at)=>`"${question.question}"="${answers[at].join(", ")}"`).join(", ");
    ask({status:"completed",output:`User has answered your questions: ${told}. You can now continue with the user's answers in mind.`,title:"Asked 2 questions",metadata:{answers},time:{start:1,end:2}});
    return `Made the ${answers[1][0]} theme with ${answers[0][0]} accents.`;
  }},async({thread,open,say,rows,ended,unfold,card,stand})=>{
    await open(thread());await say("Make me a theme");await expect(card.title).toHaveText("OpenCode asks");
    const [color,name]=[card.view.getByRole("group").nth(0),card.view.getByRole("group").nth(1)];
    await expect(color).toContainText("Which accent color should the theme use?");await expect(hook(color,"question.own")).toHaveCount(0);await expect(hook(color,"question.attach")).toHaveCount(0);
    await expect(hook(name,"question.own")).toBeVisible();await expect(hook(card.view,"question.submit")).toBeDisabled();
    await color.getByRole("button",{name:/Blue/}).click();await hook(name,"question.own").fill("Nightfall");await card.press("Submit");
    await ended("finished");await expect(rows.answer).toHaveText("Made the Nightfall theme with Blue accents.");
    expect(stand.fake.called("POST /question/que_theme/reply").map(call=>call.body)).toEqual([{answers:[["Blue"],["Nightfall"]]}]);
    await unfold();const step=rows.step("Asked you 2 questions");await hook(step,"step.toggle").click();
    await expect(hook(step,"step.output")).toHaveJSProperty("textContent","Which accent color should the theme use?\nAnswer: Blue\nWhat should the theme be called?\nAnswer: Nightfall");
  });
});

const color={id:"frm_color",title:"Questions",metadata:{kind:"question"},fields:[{key:"color",type:"string",title:"Color",description:"Which color should the theme use?",options:[{value:"amber",label:"Amber"}],custom:true}]};
const answer=(emit,sessionID,text,id="msg_a1")=>{
  emit({type:"session.text.started",data:{sessionID,assistantMessageID:id,ordinal:0}});emit({type:"session.text.delta",data:{sessionID,assistantMessageID:id,ordinal:0,delta:text}});emit({type:"session.execution.succeeded",data:{sessionID}});
};
const until=async check=>{for(let waited=0;!check()&&waited<1200;waited++)await new Promise(resolve=>setTimeout(resolve,50))};

test("REQUEST-QUESTION-01, LEDGER-REQ-32: an OpenCode 2 question takes several of its choices and the person's own words, by the names OpenCode knows them, and the turn goes on with them",async({page})=>{
  await onHarness(page,"opencode",{version:2,onPrompt:async({fake,sessionID,emit,reply:keep})=>{
    emit({type:"form.created",data:{form:{id:"frm_theme",sessionID,title:"Questions",metadata:{kind:"question"},fields:[
      {key:"colors",type:"multiselect",title:"Colors",description:"Which colors should the theme use?",options:[{value:"amber",label:"Amber",description:"Warm accents"},{value:"blue",label:"Blue",description:"Cool accents"},{value:"green",label:"Green"}]},
      {key:"name",type:"string",title:"Name",description:"What should the theme be called?"}]}}});
    await until(()=>fake.forms.get("frm_theme")?.settled);keep("Amber and blue it is.");answer(emit,sessionID,"Amber and blue it is.");
  }},async({thread,open,say,rows,ended,card,stand})=>{
    await open(thread());await say("Make me a theme");await expect(card.title).toHaveText("OpenCode asks");
    const colors=card.view.getByRole("group").first();await expect(hook(colors,"question.own")).toHaveCount(0);
    for(const name of [/Amber/,/Blue/]){await colors.getByRole("button",{name}).click();await expect(colors.getByRole("button",{name})).toHaveAttribute("aria-pressed","true")}
    await hook(card.view,"question.own").fill("Sunrise");await card.press("Submit");await ended("finished");await expect(rows.answer).toHaveText("Amber and blue it is.");
    expect(stand.fake.called("POST /api/session/ses_main/form/frm_theme/reply").map(call=>call.body)).toEqual([{answer:{colors:["amber","blue"],name:"Sunrise"}}]);
  });
});

test("REQUEST-PLACE-01, LEDGER-REQ-33: an OpenCode 2 approval waits as long as the person takes, past the silence and the five minutes Trebell gives other waits, with nothing said to OpenCode, and allowing it then lets the turn go on",async({page})=>{
  const PERMISSION="POST /api/session/ses_main/permission/per_tests/reply";
  // Every wait is ten times shorter: OpenCode's heartbeat comes every 1.5 s, its stream counts as lost after 4.5, and five minutes are 6 s.
  await onHarness(page,"opencode",{version:2,timers:{45_000:4_500,300_000:6_000},server:{heartbeatMs:1_500,routes:{[PERMISSION]:({send})=>send(204)}},onPrompt:async({fake,sessionID,emit,reply:keep})=>{
    emit({type:"permission.asked",data:{id:"per_tests",sessionID,action:"shell",resources:["npm test"],save:[],metadata:{command:"npm test"}}});
    await until(()=>fake.called(PERMISSION).length);keep("The tests pass.");answer(emit,sessionID,"The tests pass.");
  }},async({thread,open,say,rows,ended,card,stand,turns})=>{
    const id=thread(),{fake}=stand;await open(id);await say("Run the tests");await expect(hook(card.view,"request.command")).toHaveText("npm test");
    await page.waitForTimeout(9_000);
    await expect(card.view).toHaveAttribute("data-tb-state","waiting");await expect(rows.line).toHaveAttribute("data-tb-state","waiting");await expect(rows.error).toHaveCount(0);expect(turns(id)[0].status).toBe("inProgress");
    for(const call of [PERMISSION,"POST /api/session/ses_main/interrupt"])expect(fake.called(call),call).toEqual([]);
    await card.press("Allow once");await ended("finished");await expect(rows.answer).toHaveText("The tests pass.");
    expect(fake.called(PERMISSION).map(call=>call.body.decision)).toEqual(["once"]);expect(fake.called("POST /api/session/ses_main/interrupt")).toEqual([]);
  });
});

for(const [way,leave] of [["Cancel",card=>card.press("Cancel")],["Escape",card=>hook(card.view,"question.own").press("Escape")]])test(`REQUEST-ANSWER-01, CONV-ERROR-01, LEDGER-REQ-34: an OpenCode 2 question the person leaves with ${way} ends the turn saying so, and OpenCode is told to stop rather than go on`,async({page})=>{
  await onHarness(page,"opencode",{version:2,onPrompt:({sessionID,emit})=>emit({type:"form.created",data:{form:{...color,sessionID}}})},async({thread,open,say,rows,ended,card,stand,reload})=>{
    await open(thread());await say("Make me a theme");await expect(card.view).toContainText("Which color should the theme use?");await leave(card);await ended("failed");
    await expect(card.view).toHaveText("Cancelled");
    for(const again of [false,true]){if(again)await reload();await expect(rows.error).toHaveText("OpenCode's question was dismissed, so Trebell declined it and stopped the turn.")}
    // A cancel with no message is OpenCode's own stop. One with a message would tell the model to go on.
    expect(stand.fake.called("DELETE /api/session/ses_main/form/frm_color").map(call=>call.query)).toEqual([{}]);await expect(rows.input).toBeEnabled();
  });
});

test("REQUEST-QUESTION-01, CONV-STEP-02, LEDGER-REQ-35: an answer OpenCode 2 refuses shows on the question's step with why, while the turn goes on to its reply",async({page})=>{
  const FORM="/api/session/ses_main/form/frm_color",REFUSED="Invalid option for form field: color",finish=Promise.withResolvers();
  const SHOWN=`Which color should the theme use?\nAnswer: Ultraviolet\nOpenCode refused the answer (${REFUSED}), so the turn went on without it.`;
  await onHarness(page,"opencode",{version:2,server:{routes:{[`POST ${FORM}/reply`]:({send})=>send(400,{_tag:"FormInvalidAnswerError",message:REFUSED})}},onPrompt:async({fake,sessionID,emit,reply:keep})=>{
    const tool=(type,data)=>emit({type:`session.tool.${type}`,data:{sessionID,id:"call_question",...data}});
    tool("input.started",{name:"question"});tool("called",{input:{questions:[{question:"Which color should the theme use?",header:"Color",options:[{label:"Amber",description:"Warm accents"}]}]},executed:false});
    emit({type:"form.created",data:{form:{...color,sessionID}}});await until(()=>fake.called(`DELETE ${FORM}`).length);
    tool("failed",{error:{type:"unknown",message:fake.called(`DELETE ${FORM}`)[0]?.query?.message||""}});await finish.promise;keep("The theme keeps its amber.");answer(emit,sessionID,"The theme keeps its amber.");
  }},async({thread,open,say,rows,ended,unfold,card,stand,reload})=>{
    await open(thread());await say("Make me a theme");await hook(card.view,"question.own").fill("Ultraviolet");await card.press("Submit");
    const step=rows.step("Asked you a question");await expect(step).toHaveAttribute("data-tb-state","failed");await hook(step,"step.toggle").click();
    await expect(hook(step,"step.output")).toHaveJSProperty("textContent",SHOWN);await expect(step).not.toContainText("Continue without it");
    await expect(rows.error).toHaveCount(0);await expect(rows.line).toHaveAttribute("data-tb-state","working");await expect(rows.stop).toBeEnabled();
    expect(stand.fake.called(`DELETE ${FORM}`).map(call=>call.query.message)).toEqual([`The user's answer could not be given: ${REFUSED}. Continue without it, and tell the user what you would need from them.`]);
    finish.resolve();await ended("finished");await expect(rows.answer).toHaveText("The theme keeps its amber.");
    await reload();await expect(rows.error).toHaveCount(0);await hook(step,"step.toggle").press("Enter");await expect(hook(step,"step.output")).toHaveJSProperty("textContent",SHOWN);
  });
});
