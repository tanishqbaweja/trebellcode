import { test,expect } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { claudeReply,routeClaudeApp,startClaudeRelay } from "./claude-relay-harness.js";

// Claude Code's models as a person reads them in the sidebar and on Usage (tour CL-A1-F-9, CL-A1-F-10), on the real relay with Claude
// Code's SDK scripted: a row names the model the picker named ("Haiku", "Default"), then the model that ran once Claude Code said
// (claude-haiku-5-5), never Claude Code's own short names; Usage names the model as the picker does and says Claude Code reports no
// reasoning figure of its own, where it said "0 reasoning".
const auditDir=fileURLToPath(new URL("../../visual-audit/",import.meta.url));mkdirSync(auditDir,{recursive:true});
const json=(route,value)=>route.fulfill({status:200,contentType:"application/json",body:JSON.stringify(value)});
// The picker's names for Claude Code's models, as its session's setup keeps them for the thread.
const PICKER=[{modelId:"default",name:"Default (recommended)"},{modelId:"opus",name:"Opus"},{modelId:"sonnet",name:"Sonnet"},{modelId:"haiku",name:"Haiku"}];

test("the sidebar and Usage name Claude Code's models as its picker does, then by the model that ran, and Usage says reasoning is not reported separately",async({page})=>{
  test.setTimeout(90_000);
  await page.setViewportSize({width:1280,height:800});
  const harness=await startClaudeRelay({
    control:{init:()=>({model:"claude-haiku-5-5"})},
    turn:async({message,emit})=>{
      // Claude Code's result: 1,200 input tokens and 450 output, its thinking among them with no figure of its own.
      emit({type:"assistant",uuid:randomUUID(),parent_tool_use_id:null,message:{id:"msg-"+randomUUID(),content:[{type:"text",text:"Three packages."}]}});
      emit({type:"result",subtype:"success",is_error:false,result:"Three packages.",user_message_uuid:message.uuid,total_cost_usd:0.002,usage:{input_tokens:1200,output_tokens:450}});
    },
  });
  try{
    for(const [name,model] of [["Haiku notes","haiku"],["Default plan","default"]]){
      const thread=harness.threadStore.create({runtime:"claude",cwd:harness.repo,providerSessionId:randomUUID(),model,name,preview:name,providerMeta:{runtimeInstanceId:"claude-default",permissionProfile:"supervised",projectless:false,environmentId:null,setup:{sessionId:"s",models:{currentModelId:model,availableModels:PICKER}}}});
      harness.threads.push(thread);
    }
    await routeClaudeApp(page,harness,{permissionMode:"supervised"});
    // Claude Code's own list in the composer's picker, so a thread on Haiku sends on Haiku.
    await page.route(/\/api\/models(?:\?.*)?$/,route=>json(route,{agentRuntime:"claude",ready:true,models:PICKER.map(row=>row.modelId),defaultModel:"default",metadata:{models:PICKER.map(row=>({id:row.modelId,name:row.name,provider:"claude",agent:"Claude Code"}))},error:null}));
    await page.route(/\/api\/usage(?:\?.*)?$/,route=>{
      const url=new URL(route.request().url());
      return json(route,harness.state.usage({days:Number(url.searchParams.get("days")||30),limit:Number(url.searchParams.get("limit")||1000)}));
    });
    await page.route(/\/api\/environments$/,route=>json(route,{profiles:[],activeEnvironmentId:null,activeEnvironment:null}));
    await page.route(/\/api\/agent-runtime-usage(?:\?.*)?$/,route=>json(route,{runtime:"claude",instanceId:"claude-default",environmentId:null,checkedAt:new Date().toISOString(),windows:[]}));
    await page.goto("/");
    const row=title=>page.locator(".thread-row").filter({has:page.locator(`.thread-main[title="${title}"]`)});
    const line=title=>row(title).locator(".thread-main > div > span");
    // Before any turn: the picker's names, not haiku and default.
    await expect(line("Haiku notes")).toHaveText(/^Haiku · /,{timeout:15_000});
    await expect(line("Default plan")).toHaveText(/^Default · /);
    for(const mode of ["dark","light"]){
      if(mode==="light"){await page.locator("[data-testid=appearance-toggle]:visible").first().click();await expect(page.locator("html")).toHaveAttribute("data-mode","light")}
      await page.locator(".thread-sections").screenshot({animations:"disabled",path:`${auditDir}claude-sidebar-model-names-${mode}-1280x800.png`});
    }
    await page.locator("[data-testid=appearance-toggle]:visible").first().click();await expect(page.locator("html")).toHaveAttribute("data-mode","dark");
    // A turn on Haiku: the row then names the model that ran.
    await row("Haiku notes").locator(".thread-main").click();await expect(row("Haiku notes")).toHaveClass(/active/);
    await page.getByTestId("composer").click();await page.keyboard.type("How many packages?",{delay:5});await page.getByTestId("send").click();
    await expect(page.getByText("Three packages.",{exact:true})).toBeVisible({timeout:15_000});
    await expect(page.getByRole("button",{name:"Stop",exact:true})).toHaveCount(0,{timeout:15_000});
    await page.reload();
    await expect(line("Haiku notes")).toHaveText(/^claude-haiku-5-5 · /,{timeout:15_000});
    await expect(line("Default plan")).toHaveText(/^Default · /);
    // Usage: the model as the picker names it, and no "0 reasoning" for a harness that reports no reasoning figure.
    await page.getByRole("button",{name:"Usage",exact:true}).click();
    await expect(page.getByRole("heading",{name:"Usage",level:2})).toBeVisible();
    const output=page.locator(".usage-summary > div").nth(2);
    await expect(output.locator("strong")).toHaveText("450",{timeout:15_000});
    await expect(output.locator("small")).toHaveText("Reasoning not reported separately");
    await expect(output.locator("small")).toHaveAttribute("title","Claude Code counts reasoning inside output tokens, with no figure of its own.");
    const models=page.locator(".usage-models > div");
    await expect(models).toHaveCount(1);
    await expect(models.first().locator("strong")).toHaveText("Haiku");
    await expect(models.first().locator("small")).toHaveText("Claude Code · 1 turn");
    await expect(page.locator(".usage-recent .usage-table > div:not(.usage-table-head) span").nth(3)).toHaveText("Haiku");
    for(const mode of ["dark","light"]){
      if(mode==="light"){await page.locator("[data-testid=appearance-toggle]:visible").first().click();await expect(page.locator("html")).toHaveAttribute("data-mode","light")}
      await page.screenshot({animations:"disabled",path:`${auditDir}claude-usage-model-reasoning-${mode}-1280x800.png`});
    }
  }finally{await harness.close()}
});
