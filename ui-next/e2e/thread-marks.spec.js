import { test, expect } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { claudeResult } from "../../tests/fixtures/scripted-claude-sdk.mjs";
import { onHarness } from "./harness-page.js";
import { hook } from "./helpers.js";

// What a thread says beside its work: where its context was compacted and what that freed (CONV-COMPACT-01), where the person went on with
// another model or level (CONV-CHOICE-01), and that the agent only waits for its helpers (CONV-LIVE-02).
const FULL=164_000,LEFT=21_000,claudeSays=(emit,text,usage)=>emit({type:"assistant",uuid:randomUUID(),parent_tool_use_id:null,message:{id:"msg-"+randomUUID(),model:"claude-test",...(usage?{usage}:{}),content:[{type:"text",text}]}});

test("CONV-COMPACT-01 f: a Claude Code turn whose context fills up counts the time while Claude Code compacts, then says how full the context was before and is after, live, folded and after a reload",async({page})=>{
  const compacted=Promise.withResolvers(),system=(emit,fields)=>emit({type:"system",uuid:randomUUID(),session_id:"s",...fields});
  await onHarness(page,"claude",{control:{getContextUsage:()=>({rawMaxTokens:200_000})},turn:async({message,emit})=>{
    claudeSays(emit,"I read it all.",{input_tokens:FULL,output_tokens:10});system(emit,{subtype:"status",status:"compacting"});await compacted.promise;
    system(emit,{subtype:"status",status:null,compact_result:"success"});system(emit,{subtype:"compact_boundary",compact_metadata:{trigger:"auto",pre_tokens:FULL,post_tokens:LEFT}});claudeSays(emit,"Done.");emit(claudeResult(message,{result:"Done."}));
  }},async({thread,open,say,ended,reload,rows})=>{
    await open(thread());await say("Read it all");await expect(rows.compaction).toHaveAttribute("data-tb-state","running");await expect(rows.compaction).toHaveText(/^Compacting the thread's context0:0[1-9]$/);
    compacted.resolve();await ended("finished");await expect(rows.line).toHaveAttribute("aria-expanded","false");
    for(const again of [false,true]){if(again)await reload();await expect(rows.compaction).toHaveText("Compacted the thread's context: 82% full before, 11% after")}
  });
});

for(const version of [1,2])test(`CONV-COMPACT-01 g: an OpenCode ${version} turn that OpenCode compacts by itself has its divider where that happened, completed by the next step's reading, and none of the summary in the reply`,async({page})=>{
  const go=Promise.withResolvers(),tokens=(input,read=0)=>({input,output:10,reasoning:0,cache:{read,write:0}});
  const one=async({sessionID,emit,part})=>{
    const of=(messageID,value)=>emit({type:"message.part.updated",properties:{sessionID,part:{id:"prt_"+randomUUID(),sessionID,messageID,...value}}}),message=info=>emit({type:"message.updated",properties:{sessionID,info:{sessionID,...info}}});
    part({type:"text",text:"I read it all."});part({type:"step-finish",tokens:tokens(4_000,FULL-4_000),cost:0});message({id:"msg_c1",role:"user"});of("msg_c1",{type:"compaction",auto:true});
    message({id:"msg_c2",role:"assistant",mode:"compaction",summary:true});of("msg_c2",{type:"text",text:"The summary of it all."});emit({type:"session.compacted",properties:{sessionID}});await go.promise;part({type:"step-finish",tokens:tokens(LEFT),cost:0});return {text:"Done.",tokens:tokens(LEFT)};
  };
  const two=async({sessionID,emit,reply})=>{
    const step=(held,total)=>{emit({type:"session.step.ended",data:{sessionID,assistantMessageID:"msg_a1",finish:"stop",cost:0,tokens:held}});emit({type:"session.usage.updated",data:{sessionID,cost:0,tokens:tokens(total)}})},text=(ordinal,delta)=>emit({type:"session.text.delta",data:{sessionID,assistantMessageID:"msg_a1",ordinal,delta}});
    text(0,"I read it all.");step(tokens(4_000,FULL-4_000),900_000);emit({type:"session.compaction.started",data:{sessionID,reason:"auto",recent:""}});emit({type:"session.compaction.ended",data:{sessionID,reason:"auto",text:"The summary of it all.",recent:"",cost:0,tokens:tokens(FULL)}});
    await go.promise;step(tokens(LEFT),1_100_000);text(1,"Done.");reply("I read it all.Done.","msg_a1");emit({type:"session.execution.succeeded",data:{sessionID}});
  };
  await onHarness(page,"opencode",{version,onPrompt:version===1?one:two},async({thread,open,say,ended,reload,unfold,rows})=>{
    await open(thread());await say("Read it all");await expect(rows.compaction).toHaveText("Compacted the thread's context: 82% full before");go.resolve();await ended("finished");
    for(const again of [false,true]){
      if(again)await reload();
      await unfold();await expect(rows.compaction).toHaveText("Compacted the thread's context: 82% full before, 11% after");await expect(rows.compaction).toHaveCount(1);await expect(rows.text).toHaveText(["I read it all.","Done."]);
    }
  });
});

test("CONV-COMPACT-01 h: the person's Compact says how full the context was, also after a reload, and what is left once the next message's request has been read",async({page})=>{
  await onHarness(page,"opencode",{server:{routes:{"POST /session/ses_main/summarize":({json})=>json(200,true)}},onPrompt:async({part,body})=>{const tokens={input:/again/.test(JSON.stringify(body.parts))?20_000:160_000,output:10,reasoning:0,cache:{read:0,write:0}};part({type:"step-finish",tokens,cost:0});return {text:"Done.",tokens}}},async({thread,open,say,ended,reload,rows})=>{
    await open(thread());await say("Read it all");await ended("finished");await expect(hook(page,"composer.context")).toHaveAttribute("data-tb-share","80");await hook(page,"composer.context").click();
    for(const again of [false,true]){if(again)await reload();await expect(rows.compaction).toHaveText("Compacted the thread's context: 80% full before")}
    await say("Once again");await ended("finished");
    for(const again of [false,true]){if(again)await reload();await expect(rows.compaction).toHaveCount(1);await expect(rows.compaction).toHaveText("Compacted the thread's context: 80% full before, 10% after")}
  });
});

test("CONV-CHOICE-01 a: a line before the message that went to another model at another Thinking level says so, and one before the message that went back to the model's own, from the press of Send and after a reload",async({page})=>{
  const models=[["claude-test","Review model"],["claude-opus-5-5","Claude Opus 5.5"]].map(([id,name])=>({id,name,provider:"claude",reasoningEfforts:["low","high"]})),catalog={agentRuntime:"claude",ready:true,models:models.map(row=>row.id),metadata:{agentRuntime:"claude",provider:"claude",models}},go=[Promise.withResolvers(),Promise.withResolvers()];
  await onHarness(page,"claude",{services:{models:()=>catalog},route:at=>at.route(/\/api\/models\?.*harness=claude/,found=>found.fulfill({status:200,contentType:"application/json",body:JSON.stringify(catalog)})),turn:async({message,index,emit})=>{
    if(index===1)await go[0].promise;emit({type:"assistant",uuid:randomUUID(),parent_tool_use_id:null,message:{id:"msg-"+index,content:[{type:"text",text:"Checked."}]}});emit(claudeResult(message));
  }},async({thread,open,say,ended,reload,rows})=>{
    const line=hook(page,"conv.choice"),pick=async(picker,name,value)=>{await hook(page,`composer.${picker}`).click();await page.locator(`[data-tb="composer.${picker}.option"][data-tb-${name}="${value}"]`).click()},order=()=>page.locator('[data-tb="conv.choice"],[data-tb="turn.item"][data-tb-kind="userMessage"]').evaluateAll(found=>found.map(row=>row.dataset.tb==="conv.choice"?"line":"message"));
    await open(thread());await say("Check the parser");await ended("finished");await expect(line).toHaveCount(0);
    await pick("model","model","claude-opus-5-5");await pick("thinking","level","high");await say("Check it again");await expect(line).toHaveText("From here on: Claude Opus 5.5, Thinking High");go[0].resolve();await expect(rows.line).toHaveCount(2);await ended("finished");
    await pick("thinking","level","");await say("And once more");await expect(line.last()).toHaveText("From here on: Thinking Default");await expect(rows.messages.last()).toHaveText("And once more");await ended("finished");
    await reload();await expect(line).toHaveText([/^From here on: (?:Claude Opus 5\.5|claude-opus-5-5), Thinking High$/,"From here on: Thinking Default"]);expect(await order()).toEqual(["message","line","message","line","message"]);
  });
});

test("CONV-LIVE-02 i: while a Claude Code turn has nothing open but the helpers it started, its live line says for how many it waits, as they come back one by one",async({page})=>{
  const back=[Promise.withResolvers(),Promise.withResolvers()];
  await onHarness(page,"claude",{turn:async({message,emit})=>{
    const start=(id,description)=>emit({type:"assistant",uuid:randomUUID(),parent_tool_use_id:null,message:{id:"msg-"+id,content:[{type:"tool_use",id,name:"Task",input:{description,prompt:"Read it.",subagent_type:"general-purpose"}}]}}),end=(id,text)=>emit({type:"user",parent_tool_use_id:null,message:{role:"user",content:[{type:"tool_result",tool_use_id:id,content:text}]}});
    start("h1","Read the parser");start("h2","Read the lexer");await back[0].promise;end("h1","It counts from one.");await back[1].promise;end("h2","So does it.");claudeSays(emit,"Both count from one.");emit(claudeResult(message));
  }},async({thread,open,say,ended,rows})=>{
    await open(thread());await say("Read both");await expect(rows.live).toContainText("Waiting for 2 helpers");await expect(rows.step("Helper: Read the parser")).toHaveCount(1);
    back[0].resolve();await expect(rows.live).toContainText("Waiting for 1 helper");back[1].resolve();await ended("finished");await expect(rows.live).toHaveCount(0);
  });
});

test("CONV-STEP-02, LEDGER-CONV-171: a Claude Code helper's step opens to its report, from its own result or from its text, with where it worked, and nothing of what Claude Code adds for the model",async({page})=>{
  await onHarness(page,"claude",{turn:async({message,emit})=>{
    const start=(id,description)=>emit({type:"assistant",uuid:randomUUID(),parent_tool_use_id:null,message:{id:"msg-"+id,content:[{type:"tool_use",id,name:"Task",input:{description,prompt:"Read it.",subagent_type:"general-purpose"}}]}}),end=(id,text,result)=>emit({type:"user",parent_tool_use_id:null,message:{role:"user",content:[{type:"tool_result",tool_use_id:id,content:[{type:"text",text}]}]},...(result?{tool_use_result:result}:{})});
    start("h1","Read the parser");end("h1","[Subagent hand-back] Done. The report follows:\n  The parser counts from one.",{status:"completed",content:[{type:"text",text:"The parser counts from one."}],worktreePath:"/work/parser-fix"});
    start("h2","Read the lexer");end("h2","<tools-used-before-summary>Read, Grep</tools-used-before-summary>\n[Subagent hand-back] The agent finished. The report follows:\n  The lexer counts from zero.\nagentId: a7 (use SendMessage with to: 'a7' to go on)\n<usage>total_tokens: 812</usage>");
    claudeSays(emit,"They differ.");emit(claudeResult(message));
  }},async({thread,open,say,ended,unfold,rows})=>{
    await open(thread());await say("Read both");await ended("finished");await unfold();
    for(const [task,report] of [["Read the parser","The parser counts from one.\nworktreePath: /work/parser-fix"],["Read the lexer","The lexer counts from zero."]]){
      const step=rows.step(`Helper: ${task}`);await hook(step,"step.toggle").click();expect(await hook(step,"step.output").evaluate(node=>node.textContent)).toBe(report);await expect(hook(step,"step.body")).not.toContainText(/hand-back|SendMessage|total_tokens|tools-used/);
    }
  });
});
