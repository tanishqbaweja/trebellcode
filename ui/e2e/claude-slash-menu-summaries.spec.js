import { test,expect } from "@playwright/test";
import { mkdirSync } from "node:fs";
import { mkdtemp,rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { AgentRuntimeManager } from "../../src/agent-runtime-manager.mjs";
import { createClaudeCapabilitiesCache,readClaudeCodeCapabilities } from "../../src/claude-capabilities.mjs";
import { TrebellStateStore } from "../../src/trebell-state.mjs";
import { routeClaudeApp,startClaudeRelay } from "./claude-relay-harness.js";

// The / menu on Claude Code as a person reads it (tour CL-A1-F-11): Claude Code's probe lists its commands with each skill's whole
// description and its internal commands for server-launched sessions; the menu leaves those out and gives each a one-line summary.
// The page's model list is answered as gui-server.mjs answers it, by the server's own runtime manager, capability cache and probe,
// with only Claude Code's SDK scripted.
const auditDir=fileURLToPath(new URL("../../visual-audit/",import.meta.url));mkdirSync(auditDir,{recursive:true});
const DATAVIZ="Use this skill whenever you are about to create ANY chart, graph, plot, dashboard, or data visualization, in ANY output medium: an HTML or React artifact, inline SVG, plotting code in any library. Read it BEFORE writing the first line of chart code.";
const COMMANDS=[
  {name:"dataviz",description:DATAVIZ,argumentHint:""},
  {name:"__remote-workflow",description:"Run the workflow script delivered in this session environment (server-launched sessions only)",argumentHint:""},
  {name:"workflow-launch-exec",description:"Execute a server-launched workflow handoff (workflow_launch event sessions only)",argumentHint:""},
  {name:"security-review",description:"Complete a security review of the pending changes on the current branch",argumentHint:""},
];

test("Claude Code's / menu leaves out its internal commands and shows each command's description on one line",async({page})=>{
  test.setTimeout(90_000);
  await page.setViewportSize({width:1280,height:800});
  const home=await mkdtemp(join(tmpdir(),"trebell-claude-slash-"));
  const {ANTHROPIC_BASE_URL:_endpoint,...processEnv}=process.env;
  const env={...processEnv,TREBELL_HOME:home,CLAUDE_CONFIG_DIR:join(home,"claude")},state=new TrebellStateStore(env);
  state.updateSettings({agentRuntime:"claude",agentRuntimeInstanceId:"claude-default",activeEnvironmentId:null,agentRuntimeInstances:[{id:"claude-default",kind:"claude",displayName:"Claude Code",enabled:true,binaryPath:"claude"}]});
  const query=()=>({initializationResult:async()=>({models:[{value:"default",displayName:"Default (recommended)"},{value:"haiku",displayName:"Haiku"}],commands:COMMANDS,agents:[],account:{email:"person@example.test",subscriptionType:"max",tokenSource:"claude.ai"}}),usage_EXPERIMENTAL_MAY_CHANGE_DO_NOT_RELY_ON_THIS_API_YET:async()=>({}),close(){}});
  const manager=new AgentRuntimeManager({state,env,claudeCapabilitiesCache:createClaudeCapabilitiesCache({probe:input=>readClaudeCodeCapabilities({...input,query,managedMcpExists:()=>false})})});
  manager.probe=async()=>({available:true,installed:true,authenticated:true});
  const harness=await startClaudeRelay({turn:async()=>{}});
  const reply=(route,value)=>route.fulfill({status:200,contentType:"application/json",body:JSON.stringify(value)});
  try{
    harness.seedThread("Parser fix");
    await routeClaudeApp(page,harness);
    await page.route(/\/api\/models(?:\?.*)?$/,async route=>{
      const result=await manager.models(manager.activeInstance());
      await reply(route,{agentRuntime:"claude",ready:true,models:result.models||[],defaultModel:result.preferred||null,metadata:{provider:"claude",agentRuntime:"claude",source:result.source,models:result.metadata||[]},error:result.error||null,...(result.inventory?{inventory:result.inventory}:{})});
    });
    await page.goto("/");
    const composer=page.getByTestId("composer"),menu=page.locator(".composer-wrap .slash-menu");
    await expect(page.getByTestId("model-picker")).toContainText("Default (recommended)",{timeout:15_000});
    await composer.click();await page.keyboard.type("/");
    const row=name=>menu.locator("button").filter({has:page.locator("strong",{hasText:new RegExp(`^/${name}$`)})});
    await expect(row("dataviz")).toBeVisible({timeout:15_000});
    // Re-pinned: the whole description, clamped to the one line its row holds, and whole where the pointer rests (its title).
    await expect(row("dataviz").locator("span")).toHaveText(DATAVIZ);
    await expect(row("dataviz").locator("span")).toHaveAttribute("title",DATAVIZ);
    await expect(row("security-review").locator("span")).toHaveAttribute("title","Complete a security review of the pending changes on the current branch");
    expect(await row("dataviz").locator("span").evaluate(node=>node.scrollWidth>node.clientWidth&&getComputedStyle(node).textOverflow==="ellipsis"),"cut with an ellipsis").toBe(true);
    await expect(row("__remote-workflow"),"Claude Code's internal command is not offered").toHaveCount(0);
    await expect(row("workflow-launch-exec"),"a command for server-launched sessions only is not offered").toHaveCount(0);
    // The summary takes one line: /dataviz's row is as tall as Trebell's own one-line "/new Start a new thread" (a long command name
    // such as /security-review wraps in its own column, which is no description's doing).
    const heights=await Promise.all(["dataviz","new"].map(name=>row(name).evaluate(node=>node.getBoundingClientRect().height)));
    expect(heights[0]).toBeLessThanOrEqual(heights[1]+1);
    await page.keyboard.type("d");await expect(row("dataviz")).toBeVisible();
    for(const mode of ["dark","light"]){
      if(mode==="light"){await page.locator("[data-testid=appearance-toggle]:visible").first().click();await composer.click()}
      await expect(page.locator("html")).toHaveAttribute("data-mode",mode);await expect(row("dataviz")).toBeInViewport();
      await page.screenshot({animations:"disabled",path:`${auditDir}claude-slash-menu-summaries-${mode}-1280x800.png`});
    }
  }finally{await harness.close();await rm(home,{recursive:true,force:true,maxRetries:8,retryDelay:100})}
});
