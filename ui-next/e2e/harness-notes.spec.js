import { test, expect } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { codexWorld } from "../../tests/fixtures/codex-world.mjs";
import { claudeResult } from "../../tests/fixtures/scripted-claude-sdk.mjs";
import { HARNESS_NAMES, onHarness, say, update } from "./harness-page.js";
import { hook } from "./helpers.js";

// What a harness says about itself and about how a turn ran (CONV-NOTICE-01): in the turn, beside the reply and never in it.
const notes=page=>page.locator('[data-tb="turn.item"][data-tb-kind="notice"]'),order=page=>page.locator('[data-tb="turn.item"]').evaluateAll(found=>found.map(row=>row.dataset.tbPhase?"text":row.dataset.tbKind));

test("CONV-NOTICE-01 g: a Claude Code turn says which model answered in place of the picked one, and that it did not run fast and why, and the next turn, which goes the same way, says neither again",async({page})=>{
  const row={id:"claude-test",name:"Review model",provider:"claude",serviceTiers:["fast"]},models={agentRuntime:"claude",ready:true,models:[row.id],metadata:{agentRuntime:"claude",provider:"claude",models:[row]}};
  await onHarness(page,"claude",{services:{models:()=>models},route:at=>at.route(/\/api\/models\?.*harness=claude/,found=>found.fulfill({status:200,contentType:"application/json",body:JSON.stringify(models)})),turn:async({message,index,emit})=>{
    const text=index?"The lexer is fine too.":"The parser is fine.";
    emit({type:"assistant",uuid:randomUUID(),parent_tool_use_id:null,message:{id:"msg-"+index,model:"claude-sonnet-5",content:[{type:"text",text}]}});
    emit(claudeResult(message,{result:text,fast_mode_state:"off",fast_mode_disabled_reason:"extra_usage_disabled",usage:{input_tokens:30,output_tokens:5,speed:"standard"}}));
  }},async({thread,open,say:type,ended,reload,rows})=>{
    await open(thread());await hook(page,"composer.speed").click();await page.locator('[data-tb="composer.speed.option"][data-tb-speed="fast"]').click();
    await type("Check the parser");await ended("finished");
    const said=["Claude Sonnet 5 answered here, not claude-test. Claude Code changed the model by itself.","This ran at normal speed, not Fast: it needs extra usage, which is turned off for your account."];
    await expect(notes(page)).toHaveText(said);await expect(rows.answer).toHaveText("The parser is fine.");
    await type("And the lexer?");await expect(rows.line).toHaveCount(2);await ended("finished");await expect(notes(page)).toHaveText(said);
    await reload();await expect(rows.line).toHaveCount(2);await expect(notes(page)).toHaveText(said);await expect(rows.answer).toHaveText(["The parser is fine.","The lexer is fine too."]);
  });
});

for(const kind of ["cursor","grok","antigravity"])test(`CONV-NOTICE-01 h: a note ${HARNESS_NAMES[kind]} sends as its session starts stands first in the turn, one in the middle of the reply after those words, and the reply holds neither`,async({page})=>{
  const note=(title,description,severity="info")=>({sessionUpdate:"notice",severity,title,...(description?{description}:{})});
  await onHarness(page,kind,{acp:{sessionUpdates:[note("Skipped the skill deploy","Its file has no name.","warning")]},prompts:[{steps:[say("I read "),update(note("Saved what I learned.")),say("the parser."),
    update({sessionUpdate:"tool_call",toolCallId:"r",title:"Read parser.js",kind:"read",status:"completed"}),say("It counts from one.")]}]},async({thread,open,say:type,ended,reload,unfold,rows})=>{
    await open(thread());await type("Check the parser");await ended("finished");
    for(const again of [false,true]){
      if(again)await reload();
      await unfold();await expect(notes(page)).toHaveText(["Skipped the skill deploy. Its file has no name.","Saved what I learned."]);
      expect(await order(page)).toEqual(["userMessage","notice","text","notice","dynamicToolCall","text"]);await expect(rows.text).toHaveText(["I read the parser.","It counts from one."]);
    }
  });
});

test("CONV-NOTICE-01 i: what Codex warns of in its settings and the line a hook of the person's prints show once in the thread, as clean text, live and after a reload",async({page})=>{
  const cleanups=[],hookRun=id=>({tell:"hook/completed",params:{run:{id,eventName:"postToolUse",source:"user",status:"completed",entries:[{kind:"warning",text:"\u001b[32mFormatted\u001b[0m parser.js"}]}}});
  const w=await codexWorld(step=>cleanups.push(step),{configWarning:{summary:"Ignored the unknown key `modle`",details:null,path:"H:/home/.codex/config.toml",range:{start:{line:4,column:1},end:{line:4,column:6}}},steps:[{say:"On it.",phase:"commentary"},hookRun("h1"),hookRun("h2"),{say:"Done."}]});
  try{
    await page.goto(w.url()+"/next/");await hook(page,"start.harnessPicker").click();await page.locator('[data-tb="start.harness"][data-tb-harness="codex"]').click();await expect(hook(page,"composer.model")).toHaveText("Codex, GPT-6-ASTRA");
    const send=async(text,count)=>{await hook(page,"composer.input").fill(text);await expect(hook(page,"composer.send")).toHaveAttribute("data-tb-state","ready");await hook(page,"composer.input").press("Enter");await expect(hook(page,"turn.working")).toHaveCount(count);await expect(hook(page,"turn.working").last()).toHaveAttribute("data-tb-outcome","finished",{timeout:15_000})};
    const setting="Ignored the unknown key `modle`. See H:/home/.codex/config.toml, line 4.",printed="Your PostToolUse hook: Formatted parser.js";
    await send("Format the parser",1);await expect(notes(page)).toHaveText([setting,printed]);
    await send("Once more",2);await expect(notes(page)).toHaveText([setting,printed,printed]);
    await page.reload();await expect(notes(page)).toHaveText([setting,printed,printed]);
  }finally{for(const close of cleanups.reverse())await close()}
});
