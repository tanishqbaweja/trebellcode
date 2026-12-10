import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readdir, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { parse } from "@babel/parser";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { createServer as createViteServer } from "vite";

// The new UI's strings check (PRIN-VOICE-01, PRIN-VOICE-03): every string the new UI shows comes from its string module
// (ui-next/src/strings/strings.ts) by id. Two checks hold it. The source check reads every component and fails on visible text written
// in it: JSX text, a literal shown as a child, or a literal in an attribute a person sees or hears (title, alt, placeholder, the aria
// labels). The drawing check draws every entry of the gallery (ui-next/src/gallery/entries.tsx) as the app's own build does, through
// Vite with the new UI's config, and fails on any text or visible attribute that is not one of the module's strings; text inside an
// element marked data-tb-data is data (the model's, the server's, an error's own words) and is left out.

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

test("every gallery entry, drawn as the new UI's build draws it, shows only the string module's strings, apart from data it marks",{timeout:120_000},async t=>{
  const home=await mkdtemp(join(tmpdir(),"trebell-ui-next-strings-"));
  const vite=await createViteServer({configFile:join(uiRoot,"vite.config.ts"),root:uiRoot,logLevel:"silent",clearScreen:false,appType:"custom",cacheDir:join(home,"vite-cache"),
    server:{middlewareMode:true,hmr:false,ws:false,watch:null},optimizeDeps:{noDiscovery:true,include:[]}});
  t.after(async()=>{await vite.close();await rm(home,{recursive:true,force:true,maxRetries:8,retryDelay:100})});
  const {strings}=await vite.ssrLoadModule("/src/strings/strings.ts");
  const {default:Gallery}=await vite.ssrLoadModule("/src/gallery/Gallery.tsx");
  const {GALLERY_ENTRIES}=await vite.ssrLoadModule("/src/gallery/entries.tsx");
  const matches=stringMatcher(strings);
  const drawn=[null,"no-such-entry",...GALLERY_ENTRIES.filter(entry=>!entry.throws).map(entry=>entry.id)];
  assert.ok(drawn.length>=6,"the gallery has its entries");
  for(const entry of drawn){
    const html=renderToStaticMarkup(createElement(Gallery,{entry}));
    const texts=drawnText(html);
    assert.ok(texts.length>0,`${entry??"the index"} draws text`);
    assert.deepEqual(texts.filter(text=>!matches(text)),[],`${entry??"the index"} draws text that is not the module's`);
  }
});

test("the string module's strings follow the voice rules, each is used by the new UI, and placeholders and counts fill in",async()=>{
  const {strings,format,t:text}=await import("../ui-next/src/strings/strings.ts");
  const all=Object.entries(strings).flatMap(([id,entry])=>typeof entry==="string"?[[id,entry]]:[[id,entry.one],[id,entry.other]]);
  for(const [id,value] of all){
    assert.doesNotMatch(value,/!|—|–|\s-\s|\.\.\.|…/,`${id}: no exclamation mark, dash used as punctuation or three dots`);
    assert.doesNotMatch(value,/\b(please|oops|sorry|simply)\b/i,`${id}: no filler`);
    assert.equal(value,value.trim(),`${id}: no space at either end`);
    assert.match(value,/^[A-Z{]/,`${id}: starts as a sentence does`);
  }
  const sources=(await Promise.all((await sourceFiles(join(uiRoot,"src"),[".ts",".tsx"])).filter(file=>!file.endsWith(join("strings","strings.ts"))).map(file=>readFile(file,"utf8")))).join("\n");
  for(const id of Object.keys(strings))assert.ok(sources.includes(`"${id}"`),`${id} is used by the new UI`);
  assert.equal(format({one:"{count} file",other:"{count} files"},{count:1}),"1 file");
  assert.equal(format({one:"{count} file",other:"{count} files"},{count:14}),"14 files");
  assert.equal(format("{count} rows",{count:1224}),"1,224 rows");
  assert.equal(text("error.report.server",{version:"2.1.6"}),"Server version: 2.1.6");
});
