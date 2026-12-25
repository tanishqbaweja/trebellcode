// What the first turn of a Claude Code conversation counts when it goes on in a new process (docs/ui-spec/10-usage.md USAGE-COUNT-01, P-182). The
// totals of a result run on through a process, and Claude Code can open a conversation again at the totals it had, or at nothing. Each test
// plays both. A scripted SDK stands in for Claude Code: nothing is started or signed in, and no model is asked.
import test from "node:test";
import assert from "node:assert/strict";
import { publicPrice } from "../src/model-prices.mjs";
import { ClaudeAgentSession, claudeTurnUsageRows } from "../src/claude-agent-session.mjs";
import { turnCost } from "../src/turn-cost.mjs";
import { harnessWorld } from "./fixtures/harness-world.mjs";
import { claudeResult, scriptedClaudeSdk } from "./fixtures/scripted-claude-sdk.mjs";

const OPUS="claude-opus-5-5",HAIKU="claude-haiku-5-5",ID="aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",LONG={timeout:60_000};
const sums=(inputTokens,cacheCreationInputTokens,cacheReadInputTokens,outputTokens,costUSD)=>({inputTokens,cacheCreationInputTokens,cacheReadInputTokens,outputTokens,costUSD});
const near=(actual,expected,label)=>assert.ok(Math.abs(actual-expected)<1e-9,`${label}: ${actual} is not ${expected}`);
const tokensOf=rows=>rows.reduce((sum,{usage})=>sum+usage.totalTokens,0),costOf=rows=>rows.every(({cost})=>cost!==null)?rows.reduce((sum,{cost})=>sum+cost.amount,0):null;
/** The requests of a turn's own as the stream tells them, then its result with the process's running totals. */
function plays({emit,message},requests,models,cost){
  requests.forEach(([input,written,read,output,model=OPUS],index)=>{
    emit({type:"stream_event",parent_tool_use_id:null,event:{type:"message_start",message:{id:`${message.uuid}-${index}`,model,usage:{input_tokens:input,cache_creation_input_tokens:written,cache_read_input_tokens:read,output_tokens:1}}}});
    emit({type:"stream_event",parent_tool_use_id:null,event:{type:"message_delta",usage:{output_tokens:output}}});
  });
  const last=requests.at(-1)??[0,0,0,0];
  emit(claudeResult(message,{total_cost_usd:cost,modelUsage:models,usage:{input_tokens:last[0],cache_creation_input_tokens:last[1],cache_read_input_tokens:last[2],output_tokens:last[3]}}));
}
/** A thread that goes on with a conversation, and what the turns of its new process came to. */
async function reopened(turns,totals,{begins=false,fork=null}={}){
  const {sdk,calls}=scriptedClaudeSdk({turn:frame=>plays(frame,...turns.shift())}),told=[];sdk.getSessionInfo=async()=>({sessionId:ID});
  const claude=new ClaudeAgentSession({cwd:"/repo",sdk,onUpdate:({update})=>{if(update.sessionUpdate==="claude_totals")told.push(update.totals)},persistedTurns:!begins,totals,...(fork?{forkFromSessionId:fork}:{})});
  await claude.start(begins?{}:{providerSessionId:ID});
  const prompt=async()=>{const result=await claude.prompt([{type:"text",text:"Go on"}]);return result.usageRows??claudeTurnUsageRows(result.usageByModel,result.raw.total_cost_usd)};
  return {claude,prompt,told,calls};
}
// 120,000 tokens for $1.10, as the thread kept them.
const KEPT={sessionId:ID,costUSD:1.1,models:{[OPUS]:sums(6100,12_000,98_000,3900,1.1)}},OWN=[[500,1000,9500,500]];

test("USAGE-COUNT-01 d, P-182: the first turn of a reopened conversation counts itself alone, whether Claude Code goes on from the totals it had or begins at nothing",async()=>{
  const goesOn=await reopened([[OWN,{[OPUS]:sums(6700,13_000,107_800,4500,1.21)},1.21]],KEPT),rows=await goesOn.prompt();
  assert.equal(tokensOf(rows),12_000);near(costOf(rows),.11,"the turn's own cost");
  assert.deepEqual(goesOn.told,[{sessionId:ID,costUSD:1.21,models:{[OPUS]:sums(6700,13_000,107_800,4500,1.21)}}],"kept for the next process");await goesOn.claude.close();
  const anew=await reopened([[OWN,{[OPUS]:sums(600,1000,9800,600,.11)},.11]],KEPT),fresh=await anew.prompt();
  assert.equal(tokensOf(fresh),12_000);near(costOf(fresh),.11,"the same turn from nothing");assert.equal(anew.told[0].costUSD,.11);await anew.claude.close();
});

test("USAGE-COUNT-01 e, P-182: totals that did not grow by what the turn itself asked began at nothing",async()=>{
  const small={sessionId:ID,costUSD:.05,models:{[OPUS]:sums(4000,0,0,1000,.05)}},one=await reopened([[[[30_000,0,0,8000]],{[OPUS]:sums(31_000,0,0,9000,.4)},.4]],small),rows=await one.prompt();
  assert.equal(tokensOf(rows),40_000);near(costOf(rows),.4,"all of it");await one.claude.close();
});

