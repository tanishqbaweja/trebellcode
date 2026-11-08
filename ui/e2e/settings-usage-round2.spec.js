import { test,expect } from "@playwright/test";
import { mkdirSync } from "node:fs";
import { mkdir,mkdtemp,rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { AgentRuntimeManager } from "../../src/agent-runtime-manager.mjs";
import { ProviderManager } from "../../src/provider-manager.mjs";
import { claudeReply,routeClaudeApp,startClaudeRelay } from "./claude-relay-harness.js";

// The person tour's Settings, Usage and Diagnostics findings (round 2, lane settings-usage), on a Claude Code window as a person
// reads it. The harness list and the Usage card are answered as the server answers them, by its own runtime manager over a provider
// store of the test's own (Claude Code's CLI checks stubbed: three profiles, one on the Anthropic API key, one on its own sign-in and
// one whose Claude home is set up for Amazon Bedrock).
// - Custom models: a saved model's prices show on its row and are edited in place; the card says for every harness that its prices
//   give the harness's turns an estimated cost, with one rate for every prompt length (D214-8, NAN-A1-F-5, D214-9, NAN-A1-6); an
//   ID that another saved model has says Save replaces it, for a new model and for an edited one alike.
// - Profiles: each row says how that profile signs in and whether it is ready, a service by its name or in words (CL-A1-F-14).
// - Usage: a profile on its API key says an API key has no plan limits, not that the harness exposes none (CL-A1-11).
// - The composer draws the command of a sign-in sentence as code, with no backtick, and a backtick that pairs with none as typed
//   (CL-A1-11).
// - Diagnostics says what a relay harness's log holds and where Claude Code keeps its own (CL-A1-10).
// - The Agents page speaks plainly, Delegate's choices included, and names no thread by its id (CL-A1-F-15).
const shots=fileURLToPath(new URL("../../visual-audit/polish/settings-usage-round2/",import.meta.url));mkdirSync(shots,{recursive:true});
const json=(route,value)=>route.fulfill({status:200,contentType:"application/json",body:JSON.stringify(value)}).catch(()=>{});
const said=stdout=>({ok:true,code:0,error:null,stdout,stderr:""});
async function setMode(page,mode){
  if(await page.locator("html").getAttribute("data-mode")!==mode)await page.locator("[data-testid=appearance-toggle]:visible").first().click();
  await expect(page.locator("html")).toHaveAttribute("data-mode",mode);
}
async function shoot(page,name,locator=null){
  for(const mode of ["dark","light"]){await setMode(page,mode);await (locator||page.locator("body")).scrollIntoViewIfNeeded().catch(()=>{});await page.screenshot({animations:"disabled",path:shots+`${name}-${mode}-${page.viewportSize().width}.png`})}
  await setMode(page,"dark");
}

async function claudeWindow(page,{turn=async()=>{}}={}){
  const relay=await startClaudeRelay({turn});
  const root=await mkdtemp(join(tmpdir(),"trebell-e2e-settings-usage-")),bedrock=join(root,"claude-bedrock"),second=join(root,"claude-second"),foundry=join(root,"claude-foundry"),gateway=join(root,"claude-gateway");
  for(const folder of [bedrock,second,foundry,gateway])await mkdir(folder,{recursive:true});
  const env={PATH:process.env.PATH,PATHEXT:process.env.PATHEXT,SystemRoot:process.env.SystemRoot,HOME:root,USERPROFILE:root,TEMP:root,TMP:root,TREBELL_HOME:join(root,"trebell"),CODEX_HOME:join(root,"codex"),ANTHROPIC_API_KEY:""};
  const providers=new ProviderManager({env});providers.setKey("anthropic","sk-ant-e2e-fixture-key");
  const settings={agentRuntime:"claude",agentRuntimeInstanceId:"claude-default",agentRuntimeInstances:[
    {id:"claude-default",kind:"claude",displayName:"Claude Code",enabled:true,binaryPath:process.execPath,environment:{},auth:"api-key"},
    {id:"claude-second",kind:"claude",displayName:"Claude Code second",enabled:true,binaryPath:process.execPath,homePath:second,environment:{}},
    {id:"claude-bedrock",kind:"claude",displayName:"Claude Code Bedrock",enabled:true,binaryPath:process.execPath,homePath:bedrock,environment:{}},
    {id:"claude-foundry",kind:"claude",displayName:"Claude Code Foundry",enabled:true,binaryPath:process.execPath,homePath:foundry,environment:{}},
    {id:"claude-gateway",kind:"claude",displayName:"Claude Code Gateway",enabled:true,binaryPath:process.execPath,homePath:gateway,environment:{}},
  ]};
  // `claude --version`, and `claude auth status` as Claude Code answers it: on the key, signed in, or set up for Bedrock in its home.
  // Every other harness is not installed here, so no program of theirs starts (Codex's account read among them).
  const runFn=async(command,args,options={})=>{
    if(command!==process.execPath)return {ok:false,code:null,error:`spawn ${command} ENOENT`,stdout:"",stderr:""};
    if(args[0]==="--version")return said("2.1.316 (Claude Code)\n");
    if(options.env?.ANTHROPIC_API_KEY)return said(JSON.stringify({loggedIn:true,authMethod:"api_key",apiProvider:"firstParty",apiKeySource:"ANTHROPIC_API_KEY"}));
    if(options.env?.CLAUDE_CONFIG_DIR===bedrock)return said(JSON.stringify({loggedIn:true,authMethod:"third_party",apiProvider:"bedrock"}));
    // Microsoft Foundry, and a service this test names that Trebell Code has no name for.
    if(options.env?.CLAUDE_CONFIG_DIR===foundry)return said(JSON.stringify({loggedIn:true,authMethod:"third_party",apiProvider:"foundry"}));
    if(options.env?.CLAUDE_CONFIG_DIR===gateway)return said(JSON.stringify({loggedIn:true,authMethod:"third_party",apiProvider:"fixture-gateway"}));
    return said(JSON.stringify({loggedIn:true,authMethod:"claude.ai",apiProvider:"firstParty",email:"person@example.test"}));
  };
  const manager=new AgentRuntimeManager({state:{settings:()=>settings,updateSettings:patch=>Object.assign(settings,patch)},env,runFn,providers,fetchImpl:async url=>{throw new Error("offline e2e: no request to "+url)}});
  await routeClaudeApp(page,relay);
  await page.route(/\/api\/agent-runtimes(?:\?.*)?$/,async route=>route.request().method()==="GET"?json(route,await manager.snapshot({refresh:true,keepOpenCode:true})):route.continue());
  await page.route(/\/api\/agent-runtime-usage(?:\?.*)?$/,async route=>{const instance=manager.activeInstance();json(route,{runtime:instance.kind,instanceId:instance.id,environmentId:null,...await manager.usageLimits(instance)})});
  await page.route(/\/api\/usage(?:\?.*)?$/,route=>json(route,{records:[],total:{},models:{},runtimes:{},daily:{}}));
  await page.route(/\/api\/environments$/,route=>json(route,{profiles:[],activeEnvironmentId:null,activeEnvironment:null}));
  return {relay,manager,settings,root,async close(){await relay.close();await rm(root,{recursive:true,force:true,maxRetries:8,retryDelay:100})}};
}
async function openAgentsSettings(page){
  await page.goto("/");
  await page.getByRole("button",{name:"Settings",exact:true}).first().click();
  await page.getByRole("navigation",{name:"Settings categories"}).getByRole("button",{name:/Agents & models/}).click();
  await expect(page.locator(".agent-runtime-option").filter({hasText:"Claude Code"}).first()).toBeVisible();
  // The harness list has come (no row still reads Checking…).
  await expect(page.getByTestId("agent-runtime-skeleton")).toHaveCount(0,{timeout:30_000});
}

test("a saved model's prices show on its row and are edited in place, and the card says what the prices do for this harness",async({page})=>{
  test.setTimeout(120_000);
  await page.setViewportSize({width:1280,height:900});
  const window=await claudeWindow(page);
  try{
    await openAgentsSettings(page);
    const card=page.locator(".custom-model-settings").filter({has:page.getByRole("heading",{name:"Custom models"})});
    await expect(card.locator("p").first()).toHaveText("Prices for Claude Code's models, in USD per million tokens, give its turns on them an estimated cost on the Usage page and in the composer, where Claude Code reports no cost of its own. The estimate uses one rate for every prompt length: a provider that charges more for long prompts costs more than shown on those turns. Pick a model from its list, or add one it leaves out.");
    await card.getByRole("button",{name:"Add a model by ID"}).click();
    const editor=card.locator(".custom-model-editor");
    await editor.getByLabel("Model ID").fill("claude-haiku-5-5");
    await editor.getByLabel("Input / 1M").fill("0.1");await editor.getByLabel("Output / 1M").fill("0.5");
    await editor.getByLabel("Cache read / 1M").fill("0.01");await editor.getByLabel("Cache write / 1M").fill("0.125");
    await editor.getByRole("button",{name:"Save custom model"}).click();
    const row=card.locator(".custom-model-list>div").filter({hasText:"claude-haiku-5-5"});
    await expect(row.locator("small")).toHaveText("claude-haiku-5-5 · Input $0.10 · Output $0.50 · Cache read $0.01 · Cache write $0.125 per 1M tokens");
    await shoot(page,"custom-model-saved",card);
    // At a phone's width the row keeps its prices whole and its two buttons beside or under them, inside the card.
    await page.setViewportSize({width:390,height:844});
    expect(await row.evaluate(node=>{const box=node.getBoundingClientRect();return [...node.querySelectorAll("*")].every(el=>{const r=el.getBoundingClientRect();return !r.width||(r.left>=box.left-1&&r.right<=box.right+1)})&&node.scrollWidth<=node.clientWidth+1}),"nothing in the row goes past its edge").toBe(true);
    await shoot(page,"custom-model-saved",row);
    await page.setViewportSize({width:1280,height:900});
    // Edit opens the form in the row, filled with what it saved; a change saves in place.
    await row.getByRole("button",{name:"Edit claude-haiku-5-5"}).click();
    const inPlace=card.locator(".custom-model-list .custom-model-editor");
    await expect(inPlace.getByLabel("Model ID")).toHaveValue("claude-haiku-5-5");
    await expect(inPlace.getByLabel("Input / 1M")).toHaveValue("0.1");await expect(inPlace.getByLabel("Cache write / 1M")).toHaveValue("0.125");
    await shoot(page,"custom-model-edit-in-place",card);
    await inPlace.getByLabel("Input / 1M").fill("0.5");
    await inPlace.getByRole("button",{name:"Save changes"}).click();
    await expect(card.locator(".custom-model-list>div")).toHaveCount(1);
    await expect(card.locator(".custom-model-list>div small")).toHaveText("claude-haiku-5-5 · Input $0.50 · Output $0.50 · Cache read $0.01 · Cache write $0.125 per 1M tokens");
    // Adding the same ID again from an empty form says it replaces what is saved.
    await card.getByRole("button",{name:"Add a model by ID"}).click();
    await card.locator(".custom-model-editor").getByLabel("Model ID").fill("claude-haiku-5-5");
    await expect(card.locator(".custom-model-editor")).toContainText("claude-haiku-5-5 is saved already: saving replaces its prices.");
    // A second model; its Edit with its ID changed to the first one's says the same before Save changes replaces that model.
    await card.locator(".custom-model-editor").getByLabel("Model ID").fill("claude-sonnet-5-5");
    await card.locator(".custom-model-editor").getByRole("button",{name:"Save custom model"}).click();
    await expect(card.locator(".custom-model-list>div")).toHaveCount(2);
    await card.getByRole("button",{name:"Edit claude-sonnet-5-5"}).click();
    const editing=card.locator(".custom-model-list .custom-model-editor");
    await expect(editing).not.toContainText("is saved already");
    await editing.getByLabel("Model ID").fill("claude-haiku-5-5");
    await expect(editing).toContainText("claude-haiku-5-5 is saved already: saving replaces its prices.");
    await shoot(page,"custom-model-edit-replaces",card);
  }finally{await window.close()}
});

test("each profile's row says how it signs in and whether it is ready",async({page})=>{
  test.setTimeout(120_000);
  await page.setViewportSize({width:1280,height:900});
  const window=await claudeWindow(page);
  try{
    await openAgentsSettings(page);
    const profiles=page.locator(".runtime-profiles"),row=name=>profiles.locator(".runtime-profile-row").filter({has:page.getByText(name,{exact:true})});
    await expect(row("Claude Code").locator("small")).toHaveText("2.1.316 (Claude Code) · Anthropic API key · ready");
    await expect(row("Claude Code second").locator("small")).toHaveText("2.1.316 (Claude Code) · Sign in · ready");
    await expect(row("Claude Code Bedrock").locator("small")).toHaveText("2.1.316 (Claude Code) · Amazon Bedrock · ready");
    await expect(row("Claude Code Foundry").locator("small")).toHaveText("2.1.316 (Claude Code) · Microsoft Foundry · ready");
    // A service with no name of Trebell's is said in words, not by the id Claude Code reports.
    await expect(row("Claude Code Gateway").locator("small")).toHaveText("2.1.316 (Claude Code) · Another API service · ready");
    await shoot(page,"profiles-method-readiness",profiles);
  }finally{await window.close()}
});

test("Usage on an API key says it has no plan limits, and the composer draws a sign-in command as code",async({page})=>{
  test.setTimeout(120_000);
  await page.setViewportSize({width:1280,height:900});
  const window=await claudeWindow(page);
  try{
    await page.goto("/");
    await page.getByRole("button",{name:"Usage",exact:true}).click();
    const card=page.getByTestId("runtime-account-usage");
    await expect(card).toContainText("Claude Code runs on the Anthropic API key here. An API key has no plan limits: Anthropic bills each request made with it.");
    await expect(card.locator(".capability-card-head em")).toHaveText("Local machine");
    await expect(page.locator(".capabilities-toolbar p")).toContainText("A cost marked ≈ is estimated at the prices saved in Settings, with one rate for every prompt length.");
    await shoot(page,"usage-api-key-card");
    // A Claude Code whose model list says it has no account: the composer names the command as code.
    await page.route(/\/api\/models(?:\?.*)?$/,route=>json(route,{agentRuntime:"claude",ready:false,models:[],metadata:{models:[]},error:"Claude Code has no account signed in. Run `claude auth login`, then try again."}));
    await page.goto("/");
    const status=page.getByTestId("composer-model-status");
    await expect(status).toContainText("Claude Code has no account signed in. Run claude auth login, then try again.");
    await expect(status.locator("code")).toHaveText("claude auth login");
    await expect(status).not.toContainText("`");
    await shoot(page,"composer-sign-in-command",page.locator(".composer-wrap"));
    // One backtick that pairs with none (a shell's words) is shown as typed, and draws no code.
    await page.route(/\/api\/models(?:\?.*)?$/,route=>json(route,{agentRuntime:"claude",ready:false,models:[],metadata:{models:[]},error:"Claude Code could not start: bash: syntax error near unexpected token `('"}));
    await page.goto("/");
    await expect(status).toContainText("syntax error near unexpected token `('");
    await expect(status.locator("code")).toHaveCount(0);
    await shoot(page,"composer-unpaired-backtick",page.locator(".composer-wrap"));
  }finally{await window.close()}
});

test("Diagnostics says what a relay harness's log holds, and the Agents page speaks plainly",async({page})=>{
  test.setTimeout(120_000);
  await page.setViewportSize({width:1280,height:900});
  const window=await claudeWindow(page);
  const note="Claude Code's failed turns and Trebell Code's messages about it show here. Claude Code keeps its own record of each session in C:\\Users\\person\\.claude\\projects.";
  await page.route(/\/api\/diagnostics(?:\?.*)?$/,route=>json(route,{version:"fixture",runtime:{provider:"openai",providerReady:true,appServerReady:true},state:{},git:{},terminalSessions:[],logs:[],logNote:note}));
  try{
    await page.goto("/");
    await page.getByRole("button",{name:"Settings",exact:true}).first().click();
    await page.getByRole("navigation",{name:"Settings categories"}).getByRole("button",{name:/Diagnostics/}).click();
    const log=page.locator(".diagnostics-log");
    await expect(log.locator(".diagnostics-empty")).toContainText("No runtime activity yet"+note);
    await shoot(page,"diagnostics-claude-note",log);
    await page.locator('.sidebar .sidebar-utility[aria-label="Agents"]').click();
    const agents=page.locator(".agents-page");await expect(agents).toBeVisible();
    await expect(agents.locator(".agent-summary")).toContainText("Helper tasks");
    await expect(agents.locator(".delegate-card")).toContainText("Start a helper task");
    await expect(agents.locator(".collaboration-card")).toContainText("Pick how the agent works with you (for example Plan) when it offers modes.");
    for(const word of ["runtime","delegation tool","provider-native","Trebell-managed","merge drama"])await expect(agents).not.toContainText(word);
    await shoot(page,"agents-page-words");
    // With a thread open, Delegate's choices are named as the page's note names them.
    window.relay.seedThread("Plain words");
    await page.goto("/");
    const thread=page.locator(".thread-row").filter({has:page.locator('.thread-main[title="Plain words"]')});
    await expect(thread).toBeVisible({timeout:15_000});await thread.locator(".thread-main").click();
    await page.locator('.sidebar .sidebar-utility[aria-label="Agents"]').click();
    await agents.getByRole("button",{name:"Delegate",exact:true}).click();
    await expect(agents.getByLabel("Delegation isolation").locator("option")).toHaveText(["Its own worktree","The thread's folder"]);
    await expect(agents.getByLabel("Delegation permissions").locator("option")).toHaveText(["Supervised","Read only","Edit files in its folder","Full access"]);
    await shoot(page,"agents-delegate-choices",agents.locator(".delegate-card"));
  }finally{await window.close()}
});

// NAN-A1-24, in the tour's order: a switch asked while the open thread's turn runs waits on its question; the turn ends while the
// question is open, a follow-up queued behind it starts on its own and ends too, and Switch is pressed after. The switch is asked of
// the server and goes through, or, refused, the row that was clicked says why. The status line under the list is empty then, which
// is all the tour read: its own late switch was asked of the server (Claude Code's version check started at the press) and answered
// 400, the last error of its browser console.
for(const outcome of ["switches","refused"])test(`a harness switch confirmed after the running turn and its queued follow-up have ended ${outcome==="switches"?"switches":"says on its row why it did not"}`,async({page})=>{
  test.setTimeout(120_000);
  await page.setViewportSize({width:1280,height:900});
  let release=()=>{};const held=new Promise(resolve=>{release=resolve});const ran=[];
  const window=await claudeWindow(page,{turn:async({message,index,emit})=>{ran.push(index);if(!index)await held;for(const frame of claudeReply(message,index?"QUEUEX-DONE":"The slow command finished."))emit(frame)}});
  const selects=[],refusal="Trebell Native could not start: its provider has no key here.";
  await page.route(/\/api\/agent-runtimes(?:\?.*)?$/,async route=>{
    if(route.request().method()!=="POST")return json(route,await window.manager.snapshot({refresh:true,keepOpenCode:true}));
    const body=route.request().postDataJSON()||{};if(body.action!=="select")return route.continue();
    selects.push(body);
    if(outcome==="refused")return route.fulfill({status:400,contentType:"application/json",body:JSON.stringify({error:refusal})});
    Object.assign(window.settings,{agentRuntime:body.runtime,agentRuntimeInstanceId:body.instanceId||body.runtime+"-default"});
    const snapshot=await window.manager.snapshot();
    return json(route,{...snapshot,selected:{runtime:body.runtime,instance:{id:snapshot.selectedInstanceId},status:snapshot.statuses.find(item=>item.kind===body.runtime)}});
  });
  try{
    window.relay.seedThread("Run the slow command");
    await page.goto("/");
    const row=page.locator(".thread-row").filter({has:page.locator('.thread-main[title="Run the slow command"]')});
    await expect(row).toBeVisible({timeout:15_000});await row.locator(".thread-main").click();
    const composer=page.getByTestId("composer");
    await composer.click();await page.keyboard.type("Run node slow10.js",{delay:5});await page.getByTestId("send").click();
    await expect(page.getByRole("button",{name:"Stop",exact:true})).toBeVisible({timeout:15_000});
    // A follow-up queued behind the running turn, as the tour queued QUEUE-X.
    await composer.fill("QUEUE-X: after that, reply with the single word QUEUEX-DONE.");await page.getByTestId("send").click();
    await expect(page.locator(".queued-message")).toContainText("QUEUE-X");
    await page.getByRole("button",{name:"Settings",exact:true}).click();
    await page.getByRole("navigation",{name:"Settings categories"}).getByRole("button",{name:/Agents & models/}).click();
    await expect(page.getByTestId("agent-runtime-skeleton")).toHaveCount(0,{timeout:30_000});
    const native=page.locator(".agent-runtime-option").filter({has:page.getByText("Trebell Native",{exact:true})});
    await native.locator("button").first().click();
    const dialog=page.locator("dialog[open]");
    await expect(dialog).toContainText("Switch to Trebell Native while Claude Code is running “Run the slow command”?");
    // The turn ends while the question is open, and the queued follow-up runs and ends after it.
    release();
    await expect.poll(()=>ran.length,{message:"the queued follow-up starts on its own",timeout:15_000}).toBe(2);
    await expect(row.locator(".thread-status-dot.running,.thread-running")).toHaveCount(0,{timeout:15_000});
    await page.waitForTimeout(1500);
    await expect(dialog).toBeVisible();
    await dialog.getByRole("button",{name:"Switch to Trebell Native",exact:true}).click();
    await expect.poll(()=>selects.length,{message:"the confirmed switch is asked of the server"}).toBe(1);
    expect(selects[0]).toMatchObject({action:"select",runtime:"native"});
    if(outcome==="switches"){
      await expect(page.getByTestId("agent-runtime-message")).toContainText("Trebell Native selected.",{timeout:15_000});
      await shoot(page,"switch-confirmed-after-turn");
    }else{
      const said=native.getByRole("alert");
      await expect(said).toHaveText("Could not switch to Trebell Native: "+refusal,{timeout:15_000});
      await expect(said).toBeInViewport();
      await expect(page.getByTestId("agent-runtime-message")).toHaveCount(0);
      await shoot(page,"switch-refused-after-turn",native);
    }
  }finally{await window.close()}
});
