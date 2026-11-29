import { test,expect } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { routeClaudeApp,startClaudeRelay } from "./claude-relay-harness.js";

// The Usage page's records of Claude Code turns as a person reads them, on the real relay with Claude Code's SDK scripted and the
// records the relay keeps. A turn that fails before a request of its own (Claude compacted on its own, then its request failed)
// counts only what it cost itself, never the tokens of the turn before it again, which the composer's meter still shows until the
// turn's first request.
const auditDir=fileURLToPath(new URL("../../visual-audit/",import.meta.url));mkdirSync(auditDir,{recursive:true});

async function openThread(page,title){
  const row=page.locator(".thread-row").filter({has:page.locator(`.thread-main[title="${title}"]`)});
  await expect(row).toBeVisible({timeout:15_000});await row.locator(".thread-main").click();await expect(row).toHaveClass(/active/);
}
async function send(page,text){await page.getByTestId("composer").click();await page.keyboard.type(text,{delay:5});await page.getByTestId("send").click()}
const json=(route,value)=>route.fulfill({status:200,contentType:"application/json",body:JSON.stringify(value)});
const status=(fields={})=>({type:"system",subtype:"status",session_id:"s",uuid:randomUUID(),...fields});

test("a Claude turn that fails after Claude compacted on its own counts only its own cost on the Usage page, not the turn before's tokens again",async({page})=>{
  test.setTimeout(90_000);
  await page.setViewportSize({width:1280,height:800});
  const harness=await startClaudeRelay({turn:async({message,index,emit})=>{
    if(index===0){
      // 124,030 tokens and $0.12: 1,200 input, 2,800 cache writes, 120,000 cache reads and 30 output.
      emit({type:"stream_event",parent_tool_use_id:null,event:{type:"message_start",message:{id:"msg-usage-1",usage:{input_tokens:1200,cache_creation_input_tokens:2800,cache_read_input_tokens:120_000,output_tokens:1}}}});
      emit({type:"assistant",uuid:randomUUID(),parent_tool_use_id:null,message:{id:"msg-usage-1",content:[{type:"text",text:"The repository has three packages."}]}});
      emit({type:"result",subtype:"success",is_error:false,result:"The repository has three packages.",user_message_uuid:message.uuid,total_cost_usd:0.12,usage:{input_tokens:1200,cache_creation_input_tokens:2800,cache_read_input_tokens:120_000,output_tokens:30}});
      return;
    }
    // Claude compacts on its own as the turn starts ($0.03 of its own), and the request after it fails: Claude's API is overloaded.
    emit(status({status:"compacting"}));emit(status({status:null,compact_result:"success"}));
    emit({type:"system",subtype:"compact_boundary",compact_metadata:{trigger:"auto",pre_tokens:150_000,post_tokens:30_000},session_id:"s",uuid:randomUUID()});
    emit({type:"result",subtype:"success",is_error:true,terminal_reason:"api_error",api_error_status:529,result:"API Error: 529 Overloaded",user_message_uuid:message.uuid,total_cost_usd:0.15,usage:{input_tokens:0,cache_creation_input_tokens:0,cache_read_input_tokens:0,output_tokens:0}});
  }});
  try{
    harness.seedThread("Repository summary",{permissionProfile:"supervised"});
    await routeClaudeApp(page,harness,{permissionMode:"supervised"});
    // The Usage page reads the records the relay kept, as gui-server.mjs answers /api/usage from its state.
    await page.route(/\/api\/usage(?:\?.*)?$/,route=>{
      const url=new URL(route.request().url()),environmentIds=url.searchParams.getAll("environmentId");
      return json(route,harness.state.usage({days:Number(url.searchParams.get("days")||30),limit:Number(url.searchParams.get("limit")||1000),environmentIds:environmentIds.length?environmentIds.map(value=>!value||value==="local"?null:value):undefined}));
    });
    await page.route(/\/api\/environments$/,route=>json(route,{profiles:[],activeEnvironmentId:null,activeEnvironment:null}));
    await page.route(/\/api\/agent-runtime-usage(?:\?.*)?$/,route=>json(route,{runtime:"claude",instanceId:"claude-default",environmentId:null,checkedAt:new Date().toISOString(),windows:[]}));
    await page.goto("/");await openThread(page,"Repository summary");
    const stop=page.getByRole("button",{name:"Stop",exact:true});
    await send(page,"Summarize the repository");
    await expect(page.getByText("The repository has three packages.",{exact:true})).toBeVisible({timeout:15_000});
    await expect(stop).toHaveCount(0,{timeout:15_000});
    await send(page,"Go on");
    await expect(stop).toHaveCount(0,{timeout:15_000});
    await expect(page.locator(".agent-block .tool-event.kind-error").filter({hasText:"529"})).toBeVisible({timeout:15_000});

    await page.getByRole("button",{name:"Usage",exact:true}).click();
    await expect(page.getByRole("heading",{name:"Usage",level:2})).toBeVisible();
    const rows=page.locator(".usage-recent .usage-table > div:not(.usage-table-head)"),cells=row=>row.locator("span");
    await expect(rows).toHaveCount(2,{timeout:15_000});
    // The failed turn: what its compaction cost, and none of the turn before's tokens.
    const failed=rows.filter({hasText:"$0.0300"}),answered=rows.filter({hasText:"$0.1200"});
    await expect(cells(failed).nth(4)).toHaveText("0");
    await expect(cells(answered).nth(4)).toHaveText("124K");
    // The totals count the turn before's tokens once.
    const total=page.locator(".usage-summary > div").first();
    await expect(total.locator("strong")).toHaveText("124K");await expect(total.locator("small")).toHaveText("2 recorded turns");
    await expect(page.locator(".usage-summary > div").nth(3).locator("strong")).toHaveText("$0.1500");
    for(const mode of ["dark","light"]){
      if(mode==="light"){await page.locator("[data-testid=appearance-toggle]:visible").first().click();await expect(page.locator("html")).toHaveAttribute("data-mode","light")}
      await page.locator(".usage-recent").scrollIntoViewIfNeeded();
      await page.screenshot({animations:"disabled",path:`${auditDir}claude-usage-after-compaction-failure-${mode}-1280x800.png`});
    }
  }finally{await harness.close()}
});

