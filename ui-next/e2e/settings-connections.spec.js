import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import { test, expect } from "@playwright/test";
import { mcpWeb, programDoing } from "../../tests/fixtures/mcp-stand-ins.mjs";
import { providerStandIn, providerWorld } from "../../tests/fixtures/provider-stand-in.mjs";
import { hook } from "./helpers.js";

// The person's MCP servers in Settings (18-connections CONNECT-SERVERS-01, CONNECT-SERVER-01, CONNECT-KEYS-01), on the GUI server's own list. The servers
// are stand-ins on this computer. What the server makes of a change is in tests/connections-server.test.mjs.
const list=page=>page.locator('[data-tb="settings.list"][data-tb-setting="connections.servers"]'),entry=(page,name)=>list(page).locator('[data-tb="settings.entry"]').filter({has:page.locator("> button",{hasText:name})}),line=(page,name)=>entry(page,name).locator("> button[aria-expanded]");
const form=page=>hook(list(page),"settings.form"),put=page=>hook(form(page),"connection.putIn"),field=(page,name)=>form(page).locator(`[data-tb="connection.field"][data-tb-field="${name}"]`),variable=(page,name)=>form(page).locator(`[data-tb="connection.variable"][data-tb-name="${name}"]`),wrong=page=>hook(form(page),"settings.fieldError"),save=page=>hook(form(page),"settings.formSave");
const state=(page,name,is,timeout=15_000)=>expect(entry(page,name)).toHaveAttribute("data-tb-state",is,{timeout}),about=(page,name)=>hook(entry(page,name),"connection.about"),gets=(page,name,harness)=>entry(page,name).locator(`[data-tb="connection.for"][data-tb-harness="${harness}"]`).getByRole("switch");
const open=async page=>{await page.keyboard.press("Control+,");await expect(hook(page,"modal.settings")).toHaveAttribute("data-tb-state","open");await page.locator('[data-tb="settings.section"][data-tb-section="connections"]').click();await expect(hook(list(page),"settings.add").or(form(page))).toBeVisible()};
const add=async(page,text)=>{await hook(list(page),"settings.add").click();await expect(put(page)).toBeFocused();await put(page).fill(text)};

async function app(page,run,{env={},files={}}={}){
  const closes=[],posts=[];
  try{
    const standIn=providerStandIn(),w=await providerWorld(end=>closes.push(end),{env,files,standIn:{...standIn,fetchFn:(url,init)=>/^http:\/\/127\.0\.0\.1/.test(String(url))?fetch(url,init):standIn.fetchFn(url,init)}});
    const web=async options=>{const stand=await mcpWeb(options);closes.push(stand.close);return stand},change=async body=>(await w.ask("/api/connections",body)).body,servers=async()=>(await w.ask("/api/connections")).body.servers;
    page.on("request",request=>{if(request.method()==="POST"&&/\/api\/connections$/.test(request.url()))posts.push(request.postDataJSON())});
    await page.goto(w.url+"/next/");await expect(hook(page,"composer.input")).toBeVisible();await expect(hook(page,"layout.shell")).toHaveAttribute("data-tb-connection","ready");await run({...w,web,change,servers,posts});
  }finally{for(const end of closes.reverse())await end()}
}

