import test from "node:test";
import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { parseAst } from "vite";
import { DRAWN_WEIGHTS, drawnIconWeights } from "../scripts/drawn-icon-weights.mjs";

const root=fileURLToPath(new URL("../",import.meta.url)),definitions=join(root,"node_modules/@phosphor-icons/react/dist/defs");
const context={parse:code=>parseAst(code),error(message){throw new Error(message)}};

// Every icon the new UI imports, by the module that holds its weights.
async function sources(folder){
  const found=[];
  for(const entry of await readdir(folder,{withFileTypes:true})){
    const path=join(folder,entry.name);
    if(entry.isDirectory())found.push(...await sources(path));else if(/\.tsx?$/.test(entry.name))found.push(await readFile(path,"utf8"));
  }
  return found;
}

test("PERF-BUDGET-01: the build keeps the weights the new UI draws of each icon it imports, each as the library has it, and no other",async()=>{
  const texts=await sources(join(root,"ui-next/src")),icons=new Set(texts.flatMap(text=>[...text.matchAll(/@phosphor-icons\/react\/dist\/csr\/(\w+)/g)].map(match=>match[1])));
  assert.ok(icons.size>10);const {transform}=drawnIconWeights(),react=pathToFileURL(join(root,"node_modules/react/index.js")).href;
  // A definition is a module of its own. It is read as one, with React named by its file.
  const weights=async text=>(await import("data:text/javascript,"+encodeURIComponent(text.replace(/from\s*"react"/,`from "${react}"`)))).default;
  for(const icon of icons){
    const id=join(definitions,icon+".es.js"),code=await readFile(id,"utf8"),{code:kept}=transform.call(context,code,id);
    const [all,drawn]=await Promise.all([weights(code),weights(kept)]);assert.deepEqual([...drawn.keys()].sort(),[...DRAWN_WEIGHTS].sort(),icon);
    for(const weight of DRAWN_WEIGHTS)assert.deepEqual(JSON.stringify(drawn.get(weight)),JSON.stringify(all.get(weight)),`${icon} ${weight}`);
    assert.ok(kept.length<code.length*0.6,`${icon} went from ${code.length} to ${kept.length}`);
  }
  assert.equal(transform.call(context,"export default 1",join(root,"ui-next/src/main.tsx")),null);
  assert.throws(()=>transform.call(context,'const a=new Map([["thin",1]]);export{a as default};',join(definitions,"Check.es.js")),/has no regular weight/);
});

test("PERF-BUDGET-01: the new UI asks for no icon weight that its build leaves out",async()=>{
  for(const text of await sources(join(root,"ui-next/src"))){
    for(const [,weight] of text.matchAll(/\bweight="(\w+)"/g))assert.ok(DRAWN_WEIGHTS.includes(weight),weight);
    // A weight worked out while the app runs could not be checked here.
    assert.equal(/\bweight=\{/.test(text),false);
  }
});
