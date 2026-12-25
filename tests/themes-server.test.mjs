// The server's part of themes (docs/ui-spec/09-settings.md SETTINGS-THEMES-01, SETTINGS-LIBRARY-01, S3-15): one reader for every way a theme file
// comes in, what the themes folder could not use, the fields a classic window does not know, and the library of themes others made.
import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { existsSync } from "node:fs";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { localThemeReader, readThemeFiles } from "../src/environment-themes.mjs";
import { createGuiServer } from "../src/gui-server.mjs";
import { keptThemes } from "../src/new-settings.mjs";
import { fetchThemes, LibraryFailed, searchThemes } from "../src/theme-library.mjs";
import { readTheme, solidColour, themeOf } from "../src/theme-reading.mjs";
import { zipOf } from "./fixtures/zip.mjs";

const VSCODE=`\uFEFF{
  // Written by hand.
  "name": "Evening", "type": "dark",
  "colors": {"editor.background": "#1d2021", "editor.foreground": "#ebdbb2", "sideBar.background": "#1A1C1D", "panel.border": "#ffffff20", "focusBorder": "#83a598", "descriptionForeground": "#a89984", "errorForeground": "#fb4934",},
  "tokenColors": [
    {"scope": "comment, punctuation.definition.comment", "settings": {"foreground": "#928374"}},
    {"scope": ["keyword", "storage.type"], "settings": {"foreground": "#fb4934"}},
    {"scope": "string", "settings": {"foreground": "#000000"}}, {"scope": "string", "settings": {"foreground": "#b8bb26"}},
    {"scope": "entity.name", "settings": {"foreground": "#8ec07c"}}, {"scope": "source.js entity.name.function", "settings": {"foreground": "#ff0000"}},
  ],
}`;

test("SETTINGS-THEMES-01: a theme made for VS Code gives its window and code colours, whatever its comments, commas, byte order mark and see-through colours",()=>{
  const {theme,missing}=readTheme(VSCODE,{id:"evening"});
  assert.deepEqual(theme,{id:"evening",name:"Evening",appearance:"dark",canvas:"#1d2021",accent:"#83a598",colors:{foreground:"#ebdbb2",error:"#fb4934"},roles:{"text-3":"#a89984",sidebar:"#1a1c1d",border:"#393c3d"},
    code:{text:"#ebdbb2",comment:"#928374",keyword:"#fb4934",string:"#b8bb26",function:"#8ec07c",sign:"#fb4934"}},"a sign has the colour of keywords where nothing names its own");
  assert.equal(missing,null);assert.equal(readTheme('{"include":"./base.json","colors":{"editor.background":"#fff"}}').missing,"./base.json");
  // One Trebell Code wrote comes back as it was, and so does one it keeps already.
  assert.deepEqual(themeOf(JSON.parse(JSON.stringify(theme)),{id:"evening"}),theme);
  for(const [text,why] of [["{no","not-json"],["[]","not-json"],['{"accent":"#fff"}',"no-background"]])assert.throws(()=>readTheme(text),error=>error.why===why,text);
  assert.deepEqual(["#fff","#FFF8","#11223344","#1234","red",7].map(colour=>solidColour(colour,"#000000")),["#ffffff","#888888","#05090e","#05090e",null,null]);
});

test("SETTINGS-THEMES-01 g: the folder gives a file with a byte order mark, names every file ending in .json it could not use with why, and says nothing of another",async t=>{
  const folder=await mkdtemp(join(tmpdir(),"trebell-themes-"));t.after(()=>rm(folder,{recursive:true,force:true}));const put=(name,text)=>writeFile(join(folder,name),text),pad=bytes=>`{"canvas":"#101010","pad":"${"x".repeat(bytes-29)}"}`;
  await put("evening.json",VSCODE);await put("midnight.json","{}");await put("draft.json",'{"name":"Draft"}');await put("large.json",pad(97*1024));await put("broken.json","{");await put("notes.txt","{");await mkdir(join(folder,"sub.json"));
  const read=await readThemeFiles(localThemeReader(folder));
  assert.deepEqual(read.themes.map(({id,name,code,tokenColors,colors})=>[id,name,code.string,tokenColors,colors["panel.border"]]),[["evening","Evening","#b8bb26",undefined,"#393c3d"]]);
  assert.deepEqual(read.unusable.map(({file,why})=>[file,why]),[["broken.json","not-json"],["draft.json","no-background"],["large.json","too-large"],["midnight.json","name"],["sub.json","not-a-file"]]);
  const full=await mkdtemp(join(tmpdir(),"trebell-themes-"));t.after(()=>rm(full,{recursive:true,force:true}));for(let at=1;at<=6;at++)await writeFile(join(full,`t${at}.json`),pad(95*1024));
  const {themes,unusable}=await readThemeFiles(localThemeReader(full));assert.deepEqual([themes.length,unusable.map(({file,why})=>[file,why])],[5,[["t6.json","no-room"]]]);
  for(let at=1;at<=26;at++)await writeFile(join(full,`t${at}.json`),"{}");assert.deepEqual((await readThemeFiles(localThemeReader(full))).unusable.filter(({why})=>why==="too-many").length,2);
});