test("CONNECT-SERVERS-01 a, b, f and g, LEDGER-SET-10: a server added by its address is asked and works, its switch and each harness's are saved one by one, the list asks nobody by itself, and a harness's name finds it",async({page})=>{
  await app(page,async({web,servers,posts})=>{
    const docs=await web();await open(page);await expect(hook(list(page),"settings.empty")).toHaveText("No servers yet. Add one, or bring in those your harnesses already use.");
    await add(page,docs.url);await expect(put(page)).toHaveAttribute("data-tb-kind","web");await expect(field(page,"name")).toHaveValue("127.0.0.1");await expect(field(page,"url")).toHaveValue(docs.url);await field(page,"name").fill("docs");await save(page).click();
    await expect(form(page)).toHaveCount(0);await expect(line(page,"docs")).toBeFocused();await state(page,"docs","works");await expect(line(page,"docs")).toContainText("Works");await expect(line(page,"docs")).toContainText("3 tools");await expect(line(page,"docs")).toContainText(new URL(docs.url).host);
    // Opened after it was added, it has a switch for every harness, all on.
    await expect(line(page,"docs")).toHaveAttribute("aria-expanded","true");await expect(hook(entry(page,"docs"),"connection.for")).toHaveCount(8);await expect(gets(page,"docs","muse")).toHaveAttribute("aria-checked","true");
    await gets(page,"docs","cursor").click();await expect(gets(page,"docs","cursor")).toHaveAttribute("aria-checked","false");await expect.poll(async()=>(await servers())[0].for).toEqual({cursor:false});
    const whole=entry(page,"docs").getByRole("switch",{name:"docs",exact:true});await whole.click();await state(page,"docs","off");await expect(about(page,"docs")).toHaveText("No agent gets it.");await expect.poll(async()=>(await servers())[0].on).toBe(false);
    await whole.click();await state(page,"docs","works");await expect(gets(page,"docs","cursor")).toHaveAttribute("aria-checked","false");expect(posts.map(({action,fields})=>[action,fields?.on??fields?.for])).toEqual([["add",undefined],["set",{cursor:false}],["set",false],["set",true]]);
    // Shown again, nobody is asked. Refresh in the row and over the section ask.
    const asked=docs.asked.length;await page.locator('[data-tb="settings.section"][data-tb-section="git"]').click();await page.locator('[data-tb="settings.section"][data-tb-section="connections"]').click();await expect(line(page,"docs")).toContainText("Works");await page.waitForTimeout(300);expect(docs.asked.length).toBe(asked);
    docs.on.tools=["one"];await hook(entry(page,"docs"),"connection.refresh").click();await expect(line(page,"docs")).toContainText("1 tool");docs.on.tools=["one","two"];await hook(page,"settings.refresh").click();await expect(line(page,"docs")).toContainText("2 tools");
    for(const words of ["muse","docs"]){await hook(page,"settings.search").fill(words);await expect(hook(page,"settings.result").filter({hasText:"MCP servers"})).toHaveCount(1)}
  });
});

test("CONNECT-SERVER-01 a and c, CONNECT-KEYS-01 a: JSON fills the form in with its secret hidden and sent once, a secret typed elsewhere is refused at its field with how to write it, and what was typed stays",async({page})=>{
  await app(page,async({root,home,posts,servers})=>{
    const got=join(root,"got.json"),{command,args}=programDoing("writes",got),secret="abc123-files-value";await open(page);await add(page,JSON.stringify({mcpServers:{files:{command,args,env:{FILES_TOKEN:secret,FILES_ROOT:"H:/notes"}}}},null,2));
    await expect(put(page)).toHaveValue("");await expect(field(page,"name")).toHaveValue("files");await expect(field(page,"command")).toHaveValue(command);await expect(field(page,"args")).toHaveValue(args.join("\n"));await expect(variable(page,"FILES_TOKEN")).toHaveAttribute("data-tb-state","secret");await expect(variable(page,"FILES_TOKEN").locator('[data-tb-part="value"]')).toHaveAttribute("type","password");await expect(variable(page,"FILES_ROOT").locator('[data-tb-part="value"]')).toHaveValue("H:/notes");
    expect(await page.evaluate(()=>document.documentElement.outerHTML)).not.toContain(secret);expect(posts).toEqual([]);
    const lines=[...args,"--token=typed-here"].join("\n");await field(page,"args").fill(lines);await save(page).click();await expect(wrong(page)).toHaveText("--token has a secret in it. Save it under Variables, and write ${TOKEN} in its place.");await expect(field(page,"args")).toBeFocused();await expect(field(page,"args")).toHaveValue(lines);expect(await servers()).toEqual([]);
    await field(page,"args").fill([...args,"--token=${FILES_TOKEN}"].join("\n"));await expect(wrong(page)).toHaveCount(0);await expect(form(page)).toContainText("Other people who use this computer can read a program's options while it runs.");await save(page).click();await state(page,"files","works");
    const {env,args:used}=JSON.parse(await readFile(got,"utf8"));expect([env.FILES_TOKEN,env.FILES_ROOT,used.at(-1)]).toEqual([secret,"H:/notes","--token="+secret]);
    // Nothing holds it but the secrets' own file, and Edit shows that one is saved and not what it is.
    for(const file of await readdir(home,{recursive:true,withFileTypes:true}))if(file.isFile()&&file.name!=="connection-secrets.json")expect((await readFile(join(file.parentPath,file.name))).includes(secret),file.name).toBe(false);
    await hook(entry(page,"files"),"connection.edit").click();const value=variable(page,"FILES_TOKEN").locator('[data-tb-part="value"]');await expect(value).toHaveValue("");await expect(value).toHaveAttribute("placeholder","A value is saved");await field(page,"name").fill("Files");await save(page).click();
    await expect(line(page,"Files")).toBeVisible();expect((await servers())[0].variables[0]).toEqual({name:"FILES_TOKEN",from:"secret",saved:true});
  });
});

