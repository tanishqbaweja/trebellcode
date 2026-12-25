import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { runInNewContext } from "node:vm";
import { CLASSIC_APPEARANCE_KEY, resolveTheme, startingAppearance } from "../ui-next/src/appearance/appearance.ts";
import { describeError, errorReport, pageAddress, STACK_LINES } from "../ui-next/src/app/error-report.ts";
import { HOME, parseRoute, routePath, sameRoute } from "../ui-next/src/router/routes.ts";
import { nextKey } from "../ui-next/src/storage/next-storage.ts";

// The new UI's foundations that later items build on: its routes, its store, the error screen's report and the appearance rule.

const BASE="/next/";

test("each route has an address under /next/ that names it, and an address that names no screen is none",()=>{
  const cases=[
    ["/next/",HOME],["/next",HOME],
    ["/next/thread/th-41",{name:"thread",threadId:"th-41"}],["/next/thread/th-41/",{name:"thread",threadId:"th-41"}],
    ["/next/thread/a%2Fb%20c",{name:"thread",threadId:"a/b c"}],
    ["/next/gallery",{name:"gallery",entry:null}],["/next/gallery/crash",{name:"gallery",entry:"crash"}],
  ];
  for(const [path,route] of cases)assert.deepEqual(parseRoute(path,BASE),route,path);
  for(const path of ["/","/nextish","/next/thread","/next/thread/th-1/turns","/next/settings","/next/gallery/a/b","/next/thread/%E0%A4%A"])assert.equal(parseRoute(path,BASE),null,path);
  for(const route of [HOME,{name:"thread",threadId:"a/b c?#"},{name:"gallery",entry:null},{name:"gallery",entry:"error-screen"}]){
    const path=routePath(route,BASE);
    assert.ok(path.startsWith(BASE),path);
    assert.deepEqual(parseRoute(path,BASE),route,path);
    assert.ok(sameRoute(parseRoute(path,BASE),route));
  }
  assert.equal(routePath(HOME,BASE),"/next/");
  assert.equal(sameRoute({name:"thread",threadId:"a"},{name:"thread",threadId:"b"}),false);
});

// A storage that records what is written, as the browser's local and session storage hold it.
function memoryStorage(initial={}){
  const values=new Map(Object.entries(initial)),writes=[];
  return {writes,values,getItem:key=>values.has(key)?values.get(key):null,setItem:(key,value)=>{writes.push(key);values.set(key,String(value))}};
}

test("the store keeps the connection and empty threads, turns and items, read through selectors, and the panel's state per window",async t=>{
  const session=memoryStorage({[nextKey("panel")]:JSON.stringify({state:"docked"})});
  const before=Object.getOwnPropertyDescriptor(globalThis,"sessionStorage");
  Object.defineProperty(globalThis,"sessionStorage",{value:session,configurable:true});
  t.after(()=>{if(before)Object.defineProperty(globalThis,"sessionStorage",before);else delete globalThis.sessionStorage});
  const {createTrebellStore,itemKey,turnKey,selectConnectionStatus,selectItemKeys,selectPanel,selectThread,selectThreadOrder,selectTurnKeys,INITIAL_CONNECTION}=await import("../ui-next/src/store/store.ts");
  const store=createTrebellStore();
  const state=store.getState();
  assert.deepEqual({threads:state.threads,turns:state.turns,items:state.items},{threads:{byId:{},order:[]},turns:{byKey:{},byThread:{}},items:{byThread:{}}});
  assert.equal(selectConnectionStatus(state),"connecting");
  assert.deepEqual(state.connection,INITIAL_CONNECTION);
  assert.equal(selectPanel(state),"docked","the window's stored panel state");
  assert.equal(selectThread("th-1")(state),null);
  assert.equal(selectTurnKeys("th-1")(state),selectTurnKeys("th-2")(state),"an empty list is one object, so a selector reads as unchanged");
  assert.equal(selectItemKeys("th-1","tu-1")(state).length,0);
  assert.equal(selectThreadOrder(state).length,0);
  // An item is named by its thread's, its turn's and its own id together (WIRE-SHAPE-01): ids with separators in them stay apart.
  assert.notEqual(itemKey("a","b|c","d"),itemKey("a|b","c","d"));
  assert.notEqual(itemKey("th","tu","call_1"),itemKey("th","tu-2","call_1"));
  assert.notEqual(turnKey("a","bc"),turnKey("ab","c"));
  state.patchConnection({status:"ready",hello:"noHello"});
  assert.deepEqual({status:store.getState().connection.status,hello:store.getState().connection.hello,features:store.getState().connection.features},{status:"ready",hello:"noHello",features:[]});
  assert.equal(store.getState().threads,state.threads,"a change to the connection leaves the other slices as they were");
  store.getState().setPanel("closed");
  assert.equal(selectPanel(store.getState()),"closed");
  assert.deepEqual(session.writes,[nextKey("panel")]);
  assert.equal(session.values.get(nextKey("panel")),JSON.stringify({state:"closed"}));
});