test("SETTINGS-THEMES-01 f: a theme edited in the classic UI keeps the colours and the origin it does not know, and one the new UI empties loses them",()=>{
  const saved=[{id:"a",name:"Evening",canvas:"#101010",roles:{border:"#222222"},code:{text:"#eeeeee"},from:{id:"x.y"}}];
  assert.deepEqual(keptThemes([{id:"a",name:"Night",canvas:"#000000"},{id:"b",canvas:"#ffffff"}],saved),[{...saved[0],name:"Night",canvas:"#000000"},{id:"b",canvas:"#ffffff"}]);
  assert.deepEqual(keptThemes([{id:"a",canvas:"#000000",roles:{},code:{}}],saved),[{id:"a",canvas:"#000000",roles:{},code:{},from:{id:"x.y"}}]);
});

// The library, played by hand: icons is a set of icons, evening holds a dark and a light theme.
function library({change=()=>{},pages=null}={}){
  const LIB="https://open-vsx.org",asked=[],manifest=(contributes,more={})=>JSON.stringify({name:"evening",displayName:"Evening",license:"MIT",contributes,...more});
  const evening=manifest({themes:[{label:"Evening",uiTheme:"vs-dark",path:"./themes/dark.json"},{label:"Evening Light",uiTheme:"vs",path:"themes/light.json"}]});
  const packed=zipOf({"extension/package.json":evening,"extension/themes/dark.json":VSCODE,"extension/themes/light.json":'{"colors":{"editor.background":"#ffffff"}}',"extension/run.js":"throw 1"});
  const items=[{namespace:"icons",name:"material",version:"1.0.0",downloadCount:9},{namespace:"example",name:"evening",version:"1.4.0",displayName:"Evening",description:"A calm dark theme",downloadCount:7}];
  const answers={
    [`${LIB}/api/icons/material/1.0.0/file/package.json`]:manifest({iconThemes:[{id:"m"}]}),[`${LIB}/api/example/evening/1.4.0/file/package.json`]:evening,
    [`${LIB}/api/example/evening`]:JSON.stringify({version:"1.4.0",files:{download:`${LIB}/files/evening.vsix`,sha256:`${LIB}/files/evening.sha256`}}),
    [`${LIB}/files/evening.vsix`]:packed,[`${LIB}/files/evening.sha256`]:createHash("sha256").update(packed).digest("hex")+"\n",
  };
  change(answers,LIB);
  return {asked,fetchImpl:async url=>{
    asked.push(String(url));const search=/\/api\/-\/search\?(.*)$/.exec(url);
    if(search){const at=Number(new URLSearchParams(search[1]).get("offset")),all=pages??items;return new Response(JSON.stringify({extensions:all.slice(at,at+24),totalSize:all.length}))}
    const answer=answers[url];if(answer instanceof Error)throw answer;return answer===undefined?new Response("",{status:404}):new Response(answer);
  }};
}

test("SETTINGS-LIBRARY-01: a search leaves out the sets of icons, names each theme's maker, downloads and licence, and sorts by downloads until something is typed",async()=>{
  const {asked,fetchImpl}=library();
  assert.deepEqual(await searchThemes({fetchImpl}),{themes:[{id:"example.evening",name:"Evening",by:"example",about:"A calm dark theme",downloads:7,licence:"MIT",version:"1.4.0"}],total:2,next:null});
  const sorted=()=>asked.filter(url=>url.includes("/search?")).map(url=>{const search=new URL(url).searchParams;return [search.get("sortBy"),search.get("query"),search.get("category")]});
  await searchThemes({query:" calm ",fetchImpl});assert.deepEqual(sorted(),[["downloadCount",null,"Themes"],["relevance","calm","Themes"]]);
  assert.equal(asked.filter(url=>url.endsWith("package.json")).length,2,"a version's own file is read once");
  // A page that is nothing but icons is filled from the next one.
  const many=library({pages:[...Array(24).fill({namespace:"icons",name:"material",version:"1.0.0"}),{namespace:"example",name:"evening",version:"1.4.0"}]});assert.deepEqual((await searchThemes({fetchImpl:many.fetchImpl})).themes.map(({id})=>id),["example.evening"]);
});