test("USAGE-COUNT-01 b and d: a reopened conversation's subagents count by their own model, and the turns after its first by what the totals grew",async()=>{
  const kept={...KEPT,models:{...KEPT.models,[HAIKU]:sums(900,0,0,100,.002)}};
  const one=await reopened([[OWN,{[OPUS]:sums(6700,13_000,107_800,4500,1.21),[HAIKU]:sums(1700,0,0,300,.004)},1.214],[OWN,{[OPUS]:sums(7300,14_000,117_600,5100,1.32),[HAIKU]:sums(1700,0,0,300,.004)},1.324]],{...kept,costUSD:1.102});
  const rows=await one.prompt();assert.deepEqual(rows.map(({model,usage})=>[model,usage.totalTokens]),[[OPUS,12_000],[HAIKU,1000]]);near(costOf(rows),.112,"both");
  const second=await one.prompt();assert.deepEqual(second.map(({model,usage})=>[model,usage.totalTokens]),[[OPUS,12_000]]);near(costOf(second),.11,"the second");await one.claude.close();
});

test("USAGE-COUNT-01 f, P-182: with nothing kept of a conversation, one brought in, a fork or one that went on in a terminal, the first turn counts its own requests at their model's price, and the next by the totals",async()=>{
  // 300,000 tokens for $3.00 stand behind it, of which nothing says that they are there.
  const grown={[OPUS]:sums(200_500,41_000,59_500,10_500,3.02)},after={[OPUS]:sums(201_000,42_000,69_000,11_000,3.04)};
  for(const [label,totals,more] of [["a chat that was brought in",null,{}],["another conversation's totals",{...KEPT,sessionId:"bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb"},{}],["a fork",KEPT,{begins:true,fork:ID}]]){
    const one=await reopened([[OWN,grown,3.02],[OWN,after,3.04]],totals,more),rows=await one.prompt();
    assert.deepEqual(rows,[{model:OPUS,cost:null,usage:{totalTokens:11_500,inputTokens:500,cachedInputTokens:9500,cacheWriteInputTokens:1000,outputTokens:500,reasoningOutputTokens:0}}],label);
    const price=publicPrice(OPUS),cost=turnCost({runtime:"claude",provider:"claude-default",at:Date.now(),...rows[0]});
    near(cost.amount,(500*price.newInput+1000*price.storing+9500*price.stored+500*price.output)/1e6,label);assert.equal(cost.about,true);
    const second=await one.prompt();assert.equal(tokensOf(second),11_500,label);near(costOf(second),.02,label);await one.claude.close();
  }
});

test("USAGE-COUNT-01 f: the first turn of a new conversation counts the whole of its result, its subagents' part too",async()=>{
  const one=await reopened([[OWN,{[OPUS]:sums(500,1000,9500,500,.02),[HAIKU]:sums(1000,0,0,100,.001)},.021]],null,{begins:true}),rows=await one.prompt();
  assert.deepEqual(rows.map(({model,usage})=>[model,usage.totalTokens]),[[OPUS,11_500],[HAIKU,1100]]);near(costOf(rows),.021,"named by Claude Code");await one.claude.close();
});

test("USAGE-COUNT-01, P-182: a thread keeps its conversation's totals over the end of its process, and lets them go once it went on in a terminal",LONG,async t=>{
  const turns=[[OWN,{[OPUS]:sums(500,1000,9500,500,.02)},.02],[OWN,{[OPUS]:sums(1000,2000,19_000,1000,.04)},.04]];
  const w=await harnessWorld(t,"claude",{turn:frame=>plays(frame,...turns.shift())}),window=await w.open(),{threadId,turnId}=await w.send(window,w.draft("one",w.project));await w.ended(window,turnId);
  assert.deepEqual([w.state.claudeTotals(threadId).costUSD,w.state.claudeTotals(threadId).models[OPUS]],[.02,sums(500,1000,9500,500,.02)]);
  // The process ends with its session, and the next one opens the conversation, which Claude Code has, at the totals it had.
  w.stand.relay.claudeSdk.getSessionInfo=async()=>({sessionId:w.store.get(threadId).providerSessionId});await w.relay.relay.closeRuntimeSessions("claude",{everywhere:true});
  const second=await w.send(window,w.draft("two",{threadId}));await w.ended(window,second.turnId);
  const records=w.state.usage({days:1}).records.filter(record=>record.threadId===threadId);assert.deepEqual(records.map(({usage,cost})=>[usage.totalTokens,cost&&Math.round(cost.amount*1000)]),[[11_500,20],[11_500,20]]);
  assert.equal(w.state.claudeTotals(threadId).costUSD,.04);
  assert.equal(JSON.stringify(w.store.get(threadId)).includes("claudeTotals"),false,"a note of the server's own, which no window reads");
  w.state.keepClaudeTotals(threadId,null);assert.equal(w.state.claudeTotals(threadId),null);
});