// A Claude turn whose subagent ran on Haiku: Claude Code's result counts only the main loop's Opus tokens, while its per-model totals
// count both models. Recent turns shows the turn as one row that lists both models, the one it used most first, with what each used and
// cost on hover and what the turn used and cost in all, and the Models card lists both.
test("a Claude turn whose subagent ran on another model shows each model's tokens and cost on the Usage page",async({page})=>{
  test.setTimeout(90_000);
  await page.setViewportSize({width:1280,height:800});
  const totals=(input,output,cost)=>({inputTokens:input,outputTokens:output,cacheReadInputTokens:0,cacheCreationInputTokens:0,webSearchRequests:0,costUSD:cost,contextWindow:200_000,maxOutputTokens:32_000});
  const harness=await startClaudeRelay({turn:async({message,emit})=>{
    emit({type:"assistant",uuid:randomUUID(),parent_tool_use_id:null,message:{id:"msg-subagent-1",content:[{type:"text",text:"The subagent counted three packages."}]}});
    emit({type:"result",subtype:"success",is_error:false,result:"The subagent counted three packages.",user_message_uuid:message.uuid,total_cost_usd:0.0525,usage:{input_tokens:12_000,output_tokens:400},
      modelUsage:{"claude-opus-5-5":totals(12_000,400,0.05),"claude-haiku-5-5":totals(48_000,1_500,0.0025)}});
  }});
  try{
    harness.seedThread("Package count",{permissionProfile:"supervised"});
    await routeClaudeApp(page,harness,{permissionMode:"supervised"});
    await page.route(/\/api\/usage(?:\?.*)?$/,route=>{
      const url=new URL(route.request().url());
      return json(route,harness.state.usage({days:Number(url.searchParams.get("days")||30),limit:Number(url.searchParams.get("limit")||1000)}));
    });
    await page.route(/\/api\/environments$/,route=>json(route,{profiles:[],activeEnvironmentId:null,activeEnvironment:null}));
    await page.route(/\/api\/agent-runtime-usage(?:\?.*)?$/,route=>json(route,{runtime:"claude",instanceId:"claude-default",environmentId:null,checkedAt:new Date().toISOString(),windows:[]}));
    await page.goto("/");await openThread(page,"Package count");
    await send(page,"Have a subagent count the packages");
    await expect(page.getByText("The subagent counted three packages.",{exact:true})).toBeVisible({timeout:15_000});
    await expect(page.getByRole("button",{name:"Stop",exact:true})).toHaveCount(0,{timeout:15_000});

    await page.getByRole("button",{name:"Usage",exact:true}).click();
    await expect(page.getByRole("heading",{name:"Usage",level:2})).toBeVisible();
    const rows=page.locator(".usage-recent .usage-table > div:not(.usage-table-head)"),cells=rows.first().locator("span");
    await expect(rows).toHaveCount(1,{timeout:15_000});
    await expect(cells.nth(3)).toHaveText("claude-opus-5-5, claude-haiku-5-5");
    await expect(cells.nth(3)).toHaveAttribute("title","claude-opus-5-5: 12.4K tokens · $0.0500\nclaude-haiku-5-5: 49.5K tokens · $0.0025");
    await expect(cells.nth(4)).toHaveText("61.9K");await expect(cells.nth(5)).toHaveText("$0.0525");
    await expect(page.locator(".usage-recent .capability-card-head em"),"the card counts turns").toHaveText("1");
    // The subagent's tokens count in the total, which the main loop's own usage left out, and the cost is the turn's whole: one turn,
    // whatever the number of its models.
    await expect(page.locator(".usage-summary > div").first().locator("strong")).toHaveText("61.9K");
    await expect(page.locator(".usage-summary > div").first().locator("small")).toHaveText("1 recorded turn");
    await expect(page.locator(".usage-summary > div").nth(3).locator("strong")).toHaveText("$0.0525");
    const models=page.locator(".usage-models > div");
    await expect(models).toHaveCount(2);
    await expect(models.locator("strong")).toHaveText(["claude-haiku-5-5","claude-opus-5-5"]);
    await expect(models.locator("small")).toHaveText(["Claude Code · 1 turn","Claude Code · 1 turn"]);
    for(const mode of ["dark","light"]){
      if(mode==="light"){await page.locator("[data-testid=appearance-toggle]:visible").first().click();await expect(page.locator("html")).toHaveAttribute("data-mode","light")}
      await page.locator(".usage-recent").scrollIntoViewIfNeeded();
      await page.screenshot({animations:"disabled",path:`${auditDir}claude-usage-subagent-models-${mode}-1280x800.png`});
    }
  }finally{await harness.close()}
});