test("CONNECT-SERVER-01 b, d and e: a command is taken apart as a shell does, one that is not on this computer is saved and says so, and Remove asks with the keyboard on Cancel",async({page})=>{
  await app(page,async({servers,change,web})=>{
    // The answer to a press can come after the word of how the server fared meanwhile.
    await page.route("**/api/connections",async route=>{const response=await route.fetch();if(route.request().method()==="POST")await new Promise(resolve=>setTimeout(resolve,400));await route.fulfill({response})});
    const docs=await web();await change({action:"add",server:{name:"docs",kind:"web",url:docs.url}});await open(page);await add(page,'"C:\\Program Files\\tool\\files-tool.exe" --root "H:\\my notes"');await expect(field(page,"command")).toHaveValue("C:\\Program Files\\tool\\files-tool.exe");await expect(field(page,"args")).toHaveValue("--root\nH:\\my notes");
    // What is neither of the three says so once the field is left.
    await put(page).fill("{ broken");await expect(wrong(page)).toHaveCount(0);await page.keyboard.press("Tab");await expect(wrong(page)).toHaveText("This is neither a web address, nor a command, nor the JSON of a server.");await expect(save(page)).toHaveAttribute("aria-disabled","true");
    await put(page).fill("files-mcp --read-only");await page.keyboard.press("Enter");await expect(field(page,"name")).toBeFocused();await page.keyboard.press("Enter");await state(page,"files-mcp","failed");await expect(about(page,"files-mcp")).toHaveText("There is no program files-mcp on this computer.");await expect(line(page,"files-mcp")).toContainText("Not working");await expect(hook(entry(page,"files-mcp"),"connection.main")).toHaveText("Refresh");
    await hook(entry(page,"files-mcp"),"settings.remove").click();const ask=hook(page,"dialog.removeServer");await expect(ask).toContainText("Remove “files-mcp”?");await expect(ask).toContainText("Its set-up, its secrets and its sign-in go, and its tools with them, in every harness.");await expect(hook(ask,"dialog.cancel")).toBeFocused();
    await page.keyboard.press("Escape");await expect(ask).toHaveCount(0);expect(await servers()).toHaveLength(2);
    // A switch turned while the question is open, in another window, holds.
    await hook(entry(page,"files-mcp"),"settings.remove").click();await change({action:"set",id:(await servers())[0].id,fields:{on:false}});await hook(ask,"dialog.confirm").click();await expect(entry(page,"files-mcp")).toHaveCount(0);expect((await servers()).map(({name,on})=>[name,on])).toEqual([["docs",false]]);await state(page,"docs","off");
    // An answer that is still held back has nowhere to go once the test ends.
    await page.unrouteAll({behavior:"wait"});
  });
});

test("CONNECT-SERVER-01: JSON with several servers lists them with ticks and adds those that are ticked, and one that is refused stays in the form with the ones after it",async({page})=>{
  await app(page,async({servers,web})=>{
    const docs=await web(),{command,args}=programDoing("works");await open(page);await add(page,JSON.stringify({servers:{docs:{url:docs.url},trebell_repository:{command,args},files:{command,args},other:{url:docs.url}}}));
    const found=hook(form(page),"connection.found");await expect(found).toContainText("4 servers in it");await expect(found.getByRole("checkbox")).toHaveCount(4);await found.getByRole("checkbox").nth(3).uncheck();await expect(save(page)).toHaveText("Add 3");await save(page).click();
    await expect(wrong(page)).toHaveText("trebell_repositoryTrebell Code uses this name itself.");await expect(found.getByRole("checkbox")).toHaveCount(2);await found.getByRole("checkbox").first().uncheck();await expect(save(page)).toHaveText("Add 1");await save(page).click();
    await expect(form(page)).toHaveCount(0);await state(page,"docs","works");await state(page,"files","works");expect((await servers()).map(({name})=>name)).toEqual(["docs","files"]);
  });
});