test("SETTINGS-LIBRARY-01 b: a package gives each of its colour themes with where it came from, and nothing else of it is kept",async()=>{
  const {fetchImpl}=library(),{themes}=await fetchThemes({id:"example.evening",fetchImpl}),from={library:"open-vsx",id:"example.evening",version:"1.4.0",licence:"MIT"};
  assert.deepEqual(themes.map(({id,name,appearance,canvas,from:origin})=>[id,name,appearance,canvas,origin]),[["example.evening.1","Evening","dark","#1d2021",from],["example.evening.2","Evening Light","light","#ffffff",from]]);assert.equal(JSON.stringify(themes).includes("throw"),false);
});

test("SETTINGS-LIBRARY-01: a library that is away, a package that is not the one listed, holds no colours, too many or too much is refused with why",async()=>{
  const refused=async(change,id="example.evening")=>{try{await fetchThemes({id,fetchImpl:library({change}).fetchImpl});return null}catch(error){assert.ok(error instanceof LibraryFailed,String(error?.stack));return error.code}},file="/files/evening.vsix",without=(answers,LIB)=>{delete answers[LIB+"/files/evening.sha256"];answers[LIB+"/api/example/evening"]=JSON.stringify({version:"1.4.0",files:{download:LIB+file}})};
  assert.equal(await refused(()=>{},"no such thing"),"gone");assert.equal(await refused(()=>{},"example.other"),"gone");
  assert.equal(await refused((answers,LIB)=>{answers[LIB+file]=new Error("getaddrinfo ENOTFOUND")}),"away");
  assert.equal(await refused((answers,LIB)=>{answers[LIB+file]=zipOf({"extension/package.json":"{}"})}),"damaged");
  assert.equal(await refused((answers,LIB)=>{without(answers,LIB);answers[LIB+file]=zipOf({"extension/package.json":"{}"})}),"no-colours");
  assert.equal(await refused((answers,LIB)=>{without(answers,LIB);answers[LIB+file]=Buffer.from("no archive")}),"damaged");
  assert.equal(await refused((answers,LIB)=>{without(answers,LIB);answers[LIB+file]=zipOf({"extension/package.json":JSON.stringify({contributes:{themes:Array(31).fill({label:"a",path:"a.json"})}})})}),"too-many");
  assert.equal(await refused((answers,LIB)=>{answers[LIB+file]=Buffer.alloc(20*1024*1024+1)}),"too-large");
  assert.equal(await refused((answers,LIB)=>{answers[LIB+"/api/example/evening"]=JSON.stringify({version:"1.4.0",files:{download:"https://elsewhere.example/evening.vsix"}})}),"gone","a package comes from the library alone");
});

test("SETTINGS-THEMES-01, SETTINGS-LIBRARY-01 c: the routes give the folder with what it could not use, make it when it is asked for, and pass the library's failure on",async t=>{
  const home=await mkdtemp(join(tmpdir(),"trebell-themes-server-")),env={...process.env,TREBELL_HOME:join(home,"trebell"),HOME:home,USERPROFILE:home,TREBELL_HISTORY_DISABLE_CLAUDE:"1"};delete env.CLAUDE_CONFIG_DIR;
  const port=async()=>{const server=createServer();await new Promise(resolve=>server.listen(0,"127.0.0.1",resolve));const {port}=server.address();await new Promise(resolve=>server.close(resolve));return port};
  const {fetchImpl,asked}=library(),gui=await createGuiServer({port:await port(),appPort:await port(),mock:true,env,fetchFn:async(url,options)=>String(url).startsWith("https://open-vsx.org/")?fetchImpl(url,options):new Response("",{status:503})});t.after(async()=>{await gui.close();await rm(home,{recursive:true,force:true,maxRetries:20,retryDelay:100})});
  const api=async(path,body)=>{const response=await fetch(gui.url+path,body===undefined?{}:{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(body)});return [response.status,await response.json()]};
  const [,before]=await api("/api/environment/themes?id=");assert.deepEqual([before.themes,before.unusable,existsSync(before.directory)],[[],[],false]);
  assert.deepEqual(await api("/api/environment/themes",{make:true}),[200,{directory:before.directory}]);assert.equal(existsSync(before.directory),true);await writeFile(join(before.directory,"evening.json"),VSCODE);await writeFile(join(before.directory,"draft.json"),"{}");
  const [,after]=await api("/api/environment/themes?id=");assert.deepEqual([after.themes.map(({id})=>id),after.unusable],[["evening"],[{file:"draft.json",why:"no-background",bytes:2}]]);
  assert.equal(asked.length,0,"the library is not asked until somebody searches it");assert.equal((await api("/api/themes/library?q=calm&from=0"))[1].themes[0].id,"example.evening");assert.equal((await api("/api/themes/library",{id:"example.evening"}))[1].themes.length,2);
  const [status,failed]=await api("/api/themes/library",{id:"example.gone"});assert.deepEqual([status,failed.code],[404,"gone"]);
});
