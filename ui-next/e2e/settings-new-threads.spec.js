import { createServer } from "node:http";
import { mkdir } from "node:fs/promises";
import { join } from "node:path";
import { test, expect } from "@playwright/test";
import { codexWorld } from "../../tests/fixtures/codex-world.mjs";
import { providerStandIn, providerWorld } from "../../tests/fixtures/provider-stand-in.mjs";
import { hook } from "./helpers.js";

// What new threads start with and who writes short texts (19-providers PROVIDER-START-01, PROVIDER-TEXTS-01), with the settings of the GUI server's
// own. The providers, Codex and the program on this computer are stand-ins. What the server refuses is in tests/short-texts.test.mjs.
const row=(page,id)=>page.locator(`[data-tb="settings.row"][data-tb-setting="${id}"]`),control=(page,id)=>row(page,id).locator('[data-tb="settings.control"]'),start=page=>row(page,"models.start"),texts=page=>row(page,"models.shortTexts");
const pair=page=>hook(page,"models.pick"),now=page=>hook(start(page),"models.now"),unusable=page=>hook(page,"models.unusable"),option=(page,value)=>page.locator(`[role="menuitemradio"][data-tb="settings.option"][data-tb-value="${value}"]`),model=(page,id)=>page.locator(`[data-tb="composer.model.option"][data-tb-model="${id}"]`);
const pick=async(page,id,name)=>{await control(page,id).click();await page.getByRole("menuitemradio",{name}).click()},input=page=>hook(page,"composer.input"),composer=page=>hook(page,"composer.model"),harness=page=>hook(page,"start.harnessPicker");
const open=async(page,section="models")=>{await page.keyboard.press("Control+,");await expect(hook(page,"modal.settings")).toHaveAttribute("data-tb-state","open");await page.locator(`[data-tb="settings.section"][data-tb-section="${section}"]`).click();await expect(hook(page,"settings.row").first()).toBeVisible()},close=page=>page.keyboard.press("Escape");
const lasts=page=>expect(page.locator('[data-tb="turn.item"][data-tb-phase="final"]'));

/** The page on a server whose world the test names. posts: what it saved, for this computer and for a project. */
async function app(page,world,run){
  const closes=[],posts=[];
  try{
    const w=await world(end=>closes.push(end));page.on("request",request=>{if(request.method()==="POST"&&/\/api\/(scoped-)?settings$/.test(request.url()))posts.push(request.postDataJSON())});
    await page.goto((typeof w.url==="function"?w.url():w.url)+"/next/");await expect(input(page)).toBeVisible();await expect(hook(page,"layout.shell")).toHaveAttribute("data-tb-connection","ready");await run({...w,posts});
  }finally{for(const end of closes.reverse())await end()}
}
const TWO={openai:"openai-good",anthropic:"anthropic-good"};
/** The stand-ins of the providers, whose requests to this computer go to the program that is there. */
const providers=options=>end=>{const standIn=providerStandIn();return providerWorld(end,{secrets:TWO,...options,standIn:{...standIn,fetchFn:(url,init)=>/^http:\/\/127\.0\.0\.1/.test(String(url))?fetch(url,init):standIn.fetchFn(url,init)}})};

test("PROVIDER-START-01 a and e, LEDGER-NATIVE-5: the row says what a new thread starts with now, and one of another provider's models named there takes the next thread to that provider, and its second message too",async({page})=>{
  await app(page,providers(),async({posts,standIn,settings})=>{
    await expect(composer(page)).toHaveText("Trebell Native, gpt-6-luna");await open(page);await expect(control(page,"models.start")).toHaveText("What you used last");await expect(now(page)).toHaveText("Now Trebell Native, gpt-6-luna.");await expect(hook(start(page),"settings.takesEffect")).toHaveText("From the next thread");
    await pick(page,"models.provider",/^Anthropic API/);await expect(now(page)).toHaveText("Now Trebell Native, Anthropic. You pick its model when you send.");
    // The second value begins with that, saved at once, and the two pickers change it.
    await pick(page,"models.start","A harness and a model");await expect(pair(page)).toHaveAttribute("data-tb-provider","anthropic");await expect(now(page)).toHaveCount(0);const anthropic=model=>({harness:"native",profile:null,provider:"anthropic",model});
    await expect.poll(()=>posts).toEqual([{newThread:anthropic(null)}]);await expect(hook(pair(page),"models.pickModel")).toHaveAccessibleName("Model The one used last there");await expect(hook(pair(page),"models.pickHarness")).toHaveAccessibleName("Harness Trebell Native");
    await hook(pair(page),"models.pickModel").click();await expect(hook(page,"composer.model.option")).toHaveText(["The one used last there","Claude Opus 5.5","Claude Haiku 5.5"]);await expect(hook(page,"composer.model.provider")).toHaveText(["OpenAI API"]);
    await model(page,"claude-opus-5-5").click();await expect(hook(pair(page),"models.pickModel")).toHaveText("Claude Opus 5.5");await expect(hook(pair(page),"models.pickModel")).toBeFocused();await expect.poll(async()=>(await settings()).newThread).toEqual(anthropic("claude-opus-5-5"));
    await pick(page,"models.provider",/^OpenAI API/);await close(page);await expect(composer(page)).toHaveText("Trebell Native, Claude Opus 5.5");
    for(const count of [1,2]){await input(page).fill("Hello");await input(page).press("Enter");await lasts(page).toHaveCount(count)}
    expect(standIn.of("anthropic","turn").map(({body})=>body.model)).toEqual(["claude-opus-5-5","claude-opus-5-5"]);expect(standIn.of("openai","turn")).toEqual([]);
    // Another provider's models open under its line, and the first value is there again with what was used since.
    await open(page);await hook(pair(page),"models.pickModel").click();await hook(page,"composer.model.provider").click();await model(page,"gpt-6-sol").click();await expect(pair(page)).toHaveAttribute("data-tb-provider","openai");
    await pick(page,"models.start","What you used last");await expect(now(page)).toHaveText("Now Trebell Native, Claude Opus 5.5.");await expect.poll(async()=>(await settings()).newThread).toBe(null);
  });
});