// Recent turns has a row for each turn, newest first, however many models it used: a turn's records go together by their thread and
// turn, the model of its own record first, and a record that names no turn is a turn of its own. A row reads its newest record's time,
// its cost is estimated when any model's is and none only when no model has one, and the card lists the newest 100 turns, as its count
// says, while the totals count every turn.
test("Recent turns shows each turn once with its models, its cost estimated when any model's is, and only the newest 100 turns",async({page,request})=>{
  test.setTimeout(60_000);
  await page.setViewportSize({width:1280,height:800});
  // The mock server keeps settings between tests: the page opens as a fresh one does.
  await request.post("/api/settings",{data:{onboardingComplete:true,appearance:"dark",appearanceMode:"dark",environmentThemeSelections:{},panelAnimationMs:0,agentRuntime:"codex",modelProvider:"openai"}});
  const at=Date.now()-60_000,usage=(input,output)=>({totalTokens:input+output,inputTokens:input,cachedInputTokens:0,cacheWriteInputTokens:0,outputTokens:output,reasoningOutputTokens:0});
  const claude=(turnId,model,minutesAgo,tokens,cost,own=false)=>({id:own?`claude:thread-1:${turnId}`:`claude:thread-1:${turnId}:${model}`,runtime:"claude",provider:"claude-default",model,environmentId:null,threadId:"thread-1",turnId,at:at-minutesAgo*60_000,usage:usage(...tokens),cost});
  const records=[
    // The subagent's record, a minute after the turn's own: Haiku has a price saved in Settings, which estimates its cost.
    claude("turn-2","claude-haiku-5-5",0,[20_000,1_000],null),
    claude("turn-2","claude-opus-5-5",1,[10_000,500],{amount:0.05,currency:"USD"},true),
    // Neither model of this turn has a cost.
    claude("turn-1","claude-sonnet-5-5",2,[3_000,200],null,true),
    claude("turn-1","claude-sonnet-4-5",2,[1_000,100],null),
    {id:"usage-no-turn",runtime:"codex",provider:"openai",model:"test/coding-fast",environmentId:null,at:at-3*60_000,usage:usage(1_200,300),cost:{amount:0.0123,currency:"USD"}},
    // 100 older Codex turns, of one model each.
    ...Array.from({length:100},(_,index)=>({id:`codex:thread-2:turn-${index}`,runtime:"codex",provider:"openai",model:"test/coding-fast",environmentId:null,threadId:"thread-2",turnId:`turn-${index}`,at:at-(10+index)*60_000,usage:usage(100,10),cost:null})),
  ];
  await page.route(/\/api\/state$/,async route=>{const response=await route.fetch(),state=await response.json();await route.fulfill({response,json:{...state,settings:{...state.settings,customModels:[{id:"claude-haiku-5-5",runtime:"claude",inputPrice:1,outputPrice:5}]}}})});
  await page.route(/\/api\/usage(?:\?.*)?$/,route=>json(route,{records,total:{},models:{},runtimes:{},daily:{},storedTurns:records.length}));
  await page.goto("/");await page.getByRole("button",{name:"Usage",exact:true}).click();
  await expect(page.getByRole("heading",{name:"Usage",level:2})).toBeVisible();
  const rows=page.locator(".usage-recent .usage-table > div:not(.usage-table-head)"),cells=index=>rows.nth(index).locator("span");
  await expect(rows).toHaveCount(100,{timeout:15_000});
  await expect(page.locator(".usage-recent .capability-card-head em")).toHaveText("100");
  await expect(page.locator(".usage-summary > div").first().locator("small")).toHaveText("103 recorded turns");
  const time=async minutesAgo=>page.evaluate(value=>new Date(value).toLocaleString(),at-minutesAgo*60_000);
  await expect(cells(0).nth(0)).toHaveAttribute("title",await time(0));
  await expect(cells(0).nth(2)).toHaveText("Claude Code");
  await expect(cells(0).nth(3)).toHaveText("claude-opus-5-5, claude-haiku-5-5");
  await expect(cells(0).nth(3)).toHaveAttribute("title","claude-opus-5-5: 10.5K tokens · $0.0500\nclaude-haiku-5-5: 21.0K tokens · ≈$0.0250");
  await expect(cells(0).nth(4)).toHaveText("31.5K");await expect(cells(0).nth(5)).toHaveText("≈$0.0750");
  await expect(cells(1).nth(3)).toHaveText("claude-sonnet-5-5, claude-sonnet-4-5");
  await expect(cells(1).nth(4)).toHaveText("4.3K");await expect(cells(1).nth(5)).toHaveText("—");
  await expect(cells(2).nth(2)).toHaveText("Codex");await expect(cells(2).nth(3)).toHaveText("test/coding-fast");await expect(cells(2).nth(5)).toHaveText("$0.0123");
  // The last row is the 97th older turn: the three after it are past the newest 100.
  await expect(cells(99).nth(0)).toHaveAttribute("title",await time(106));
  await page.locator(".usage-recent").scrollIntoViewIfNeeded();
  await page.screenshot({animations:"disabled",path:`${auditDir}usage-recent-turns-grouped-1280x800.png`});
});