test("CONNECT-KEYS-01 b and c: a service that wants a key has a field for it that tries it before it is kept, and a variable this computer lacks says so",async({page})=>{
  await app(page,async({web,change,servers,home})=>{
    const tracker=await web({bearer:"right-key-1"});await change({action:"add",server:{name:"lacking",kind:"web",url:tracker.url,headers:[{name:"X-Docs",value:"${DOCS_TOKEN}"}],variables:[{name:"DOCS_TOKEN",from:"computer"}]}});await open(page);
    await add(page,tracker.url);await field(page,"name").fill("tracker");await save(page).click();await state(page,"tracker","no-key");await expect(about(page,"tracker")).toContainText("It wants a key. Until then threads go without it.");const key=hook(entry(page,"tracker"),"settings.key");
    await line(page,"tracker").click();await hook(entry(page,"tracker"),"connection.main").click();await expect(hook(key,"settings.keyField")).toBeFocused();await page.keyboard.type("wrong-key-1");expect(await page.evaluate(()=>document.documentElement.outerHTML)).not.toContain("wrong-key-1");await page.keyboard.press("Enter");await expect(key).toHaveAttribute("data-tb-state","refused");await expect(key).toContainText("tracker refused this key.");await expect(key).toContainText("invalid key");expect((await servers())[1].variables).toEqual([]);
    await hook(key,"settings.keyField").fill("right-key-1");await hook(key,"settings.keySave").click();await state(page,"tracker","works");await expect(key).toHaveAttribute("data-tb-state","saved");expect(await page.evaluate(()=>document.documentElement.outerHTML)).not.toContain("right-key-1");
    await hook(key,"settings.keyRemove").click();const ask=hook(page,"dialog.removeKey");await expect(ask).toContainText("Threads go without tracker until a key is saved again.");await hook(ask,"dialog.confirm").click();await state(page,"tracker","no-key");
    await line(page,"lacking").click();await expect(about(page,"lacking")).toHaveText("DOCS_TOKEN is not set. Until then threads go without it. One you set now counts after Trebell Code restarts.");await hook(entry(page,"lacking"),"connection.edit").click();await expect(variable(page,"DOCS_TOKEN")).toHaveAttribute("data-tb-set","false");await expect(variable(page,"DOCS_TOKEN")).toContainText("Not set on this computer");
    await hook(form(page),"settings.formCancel").click();await expect(hook(entry(page,"lacking"),"connection.edit")).toBeFocused();expect(await readFile(join(home,"connection-secrets.json"),"utf8")).not.toContain("right-key-1");
  });
});

test("CONNECT-KEYS-01 e, SETTINGS-WINDOW-01: secrets in a file that cannot be read are said at the server that wants one, and a half filled form asks before Settings closes",async({page})=>{
  await app(page,async({web,servers,home})=>{
    const tracker=await web({bearer:"right-key-1"}),leave=hook(page,"dialog.leave");await open(page);await add(page,tracker.url);await field(page,"name").fill("tracker");await hook(page,"modal.close").click();await expect(leave).toBeVisible();await leave.getByRole("button",{name:"Keep editing"}).click();
    await expect(field(page,"name")).toHaveValue("tracker");await save(page).click();await state(page,"tracker","no-key");const key=hook(entry(page,"tracker"),"settings.key");await expect(key).toHaveAttribute("data-tb-state","unreadable");await expect(key).toContainText("connection-secrets.json (it is not valid JSON)");
    expect(await servers()).toHaveLength(1);expect(await readFile(join(home,"connection-secrets.json"),"utf8")).toBe("{ broken");
  },{files:{"connection-secrets.json":"{ broken"}});
});