test("PROVIDER-START-01 b, c and d: a harness named here counts at once where nobody picked one, a project has its own, and one that is switched off there gives way to what was used last, which the row says",async({page})=>{
  let ids;
  await app(page,async end=>{const w=await codexWorld(end),docs=join(w.root,"docs");await mkdir(docs);const add=async path=>(await w.api("/api/projects",{path,environmentId:null})).project.id;ids={docs:await add(docs),parser:await add(w.cwd)};return w},async({posts,api})=>{
    const project=async name=>{await hook(page,"start.projectPicker").click();await page.locator(name===null?'[data-tb="start.general"]':`[data-tb="start.project"][data-tb-project="${ids[name]}"]`).click()},starts=async(name,words)=>{await project(name);await expect(harness(page)).toContainText(words)};
    await expect(harness(page)).toContainText("Trebell Native");
    // Another general value a draft goes by follows at once in a project too.
    await open(page,"access");await pick(page,"access.level",/^Auto(?!-)/);await close(page);await expect(hook(page,"composer.access")).toHaveText(/Auto(?!-)/);
    await open(page);await pick(page,"models.start","A harness and a model");await hook(pair(page),"models.pickHarness").click();await option(page,"claude").click();
    await expect(pair(page)).toHaveAttribute("data-tb-harness","claude");await expect.poll(()=>posts.at(-1)).toEqual({newThread:{harness:"claude",profile:null,provider:null,model:null}});await close(page);await expect(harness(page)).toContainText("Claude Code");
    await open(page,"projects");await expect(hook(page,"projects.pick")).toHaveAttribute("data-tb-project",ids.parser);await hook(pair(page),"models.pickHarness").click();await option(page,"codex").click();await expect(hook(start(page),"settings.source")).toHaveText("Set for parser");
    await expect.poll(()=>posts.at(-1)).toEqual({projectId:ids.parser,patch:{newThread:{harness:"codex",profile:null,provider:null,model:null}},resetKeys:[]});await close(page);await starts("parser","Codex");await starts("docs","Claude Code");await starts(null,"Claude Code");
    // What a person picked in a draft stays, whatever is named, and an untouched draft follows.
    await starts("docs","Claude Code");await harness(page).click();await page.locator('[data-tb="start.harness"][data-tb-harness="muse"]').click();await open(page);await hook(pair(page),"models.pickHarness").click();await option(page,"cursor").click();await expect(pair(page)).toHaveAttribute("data-tb-harness","cursor");await close(page);await expect(harness(page)).toContainText("Muse Code");
    await hook(page,"sidebar.newThread").click();await expect(harness(page)).toContainText("Cursor");
    // Off for the project, it stays named, and a draft there starts with what was used last until it is on again.
    await open(page,"projects");const uses=row(page,"harness.use");await uses.locator('[data-tb-value="codex"]').click();await expect(unusable(page)).toHaveText("Codex is switched off. New threads start with what you used last.");await expect(unusable(page)).toHaveAttribute("data-tb-why","off");await close(page);await starts("parser","Muse Code");
    await open(page,"projects");await uses.locator('[data-tb-value="codex"]').click();await expect(unusable(page)).toHaveCount(0);await close(page);await starts("parser","Codex");expect((await api("/api/settings")).newThread.harness).toBe("cursor");
  });
});

