import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { parseAst } from "vite";
import { stringTable, stringTableAt, stringsInPlace, stringsWhereUsed } from "../scripts/strings-in-place.mjs";
import { format, strings } from "../ui-next/src/strings/strings.ts";

// The build puts every string of the new UI where it is used (PERF-BUDGET-01). The browser tests read the page such a build makes; these
// hold what the step does with the ways a module can name a string.
const MODULE=fileURLToPath(new URL("../ui-next/src/strings/strings.ts",import.meta.url)),FROM="/strings.ts";
const TABLE=new Map([["a.one","One"],["a.two","It's \"two\""],["a.many",{one:"{count} step",other:"{count} steps"}]]);
const placed=code=>stringsInPlace(code,parseAst(code),TABLE,FROM);
const IMPORT='import { t } from "../strings/strings";';

test("PERF-BUDGET-01 c: the build reads every string from the module as the app does",async()=>{
  assert.deepEqual(Object.fromEntries(stringTableAt(MODULE)),{...strings});
  const beside={"./more":'export const MORE={"b.one":"Two"} as const;'};
  assert.deepEqual([...stringTable('import { MORE } from "./more";const STRINGS={"a.one":"One",...MORE} as const;',name=>beside[name])],[["a.one","One"],["b.one","Two"]],"a chapter's own file");
  assert.throws(()=>stringTable('import { MORE } from "./more";const STRINGS={...MORE};'),/takes strings from \.\/more, which was not given/);
  assert.throws(()=>stringTable("export const OTHER={}"),/no table named STRINGS/);
});

test("PERF-BUDGET-01 c: a string stands in the place of its id where t is given it, also by a condition and under another name",()=>{
  assert.equal(placed(IMPORT+'const x=t("a.one");'),IMPORT+'const x=t("One");');
  assert.equal(placed(IMPORT+'t(open?"a.one":"a.two",{n:1})'),IMPORT+'t(open?"One":"It\'s \\"two\\"",{n:1})');
  assert.equal(placed('import { t as say } from "./strings.ts";say("a.many",{count:2})'),'import { t as say } from "./strings.ts";say({"one":"{count} step","other":"{count} steps"},{count:2})');
  // The text itself comes out as the id would.
  assert.equal(format(TABLE.get("a.many"),{count:1}),"1 step");
});

test("PERF-BUDGET-01 c: an id a module hands on is told to the string module before the module's own code runs",()=>{
  const code=IMPORT+'const WORDS={done:"a.one"};export const say=key=>t(WORDS[key]);',next=placed(code);
  assert.equal(next,`import { placeStrings as $placeStrings } from "${FROM}";$placeStrings({"a.one":"One"});\n${code}`);
  assert.doesNotThrow(()=>parseAst(next));
  assert.match(placed('export const line={id:"a.many"};'),/\$placeStrings\(\{"a\.many":\{"one"/,"also in a module that shows nothing itself");
});

test("PERF-BUDGET-01 c: what only reads like an id stays as it is",()=>{
  assert.equal(placed('jsx("button",{"data-tb":"a.one",title:"x"})'),null,"a test's hook");
  assert.equal(placed('const kinds={"a.one":true};'),null,"the name of a field");
  assert.equal(placed('import x from "a.one";export * from "a.two";'),null,"the name of a module");
  assert.equal(placed('const t=key=>key;t("elsewhere")'),null);
  assert.match(placed('const t=key=>key;t("a.one")'),/t\("a\.one"\)/,"another t keeps the id it was given");
});

test("PERF-BUDGET-01 c: the build empties the lookup of the string module, and stops where it can no longer find it",async()=>{
  const [table,used]=stringsWhereUsed(),source=await readFile(MODULE,"utf8"),{code}=table.transform(source,MODULE);
  assert.match(code,/const BY_ID: Record<string, StringEntry> = Object\.create\(null\);/);assert.equal(code.includes("BY_ID: Record<string, StringEntry> = STRINGS"),false);
  assert.equal(table.transform("",MODULE.replace("strings.ts","other.ts")),null);
  const context={parse:code=>parseAst(code)},file=MODULE.replace(/strings[\\/]strings\.ts$/,"app/App.tsx");
  assert.equal(used.transform.call(context,source,MODULE),null,"the string module itself");
  assert.equal(used.transform.call(context,'export default "app.name"',file.replace("ui-next","node_modules/x")),null,"a library");
  assert.match(used.transform.call(context,'export default "app.name"',file).code,/\$placeStrings\(\{"app\.name":"Trebell Code"\}\)/);
});