test("the error report holds the error, 40 lines of its stack, the address without its query, the build, the server's version, the time and the platform",()=>{
  const error=new Error("Cannot read the thread");
  error.stack=["Error: Cannot read the thread",...Array.from({length:60},(_,index)=>`    at frame${index} (app.js:${index}:1)`)].join("\n");
  const report=errorReport({error,address:pageAddress({origin:"http://127.0.0.1:3210",pathname:"/next/thread/th-1"}),build:"2.1.6+abc.20261210T000000Z",serverVersion:"2.1.6",time:new Date("2026-12-10T10:00:00.000Z"),platform:"Win32"});
  const lines=report.split("\n");
  assert.equal(lines[0],"Trebell Code new UI error report");
  assert.equal(lines[1],"Error: Error: Cannot read the thread");
  assert.equal(lines.filter(line=>/^ {4}at frame\d+/.test(line)).length,STACK_LINES-1,"the stack's first 40 lines, its first line the error's own");
  assert.ok(report.includes("    at frame38 ")&&!report.includes("    at frame39 "));
  for(const line of ["Address: http://127.0.0.1:3210/next/thread/th-1","Build: 2.1.6+abc.20261210T000000Z","Server version: 2.1.6","Time: 2026-12-10T10:00:00.000Z","Platform: Win32"])assert.ok(lines.includes(line),line);
  const plain=errorReport({error:"a thrown string",address:"http://127.0.0.1:3210/next/",build:"b",serverVersion:null,time:new Date(0),platform:null});
  assert.match(plain,/^Error: Error: a thrown string$/m);
  assert.match(plain,/^Stack: none$/m);
  assert.match(plain,/^Server version: not known$/m);
  assert.match(plain,/^Platform: not known$/m);
  assert.deepEqual(describeError({name:"TypeError",message:"x is not a function"}),{name:"TypeError",message:"x is not a function",stack:null});
});