test("PROVIDER-TEXTS-01 a and g, LEDGER-SET-50: a provider's model is picked beside its price and counts once it is, a try says how long it took, and a key that went says so with the way to it",async({page})=>{
  await app(page,providers({secrets:{openai:"openai-good"}}),async({posts,standIn,provider})=>{
    await open(page);await expect(control(page,"models.shortTexts")).toHaveText("The harness in use");await expect(texts(page)).toContainText("The harness and the model of the thread a text is for.");
    await pick(page,"models.shortTexts",/^A provider's model/);const picker=hook(texts(page),"models.textsModel");await expect(picker).toHaveText("Choose a model");await expect(hook(texts(page),"models.textsTest")).toHaveCount(0);expect(posts).toEqual([]);
    await picker.click();await expect(model(page,"gpt-6-luna")).toHaveText("gpt-6-luna$0.10 new input, $0.50 output");await model(page,"gpt-6-luna").click();await expect(picker).toHaveText("gpt-6-luna");await expect(texts(page)).toContainText("Your changes go to OpenAI for this.");
    await expect.poll(()=>posts).toEqual([{shortTexts:{provider:"openai",model:"gpt-6-luna"}}]);const tries=hook(texts(page),"models.textsTest");await tries.click();await expect(tries).toHaveAttribute("data-tb-state","answered");await expect(hook(texts(page),"models.textsTried")).toHaveText(/^It answered in (under )?\d+s\.$/);expect(standIn.of("openai","turn")).toHaveLength(1);
    standIn.answers.openai=()=>standIn.json({error:{message:"Out of credit."}},402);await tries.click();await expect(tries).toHaveAttribute("data-tb-code","refused");await expect(hook(texts(page),"models.textsTried")).toContainText("It refused the request.");await expect(hook(texts(page),"models.textsTried")).toContainText("Out of credit.");delete standIn.answers.openai;
    await provider({provider:"openai",apiKey:"",select:false});await expect(hook(texts(page),"models.unusable")).toContainText("OpenAI has no API key.");await hook(texts(page),"models.unusable").getByRole("button",{name:"Open"}).click();await expect(row(page,"models.key")).toHaveAttribute("data-tb-marked","true");
    await pick(page,"models.shortTexts",/^The harness in use/);await expect.poll(()=>posts.at(-1)).toEqual({shortTexts:null});
  });
});

test("PROVIDER-TEXTS-01 c, e and f: a program on this computer is asked for its models once its address is left, is saved whole with Save, and one that is not there or not here says so with Save off",async({page})=>{
  let answer;const asked=[],server=createServer(async(req,res)=>{let body="";for await(const part of req)body+=part;asked.push({url:req.url,headers:req.headers});if(req.url.endsWith("/models"))await answer;res.writeHead(200,{"content-type":"application/json"});res.end(JSON.stringify(req.url.endsWith("/models")?{data:[{id:"local-small"},{id:"local-large"}]}:{choices:[{message:{content:"Written."}}]}))});
  await new Promise(resolve=>server.listen(0,"127.0.0.1",resolve));const address=`http://127.0.0.1:${server.address().port}/v1`;let go;answer=new Promise(resolve=>{go=resolve});
  try{await app(page,providers(),async({posts,project})=>{
    await open(page);await pick(page,"models.shortTexts",/^A program on this computer/);const field=hook(page,"models.textsAddress"),picker=hook(page,"models.textsModel"),says=hook(page,"models.textsProgram"),save=hook(page,"settings.formSave"),tries=hook(page,"models.textsTest");
    await expect(field).toHaveAccessibleName("Address");await field.fill(address);await field.press("Tab");await expect(says).toHaveText("Asking the program for its models");await expect(picker).toHaveAttribute("data-tb-state","asking");go();
    await expect(picker).toHaveAttribute("data-tb-state","listed");await expect(save).toHaveAttribute("aria-disabled","true");await picker.click();await expect(page.getByRole("menuitemradio")).toHaveText(["local-small","local-large"]);await option(page,"local-small").click();
    await tries.click();await expect(tries).toHaveAttribute("data-tb-state","answered");expect(posts).toEqual([]);expect(asked.every(({headers})=>!headers.authorization&&!headers["x-api-key"])).toBe(true);
    await save.click();await expect.poll(()=>posts).toEqual([{shortTexts:{address,model:"local-small"}}]);await expect(save).toHaveCount(0);await expect(texts(page)).toContainText("Your changes stay on this computer.");
    // Another computer's address is refused, and one where nothing answers says why with Retry. What was saved goes on.
    await field.fill("http://192.168.1.20:11434/v1");await field.press("Enter");await expect(says).toHaveText("This takes a program on this computer, at an address such as http://127.0.0.1:11434/v1.");await expect(save).toHaveAttribute("aria-disabled","true");await expect(field).toHaveAttribute("aria-invalid","true");
    await new Promise(resolve=>{server.closeAllConnections();server.close(resolve)});await field.fill(address+"/");await field.press("Enter");await expect(says).toContainText("It did not answer.");await expect(says).toContainText("ECONNREFUSED");await expect(hook(says,"settings.retry")).toBeVisible();await expect(save).toHaveAttribute("aria-disabled","true");expect(posts).toHaveLength(1);
    // For one project alone.
    await pick(page,"models.shortTexts",/^A program on this computer/);await page.locator('[data-tb="settings.section"][data-tb-section="projects"]').click();await pick(page,"models.shortTexts",/^A provider's model/);await hook(texts(page),"models.textsModel").click();await model(page,"gpt-6-sol").click();
    await expect(hook(texts(page),"settings.source")).toHaveText("Set for parser");expect(posts.at(-1)).toMatchObject({patch:{shortTexts:{provider:"openai",model:"gpt-6-sol"}}});expect(project.project.path).toMatch(/parser$/);
  })}finally{go();server.close()}
});
