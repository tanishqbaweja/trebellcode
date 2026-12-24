import test from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { mkdtemp, readdir, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { parse } from "@babel/parser";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { createServer as createViteServer } from "vite";

// The new UI's strings check (PRIN-VOICE-01, PRIN-VOICE-03): every string the new UI shows comes from its string module
// (ui-next/src/strings/strings.ts) by id. Two checks hold it. The source check reads every component and fails on visible text written
// in it: JSX text, a literal shown as a child, or a literal in an attribute a person sees or hears (title, alt, placeholder, the aria
// labels). The drawing check draws every entry of the gallery (ui-next/src/gallery/entries.tsx), the app itself on each of its routes
// and the error boundary's screen as the app's own build does, through Vite with the new UI's config, and fails on any text or visible
// attribute that is not one of the module's strings, also text a component holds in a variable; text inside an element marked
// data-tb-data is data (the model's, the server's, an error's own words) and is left out. Every component file must be reached from
// what the drawing check draws.

const repoRoot=fileURLToPath(new URL("..",import.meta.url));
const uiRoot=join(repoRoot,"ui-next");
const VISIBLE_ATTRIBUTES=new Set(["title","alt","placeholder","label","aria-label","aria-description","aria-roledescription","aria-valuetext","aria-placeholder"]);
const SKIPPED_KEYS=new Set(["loc","start","end","extra","leadingComments","trailingComments","innerComments"]);

// The literal text a JSX child or a visible attribute shows: a string or template literal, written as it is or through a condition
// (a ? "x" : "y", a && "x"). A call such as t("id") is the string module's, and is not looked into.
function shownLiterals(node){
  if(!node)return [];
  switch(node.type){
    case "StringLiteral":return /\S/.test(node.value)?[node]:[];
    case "TemplateLiteral":return node.quasis.some(quasi=>/\S/.test(quasi.value.cooked??quasi.value.raw))?[node]:[];
    case "ConditionalExpression":return [...shownLiterals(node.consequent),...shownLiterals(node.alternate)];
    case "LogicalExpression":return [...shownLiterals(node.left),...shownLiterals(node.right)];
    case "JSXExpressionContainer":case "TSAsExpression":case "TSSatisfiesExpression":case "TSNonNullExpression":case "ParenthesizedExpression":return shownLiterals(node.expression);
    default:return [];
  }
}
const literalText=node=>node.type==="StringLiteral"?node.value:node.type==="TemplateLiteral"?node.quasis.map(quasi=>quasi.value.cooked??quasi.value.raw).join("{}"):String(node.value??"");
const attributeName=node=>node.name?.type==="JSXNamespacedName"?`${node.name.namespace.name}:${node.name.name.name}`:String(node.name?.name??"");
const isDocumentTitle=node=>node?.type==="MemberExpression"&&node.object?.type==="Identifier"&&node.object.name==="document"&&node.property?.name==="title";

/** Visible text written in a component's source, with its line. */
export function textWrittenIn(source,file){
  const program=parse(source,{sourceType:"module",plugins:["jsx","typescript"]}).program,found=[];
  const report=(node,text)=>found.push({file,line:node.loc.start.line,text:String(text).trim()});
  const visit=(node,parent)=>{
    if(!node||typeof node.type!=="string")return;
    if(node.type==="JSXText"&&/\S/.test(node.value))report(node,node.value);
    if(node.type==="JSXExpressionContainer"&&(parent?.type==="JSXElement"||parent?.type==="JSXFragment"))for(const literal of shownLiterals(node.expression))report(literal,literalText(literal));
    if(node.type==="JSXAttribute"&&VISIBLE_ATTRIBUTES.has(attributeName(node)))for(const literal of shownLiterals(node.value))report(literal,literalText(literal));
    if(node.type==="AssignmentExpression"&&isDocumentTitle(node.left))for(const literal of shownLiterals(node.right))report(literal,literalText(literal));
    for(const [key,value] of Object.entries(node)){
      if(SKIPPED_KEYS.has(key))continue;
      if(Array.isArray(value))for(const child of value)visit(child,node);
      else if(value&&typeof value==="object")visit(value,node);
    }
  };
  visit(program,null);
  return found;
}

const ENTITIES={amp:"&",lt:"<",gt:">",quot:'"',apos:"'",nbsp:" "};
const decode=text=>text.replace(/&(#x[0-9a-f]+|#\d+|\w+);/gi,(whole,name)=>name[0]==="#"?String.fromCodePoint(name[1].toLowerCase()==="x"?parseInt(name.slice(2),16):Number(name.slice(1))):ENTITIES[name.toLowerCase()]??whole);
const VOID_ELEMENTS=new Set(["area","base","br","col","embed","hr","img","input","link","meta","source","track","wbr"]);

/** The text and visible attribute values markup draws, outside elements marked data-tb-data (whose own attributes still count). */
export function drawnText(html){
  const drawn=[],stack=[{data:false}];
  const tokens=/<!--[\s\S]*?-->|<\/([a-zA-Z][\w:-]*)\s*>|<([a-zA-Z][\w:-]*)((?:\s+[^\s"'>/=]+(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s"'=<>`]+))?)*)\s*(\/?)>|([^<]+)/g;
  for(const [whole,closing,tag,attributes,selfClosing,text] of html.matchAll(tokens)){
    if(whole.startsWith("<!--"))continue;
    const top=stack.at(-1);
    if(closing){if(stack.length>1)stack.pop();continue}
    if(tag){
      const attrs=[...String(attributes||"").matchAll(/([^\s"'>/=]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g)].map(([,name,a,b,c])=>[name.toLowerCase(),decode(a??b??c??"")]);
      if(!top.data)for(const [name,value] of attrs)if(VISIBLE_ATTRIBUTES.has(name)&&/\S/.test(value))drawn.push(value.trim());
      const data=top.data||attrs.some(([name])=>name==="data-tb-data");
      if(!selfClosing&&!VOID_ELEMENTS.has(tag.toLowerCase()))stack.push({data});
      continue;
    }
    if(text!==undefined&&!top.data&&/\S/.test(text))drawn.push(decode(text).trim());
  }
  return drawn;
}

/** Whether a drawn text is one of the module's strings, its placeholders filled with anything. */
function stringMatcher(strings){
  const exact=new Set(),patterns=[];
  for(const entry of Object.values(strings))for(const template of typeof entry==="string"?[entry]:[entry.one,entry.other]){
    if(!/\{\w+\}/.test(template)){exact.add(template);continue}
    patterns.push(new RegExp("^"+template.split(/\{\w+\}/).map(part=>part.replace(/[.*+?^${}()|[\]\\]/g,"\\$&")).join(".+?")+"$","s"));
  }
  return text=>exact.has(text)||patterns.some(pattern=>pattern.test(text));
}

async function sourceFiles(dir,extensions){
  const files=[];
  for(const entry of await readdir(dir,{withFileTypes:true})){
    const path=join(dir,entry.name);
    if(entry.isDirectory())files.push(...await sourceFiles(path,extensions));
    else if(extensions.some(extension=>entry.name.endsWith(extension)))files.push(path);
  }
  return files;
}

test("the source check finds visible text written in a component",()=>{
  const fixture=[
    "export function Written({ open }: { open: boolean }) {",
    "  return <section title=\"Details\"><p>Hello there</p>{\"Shown as a child\"}{open ? `Open` : \"Closed\"}<img alt=\"A picture\" /></section>;",
    "}",
    "export function Taken() {",
    "  return <section title={t(\"panel.name\")} data-tb=\"layout.panel\" className=\"x\" aria-hidden=\"true\">{t(\"panel.noThread\")}{/* a comment */}<img alt=\"\" /></section>;",
    "}",
    "document.title = \"Trebell Code\";",
  ].join("\n");
  assert.deepEqual(textWrittenIn(fixture,"fixture.tsx").map(({line,text})=>`${line}:${text}`),
    ["2:Details","2:Hello there","2:Shown as a child","2:Open","2:Closed","2:A picture","7:Trebell Code"]);
});

test("no component of the new UI writes visible text outside the string module",async()=>{
  const files=await sourceFiles(join(uiRoot,"src"),[".tsx",".ts"]);
  assert.ok(files.some(file=>file.endsWith(".tsx")),"the new UI has components");
  const written=[];
  for(const file of files.filter(file=>!file.endsWith(".d.ts")))written.push(...textWrittenIn(await readFile(file,"utf8"),relative(repoRoot,file).replace(/\\/g,"/")));
  assert.deepEqual(written,[],"visible text written outside ui-next/src/strings/strings.ts:\n"+written.map(item=>`${item.file}:${item.line} ${JSON.stringify(item.text)}`).join("\n"));
});

test("the drawing check finds drawn text and visible attributes that are not the module's strings, and leaves data alone",()=>{
  const matches=stringMatcher({"a":"Right panel","b":{one:"{count} file",other:"{count} files"},"c":"Server version: {version}"});
  const html='<main><p>Right panel</p><p>14 files</p><p>Hello there</p><button aria-label="Close">x</button><img alt=""/>'
    +'<pre data-tb-data="" aria-label="Report">Server version: 2.1.6 and anything else<span title="Not checked">data</span></pre><p>Server version: 2.1.6</p></main>';
  assert.deepEqual(drawnText(html).filter(text=>!matches(text)),["Hello there","Close","x","Report"]);
});

// The app is drawn on each of its routes but the gallery's, whose pages are drawn one by one: a route added to src/router/routes.ts
// fails the check until it is drawn here too.
const APP_ROUTES=[{name:"home"},{name:"thread",threadId:"th-41"}];

// The drawing check: what the new UI draws, drawn as its build draws it, through Vite with the new UI's config: the gallery's index, a
// missing entry and every entry that does not throw; the app itself on each of its routes, shown through the router as a drawing outside
// the browser shows a route; and the screen the app's error boundary shows. Each drawing gives the texts it draws and those of them that
// are not the module's strings. plugins: more Vite plugins, through which a fixture changes the source as Vite reads it.
async function drawEverything({plugins=[]}={}){
  const home=await mkdtemp(join(tmpdir(),"trebell-ui-next-strings-"));
  const vite=await createViteServer({configFile:join(uiRoot,"vite.config.ts"),root:uiRoot,logLevel:"silent",clearScreen:false,appType:"custom",cacheDir:join(home,"vite-cache"),
    server:{middlewareMode:true,hmr:false,ws:false,watch:null},optimizeDeps:{noDiscovery:true,include:[]},plugins});
  try{
    const {strings}=await vite.ssrLoadModule("/src/strings/strings.ts");
    const {default:Gallery}=await vite.ssrLoadModule("/src/gallery/Gallery.tsx");
    const {GALLERY_ENTRIES}=await vite.ssrLoadModule("/src/gallery/entries.tsx");
    const {App}=await vite.ssrLoadModule("/src/app/App.tsx");
    const {navigate}=await vite.ssrLoadModule("/src/router/router.ts");
    const {AppErrorBoundary}=await vite.ssrLoadModule("/src/app/AppErrorBoundary.tsx");
    const matches=stringMatcher(strings),drawings=[];
    const draw=(name,element)=>{const texts=drawnText(renderToStaticMarkup(element));drawings.push({name,texts,unlisted:texts.filter(text=>!matches(text))})};
    for(const entry of [null,"no-such-entry",...GALLERY_ENTRIES.filter(item=>!item.throws).map(item=>item.id)])draw(entry===null?"the gallery's index":`the gallery's ${entry}`,createElement(Gallery,{entry}));
    for(const route of APP_ROUTES){navigate(route);draw(`the app on its ${route.name} route`,createElement(App))}
    // A server render runs no error boundary, so the boundary is made in the state a failure while drawing leaves it in, and drawn as
    // it then draws.
    const boundary=new AppErrorBoundary({children:null});
    boundary.state=AppErrorBoundary.getDerivedStateFromError(new Error("A failure the strings check draws"));
    draw("the error boundary's screen",boundary.render());
    return drawings;
  }finally{
    await vite.close();await rm(home,{recursive:true,force:true,maxRetries:8,retryDelay:100});
  }
}

test("every gallery entry, the app on each of its routes and the error boundary's screen, drawn as the new UI's build draws them, show only the string module's strings, apart from data they mark",{timeout:120_000},async()=>{
  const routes=[...(await readFile(join(uiRoot,"src","router","routes.ts"),"utf8")).matchAll(/readonly name: "(\w+)"/g)].map(match=>match[1]);
  assert.deepEqual(routes.sort(),[...APP_ROUTES.map(route=>route.name),"gallery"].sort(),"every route is drawn: the app on each, the gallery page by page");
  const drawings=await drawEverything();
  assert.ok(drawings.length>=9,"the gallery's entries, the app's routes and the error screen");
  for(const name of ["the app on its home route","the app on its thread route","the error boundary's screen"])assert.ok(drawings.some(drawing=>drawing.name===name),name+" is drawn");
  for(const {name,texts,unlisted} of drawings){
    assert.ok(texts.length>0,`${name} draws text`);
    assert.deepEqual(unlisted,[],`${name} draws text that is not the module's`);
  }
});

// The files the drawing check draws from. Every component file of the new UI is reached from one of them through its imports, so no part
// draws text the check never draws: a part that only src/main.tsx draws, or that nothing draws, fails.
const DRAWN_FROM=["src/gallery/Gallery.tsx","src/app/App.tsx","src/app/AppErrorBoundary.tsx"];

// The modules of the new UI a module imports, statically or by import() of a name written out, as paths.
function localImports(file,source){
  const names=[];
  const visit=node=>{
    if(!node||typeof node.type!=="string")return;
    if(/^(Import|ExportNamed|ExportAll)Declaration$/.test(node.type)&&node.source)names.push(node.source.value);
    if(node.type==="CallExpression"&&node.callee.type==="Import"&&node.arguments[0]?.type==="StringLiteral")names.push(node.arguments[0].value);
    for(const [key,value] of Object.entries(node))if(!SKIPPED_KEYS.has(key))for(const child of [value].flat())if(child&&typeof child==="object")visit(child);
  };
  visit(parse(source,{sourceType:"module",plugins:["jsx","typescript"]}).program);
  return names.filter(name=>name.startsWith(".")).map(name=>{
    const base=join(dirname(file),name);
    return [base,base+".ts",base+".tsx",join(base,"index.ts"),join(base,"index.tsx")].find(path=>/\.tsx?$/.test(path)&&existsSync(path));
  }).filter(Boolean);
}

test("every component of the new UI is reached from what the drawing check draws",async()=>{
  const reached=new Set(),queue=DRAWN_FROM.map(file=>join(uiRoot,file));
  while(queue.length){const file=queue.pop();if(reached.has(file))continue;reached.add(file);queue.push(...localImports(file,await readFile(file,"utf8")))}
  const main=join(uiRoot,"src","main.tsx"),components=(await sourceFiles(join(uiRoot,"src"),[".tsx"])).filter(file=>file!==main);
  assert.ok(components.length>=10,"the new UI has its components");
  assert.ok(reached.has(join(uiRoot,"src","shell","Sidebar.tsx"))&&reached.has(join(uiRoot,"src","app","ErrorScreen.tsx")),"imports are followed");
  assert.equal(reached.has(main),false,"main.tsx mounts the app and is drawn by nothing");
  assert.deepEqual(components.filter(file=>!reached.has(file)).map(file=>relative(uiRoot,file).replace(/\\/g,"/")),[],"components the drawing check never draws");
});

// The U1-1 review's probe, kept as a fixture: words that are not the module's, held in a variable rather than written in the JSX, so the
// source check cannot see them. One part is the sidebar, which the gallery's shell entries draw; the other is the app itself, which no
// gallery entry draws. A plugin makes the two changes as Vite reads the files, and the drawing check must find both.
const PROBE={
  "src/shell/Sidebar.tsx":[
    ["export function Sidebar() {",'const extra = "Unlisted words in the sidebar";\nexport function Sidebar() {'],
    ['<span>{t("app.name")}</span>','<span>{t("app.name")}</span>\n        <span>{extra}</span>'],
  ],
  "src/app/App.tsx":[
    ["export function App() {",'const note = "Unlisted words in the app";\nexport function App() {'],
    ['{route.name === "thread" ? <ThreadScreen threadId={route.threadId} /> : <Home />}','{route.name === "thread" ? <ThreadScreen threadId={route.threadId} /> : <Home />}\n      <span>{note}</span>'],
  ],
};
function probed(file,source){
  let code=source;
  for(const [from,to] of PROBE[file]){assert.ok(code.includes(from),`${file} holds the probe's place: ${from}`);code=code.replace(from,to)}
  return code;
}
const probePlugin={name:"trebell-strings-probe",enforce:"pre",async load(id){
  const path=id.split("?")[0],file=relative(uiRoot,path).replace(/\\/g,"/");
  return Object.hasOwn(PROBE,file)?probed(file,await readFile(path,"utf8")):null;
}};

test("the drawing check finds words a part holds in a variable, in the sidebar and in the app itself, where the source check sees none (the review's probe)",{timeout:120_000},async()=>{
  for(const file of Object.keys(PROBE))assert.deepEqual(textWrittenIn(probed(file,await readFile(join(uiRoot,file),"utf8")),file),[],`the source check cannot see the probe in ${file}`);
  const drawings=await drawEverything({plugins:[probePlugin]});
  const found=words=>drawings.filter(drawing=>drawing.unlisted.includes(words)).map(drawing=>drawing.name);
  assert.ok(found("Unlisted words in the sidebar").length>0,"the sidebar's words are found");
  assert.ok(found("Unlisted words in the app").length>0,"the app's words are found");
  assert.deepEqual([...new Set(drawings.flatMap(drawing=>drawing.unlisted))].sort(),["Unlisted words in the app","Unlisted words in the sidebar"]);
});

// The brand keeps its maker's capitals, the title starts with its count in brackets, and a change's lines are counted with their signs. Check
// their exact wording so no other string can start in lower case or with punctuation.
const EXACT_OPENINGS=new Map([["provider.xai","xAI"],["app.titleNeedsYou","({count}) Trebell Code"],["conv.step.linesAdded","+{count}"],["conv.step.linesRemoved","\u2212{count}"]]);

test("the string module's strings follow the voice rules, each is used by the new UI, and placeholders and counts fill in",async()=>{
  const {strings,format,t:text}=await import("../ui-next/src/strings/strings.ts");
  for(const [id,words] of EXACT_OPENINGS)assert.equal(strings[id],words,`${id} must read exactly ${words}`);
  assert.equal(text("app.titleNeedsYou",{count:1224}),"(1,224) Trebell Code");
  const all=Object.entries(strings).flatMap(([id,entry])=>typeof entry==="string"?[[id,entry]]:[[id,entry.one],[id,entry.other]]);
  for(const [id,value] of all){
    assert.doesNotMatch(value,/!|—|–|\s-\s|\.\.\.|…/,`${id}: no exclamation mark, dash used as punctuation or three dots`);
    assert.doesNotMatch(value,/\b(please|oops|sorry|simply)\b/i,`${id}: no filler`);
    assert.equal(value,value.trim(),`${id}: no space at either end`);
    if(EXACT_OPENINGS.get(id)!==value)assert.match(value,/^[A-Z{]/,`${id}: starts as a sentence does`);
  }
  const sources=(await Promise.all((await sourceFiles(join(uiRoot,"src"),[".ts",".tsx"])).filter(file=>dirname(file)!==join(uiRoot,"src","strings")).map(file=>readFile(file,"utf8")))).join("\n");
  for(const id of Object.keys(strings))assert.ok(sources.includes(`"${id}"`),`${id} is used by the new UI`);
  assert.equal(format({one:"{count} file",other:"{count} files"},{count:1}),"1 file");
  assert.equal(format({one:"{count} file",other:"{count} files"},{count:14}),"14 files");
  assert.equal(format("{count} rows",{count:1224}),"1,224 rows");
  assert.equal(text("error.report.server",{version:"2.1.6"}),"Server version: 2.1.6");
});

// Until each harness has its profiles in Settings the picker names an account (COMPOSER-HARNESS-03), so three strings read otherwise than the spec.
const UNTIL_PROFILES=new Map([["composer.profile","Account"],["composer.profile.running","Stop the running turn before switching the account"],["composer.profile.switching","Checking the account"]]);

test("PRIN-VOICE-03: every string of the module reads as docs/ui-spec/strings.md writes it",async()=>{
  const {strings}=await import("../ui-next/src/strings/strings.ts"),written=new Map();
  for(const [,id,words] of (await readFile(new URL("../docs/ui-spec/strings.md",import.meta.url),"utf8")).matchAll(/^\| `([^`]+)` \| (.*?) \|(?=\s)/gm))if(!written.has(id))written.set(id,words.replaceAll("\\|","|"));
  const reads=entry=>typeof entry==="string"?entry:`one: ${entry.one}; other: ${entry.other}`;
  for(const [id,words] of UNTIL_PROFILES)assert.equal(strings[id],words);
  assert.deepEqual(Object.entries(strings).filter(([id,entry])=>!UNTIL_PROFILES.has(id)&&written.get(id)!==reads(entry)).map(([id,entry])=>`${id}: ${reads(entry)} / ${written.get(id)}`),[]);
});