// The first frame's appearance is set by the script in ui-next/index.html before the stylesheets load, and kept by
// src/appearance/appearance.ts after: both follow one rule, which these cases hold them to.
async function firstFrameScript(){
  const html=await readFile(new URL("../ui-next/index.html",import.meta.url),"utf8");
  const scripts=[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(match=>match[1]);
  assert.equal(scripts.length,1,"index.html has one inline script");
  return scripts[0];
}
function runFirstFrame(script,storage,prefersDark){
  const attributes={},style={colorScheme:undefined,set:{},setProperty(name,value){this.set[name]=value}};
  const root={setAttribute:(name,value)=>{attributes[name]=String(value)},getAttribute:name=>attributes[name]??null,style};
  const window={matchMedia:prefersDark===null?undefined:query=>({matches:query==="(prefers-color-scheme: dark)"?prefersDark:!prefersDark})};
  runInNewContext(script,{document:{documentElement:root},localStorage:storage,window,JSON});
  return {theme:attributes["data-theme"],hook:attributes["data-tb-theme"],colorScheme:style.colorScheme,...(Object.keys(style.set).length?{tokens:style.set}:{}),...(attributes["data-tb-density"]?{density:attributes["data-tb-density"]}:{})};
}

test("the first frame takes the new UI's own appearance, seeded once from the classic's key, which it never writes, and index.html's script and the app agree",async()=>{
  const script=await firstFrameScript();
  const own=nextKey("appearance");
  assert.equal(own,"trebell-next:appearance");
  assert.ok(script.includes(`"${own}"`)&&script.includes(`"${CLASSIC_APPEARANCE_KEY}"`),"the script reads the same keys");
  const stored=[
    {},
    {[own]:JSON.stringify({mode:"light",theme:"default"})},
    {[own]:JSON.stringify({mode:"dark",theme:"default"}),[CLASSIC_APPEARANCE_KEY]:JSON.stringify({mode:"light",theme:"dark"})},
    {[own]:JSON.stringify({mode:"system",theme:"default"}),[CLASSIC_APPEARANCE_KEY]:JSON.stringify({mode:"light",theme:"dark"})},
    {[own]:"not json",[CLASSIC_APPEARANCE_KEY]:JSON.stringify({mode:"light",theme:"midnight"})},
    {[own]:JSON.stringify({mode:"sepia"}),[CLASSIC_APPEARANCE_KEY]:JSON.stringify({mode:"dark",theme:"dark"})},
    {[CLASSIC_APPEARANCE_KEY]:JSON.stringify({mode:"light",theme:"dark"})},
    {[CLASSIC_APPEARANCE_KEY]:JSON.stringify({mode:"dark",theme:"black"})},
    {[CLASSIC_APPEARANCE_KEY]:JSON.stringify({mode:"system",theme:"dark"})},
    {[CLASSIC_APPEARANCE_KEY]:"not json"},
    {[CLASSIC_APPEARANCE_KEY]:JSON.stringify("light")},
  ];
  for(const initial of stored)for(const prefersDark of [true,false,null]){
    const label=JSON.stringify(initial)+" prefers dark "+prefersDark;
    const page=memoryStorage(initial),app=memoryStorage(initial);
    const frame=runFirstFrame(script,page,prefersDark);
    const {mode}=startingAppearance(app);
    const theme=resolveTheme(mode,prefersDark);
    assert.deepEqual(frame,{theme,hook:theme,colorScheme:theme},label);
    assert.deepEqual(page.writes,app.writes,label+": both write the same");
    assert.ok(page.writes.every(key=>key===own),label+": only the new UI's own key is written");
    assert.equal(page.values.get(CLASSIC_APPEARANCE_KEY),initial[CLASSIC_APPEARANCE_KEY],label+": the classic's key is as it was");
    assert.deepEqual([...page.values.entries()].sort(),[...app.values.entries()].sort(),label);
  }
  // A first run with the classic light: the new UI's key says light from then on, and a later change of the classic's key is not read.
  const first=memoryStorage({[CLASSIC_APPEARANCE_KEY]:JSON.stringify({mode:"light",theme:"dark"})});
  assert.equal(runFirstFrame(script,first,true).theme,"light");
  assert.equal(first.values.get(own),JSON.stringify({mode:"light"}));
  first.values.set(CLASSIC_APPEARANCE_KEY,JSON.stringify({mode:"dark",theme:"dark"}));
  assert.equal(runFirstFrame(script,first,true).theme,"light");
  assert.deepEqual(first.writes,[own],"seeded once");
});
test("SETTINGS-LOOK-01 e, SETTINGS-TYPE-01 f: the first frame has the kept look's colours in the mode it shows, its faces, its sizes and its spacing",async()=>{
  const script=await firstFrameScript(),look={mode:"system",of:"x",dark:{theme:"midnight",tokens:{canvas:"#06070d",broken:7}},light:{theme:"black",tokens:{canvas:"#ffffff"}},type:{"font-mono":'"Cascadia Mono", monospace',"fs-code":"14px"},density:"compact",width:"wide"};
  const frame=(kept,dark)=>runFirstFrame(script,memoryStorage({[nextKey("appearance")]:JSON.stringify(kept)}),dark),type={"--font-mono":'"Cascadia Mono", monospace',"--fs-code":"14px"};
  assert.deepEqual(frame(look,true),{theme:"dark",hook:"dark",colorScheme:"dark",tokens:{...type,"--canvas":"#06070d"},density:"compact"});
  assert.deepEqual(frame(look,false).tokens,{...type,"--canvas":"#ffffff"});assert.equal(frame({mode:"dark"},false).tokens,undefined);
});

