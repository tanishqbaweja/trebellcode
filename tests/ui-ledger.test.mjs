import test from "node:test";
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { checkLedger, citation, citedTests, main, parseLedger, parseSources, specTests, suiteCounts, suiteTests, testsOutsideSpecs } from "../scripts/ui-ledger.mjs";

const exec=promisify(execFile);
const root=fileURLToPath(new URL("..",import.meta.url));
const fixtures=join(root,"tests","fixtures","ui-ledger"),suiteDir=join(fixtures,"e2e");
const parsed=file=>specTests(readFileSync(join(suiteDir,file),"utf8"),file);
const titled=(tests,title)=>{const found=tests.filter(item=>item.title===title);assert.equal(found.length,1,"one test titled "+title);return found[0]};
const run=(...argv)=>{const lines=[];const code=main(argv,{log:line=>lines.push(line),cwd:root});return {code,output:lines.join("\n")}};
const fixtureArgs=ledger=>["--dir",suiteDir,"--ledger",join(fixtures,ledger)];

test("test(), test.only() and a test with details are one test each, declared and in a run, while hooks, steps and test.use declare none",()=>{
  const {tests}=parsed("plain.spec.js");
  assert.deepEqual(tests.map(item=>item.title),["a plain title","an only test","a template title with no loop ${1 + 1}","a title joined with plus","a test with details"]);
  assert.deepEqual(tests.map(item=>item.kind),["test","only","test","test","test"]);
  assert.ok(tests.every(item=>item.runs===1&&!item.loops.length&&!item.helper&&!item.describe.length));
});

test("describe groups are no tests: their titles make the describe path, a group with no title adds none, and skip or fixme groups mark their tests",()=>{
  const file=parsed("groups.spec.js"),{tests}=file;
  assert.equal(tests.length,11);
  assert.equal(file.groups.length,10);
  assert.deepEqual(titled(tests,"in the inner group").describe,["outer group","inner group"]);
  assert.deepEqual(titled(tests,"in a group with no title").describe,[]);
  assert.deepEqual(file.groups.filter(group=>group.mode==="serial").map(group=>group.title),["a serial group","a group made serial by configure"]);
  assert.equal(file.groups.find(group=>group.title==="a parallel group").mode,"parallel");
  assert.equal(titled(tests,"skipped with its group").skipped,"skip");
  assert.equal(titled(tests,"fixme with its group").skipped,"fixme");
  assert.equal(titled(tests,"first in order").skipped,null);
  assert.deepEqual(tests.filter(item=>item.title==="twice the same title").map(item=>item.describe[0]),["same titles","other titles"]);
});

test("test.skip, test.fixme and test.fail declare a test with a title and a body, and with a condition only mark the file, group or test they sit in",()=>{
  const {tests,conditions}=parsed("modifiers.spec.js");
  assert.deepEqual(tests.map(item=>item.kind),["skip","fixme","fail","skip","test","test","test"]);
  assert.equal(titled(tests,"a skipped test with details").skipped,"skip");
  assert.equal(titled(tests,"a test expected to fail").skipped,null);
  assert.deepEqual(conditions.map(item=>[item.kind,item.scope,item.when]),[["fixme","describe","fixture callback"],["skip","test","!process.env.FIXTURE_FLAG"],["slow","test","always"],["skip","hook","testInfo.retry > 0"]]);
  assert.deepEqual(titled(tests,"marked by its group's condition").conditions.map(item=>item.kind),["fixme"]);
  assert.deepEqual(titled(tests,"skips itself when told to").conditions.map(item=>item.kind),["skip","slow"]);
  assert.deepEqual(titled(tests,"skipped by its group's hook").conditions.map(item=>item.reason),["no retries"]);
  assert.deepEqual(titled(tests,"a test to fix").conditions,[]);
  const windows=parsed("windows-only.spec.js");
  assert.equal(windows.tests.length,2);
  assert.ok(windows.tests.every(item=>item.conditions.length===1&&item.conditions[0].scope==="file"&&item.conditions[0].reason==="lays out Windows folders"));
});

test("a test declared in a loop is one declared test, with its title as written, and one test in a run per pass of the loops around it",()=>{
  const {tests}=parsed("loops.spec.js");
  const runs=Object.fromEntries(tests.map(item=>[[...item.describe,item.title].join(" › "),item.runs]));
  assert.deepEqual(runs,{
    "follows the ${mode} mode":2,"fits ${width} wide in ${mode}":6,"pass ${pass}":3,"the ${name} case":2,"the ${name} size is ${width} wide":2,
    "a key ${key}":2,"spread list ${mode}":3,"in ${mode} mode › draws the header":2,"in ${mode} mode › draws the footer":2,
    "a case read at run time: ${item}":null,"round ${round}":null,
  });
  assert.deepEqual(titled(tests,"fits ${width} wide in ${mode}").loops.map(loop=>[loop.kind,loop.passes]),[["for...of",2],["for...of",3]]);
  assert.deepEqual(titled(tests,"the ${name} case").loops.map(loop=>loop.kind),[".forEach()"]);
  assert.deepEqual(titled(tests,"round ${round}").loops.map(loop=>[loop.kind,loop.passes]),[["while",null]]);
  assert.ok(tests.every(item=>item.parameterised));
});

test("a test declared in a helper is one declared test and one test in a run per call of the helper, and one under an if or && is marked conditional",()=>{
  const {tests}=parsed("helpers.spec.js");
  assert.deepEqual(tests.map(item=>[item.title,item.helper,item.runs]),[
    ["the ${name} case works","declareCase",2],["${name} first","declareTwo",2],["${name} second","declareTwo",2],
    ["inside a callback the script cannot count","a callback at line 15",null],
    ["declared only when EXTRA is set",null,1],["declared only when MORE is set",null,1],
  ]);
  assert.deepEqual(tests.map(item=>item.conditional),[false,false,false,false,true,true]);
});

test("tests are found by what a file binds to Playwright's test: an import under another name, an extended test or the namespace, and no other call",()=>{
  assert.deepEqual(parsed("bindings.spec.js").tests.map(item=>item.title),["declared on the imported test","declared on an extended test","declared through the namespace"]);
});

test("the suite's counts share every declared test out between the buckets, count spec files in subfolders and leave helper modules out",()=>{
  const suite=suiteTests(suiteDir);
  assert.deepEqual(suite.map(file=>file.file),["bindings.spec.js","groups.spec.js","helpers.spec.js","loops.spec.js","modifiers.spec.js","nested/deep.spec.js","plain.spec.js","titles.spec.js","windows-only.spec.js"]);
  const counts=suiteCounts(suite);
  assert.deepEqual(counts,{
    files:9,declared:51,inRun:69,inRunKnown:false,plain:36,looped:11,loopedRuns:26,inHelper:4,inHelperRuns:7,unknownRuns:3,loopedUnknown:2,inHelperUnknown:1,
    only:1,declaredSkip:2,declaredFixme:1,declaredFail:1,inSkippedGroup:2,conditional:2,conditionallySkipped:5,groups:13,serialGroups:2,conditions:5,
    conditionScopes:{file:1,describe:1,hook:1,test:2},
  });
  assert.equal(counts.plain+counts.looped+counts.inHelper,counts.declared);
  assert.deepEqual(testsOutsideSpecs(suiteDir),[]);
  const {code,output}=run("--dir",suiteDir);
  assert.equal(code,0);
  assert.match(output,/9 files, 51 tests declared, 69\+ in a run/);
  assert.match(output,/^\s+11\s+26\+\s+loops\.spec\.js$/m);
  assert.match(output,/^\s+1\s+1\s+nested\/deep\.spec\.js$/m);
  assert.match(output,/2 whose list is built at run time count as 1, shown with a \+/);
});

test("--list shows each test with its passes, kind, group and conditions",()=>{
  const {code,output}=run("--list","--dir",suiteDir);
  assert.equal(code,0);
  assert.equal(output.split("\n").length,51);
  assert.match(output,/^loops\.spec\.js:10 {2}\[x6\] fits \$\{width\} wide in \$\{mode\}$/m);
  assert.match(output,/^groups\.spec\.js:25 {2}\[in a skip group\] a skipped group › skipped with its group$/m);
  assert.match(output,/^windows-only\.spec\.js:5 {2}\[skip when process\.platform !== "win32"\] first Windows test$/m);
  assert.match(output,/^helpers\.spec\.js:16 {2}\[x\?; in a callback at line 15\] inside a callback/m);
});

test("each test's suggested citation names that test alone, by its title's start, its whole title or its describe path, with the marks a title holds escaped",()=>{
  const suite=suiteTests(suiteDir),byFile=new Map(suite.map(file=>[file.file,file.tests]));
  for(const file of suite)for(const item of file.tests){
    const {refs,problems}=parseSources(citation(item,file.tests));
    assert.deepEqual(problems,[]);
    assert.equal(refs.length,1);
    assert.deepEqual(citedTests(refs[0],byFile),[item],citation(item,file.tests));
  }
  const groups=byFile.get("groups.spec.js"),titles=byFile.get("titles.spec.js"),plain=byFile.get("plain.spec.js");
  assert.equal(citation(groups.at(-1),groups),'groups.spec.js "other titles › twice the same"…');
  assert.equal(citation(titled(groups,"in the inner group"),groups),'groups.spec.js "in the inner group"');
  assert.equal(citation(titles[0],titles),'titles.spec.js "the \\"Files \\| Changes\\" switch agrees"…');
  assert.equal(citation(titled(titles,"a *starred* and _underscored_ word"),titles),'titles.spec.js "a \\*starred\\* and \\_underscored\\_ word"');
  assert.equal(citation(titled(plain,"a template title with no loop ${1 + 1}"),plain),'plain.spec.js "a template title with no loop"…');
});

test("a sources cell is read in every form, and what cannot be read is named",()=>{
  assert.deepEqual(parseSources('a.spec.js "exact title", "a start"…; b.spec.js (all 3); sub/c.spec.js "x \\"y\\" \\| z"... ,`d.spec.js` "e"').refs,[
    {file:"a.spec.js",text:"exact title",prefix:false},{file:"a.spec.js",text:"a start",prefix:true},{file:"b.spec.js",all:3},
    {file:"sub/c.spec.js",text:'x "y" | z',prefix:true},{file:"d.spec.js",text:"e",prefix:false},
  ]);
  assert.deepEqual(parseSources('"no file"; a.spec.js "never closed').problems,['a title with no spec file before it: "no file"','a quote that is not closed: "never closed']);
  assert.deepEqual(parseSources("a.spec.js (all) here").problems,['cannot read "(all) here"']);
  assert.deepEqual(parseSources("").refs,[]);
});

test("--check passes on a ledger that cites every test, in tables anywhere in the file, and allows a test cited by two rows",()=>{
  const text=readFileSync(join(fixtures,"ledger-complete.md"),"utf8"),{rows,problems}=parseLedger(text);
  assert.deepEqual(problems,[]);
  assert.equal(rows.length,12);
  assert.equal(rows[11].status,"drop: the fixture shows a second citation");
  const result=checkLedger(suiteTests(suiteDir),text);
  assert.equal(result.ok,true);
  assert.deepEqual(result.uncited,[]);
  assert.deepEqual(result.missing,[]);
  assert.deepEqual(result.twice.map(item=>[item.test.title,item.ids]),[["Ctrl+` opens the terminal",["LEDGER-FIX-11","LEDGER-FIX-12"]]]);
  const {code,output}=run("--check",...fixtureArgs("ledger-complete.md"));
  assert.equal(code,0);
  assert.match(output,/12 rows cite 51 of the 51 tests declared in 9 spec files \(69 in a run\)/);
  assert.match(output,/Every test is cited by a row, and every citation names a test\./);
});

test("--check reports every test no row cites, every citation that names no test and every line it cannot read, and exits with 1",()=>{
  const result=checkLedger(suiteTests(suiteDir),readFileSync(join(fixtures,"ledger-gaps.md"),"utf8"));
  assert.equal(result.ok,false);
  assert.equal(result.uncited.length,47);
  assert.deepEqual(result.uncited.slice(0,1).map(item=>[item.test.file,item.test.line,item.cite]),[["bindings.spec.js",8,'bindings.spec.js "declared on the imported test"']]);
  assert.deepEqual(result.missing,[
    'LEDGER-FIX-1 (line 5): plain.spec.js "a title that does not exist" matches no test',
    'LEDGER-FIX-2 (line 6): modifiers.spec.js "a skipped test"… matches 2 tests; a title names one',
    "LEDGER-FIX-3 (line 7): groups.spec.js (all 3): the file has 11 tests",
    'LEDGER-FIX-4 (line 8): missing.spec.js "anything" names no spec file of the suite',
  ]);
  assert.deepEqual(result.problems,[
    'line 10 (LEDGER-FIX-6): a title with no spec file before it: "a test in a subfolder"',
    "line 11: LEDGER-fix-7 is not an id of the form LEDGER-<AREA>-<n>",
    'line 15: LEDGER-FIX-8 is in a table with no "classic sources" column',
    "line 9: LEDGER-FIX-4 is also the id of line 8",
  ]);
  const {code,output}=run("--check",...fixtureArgs("ledger-gaps.md"));
  assert.equal(code,1);
  assert.match(output,/Tests no row cites \(47\):/);
  assert.match(output,/Citations that name no test of the suite \(4\):/);
});

test("the command line exits with 1 when --check finds a gap and with 0 when it finds none",async()=>{
  const options={cwd:root,windowsHide:true};
  const passing=await exec(process.execPath,["scripts/ui-ledger.mjs","--check",...fixtureArgs("ledger-complete.md")],options);
  assert.match(passing.stdout,/Every test is cited by a row/);
  await assert.rejects(exec(process.execPath,["scripts/ui-ledger.mjs","--check",...fixtureArgs("ledger-gaps.md")],options),error=>error.code===1&&/Tests no row cites \(47\)/.test(error.stdout));
});

test("a helper module that declares tests is named by the counts and refused by --check, since the ledger could not cite them",()=>{
  const dir=join(fixtures,"helper-module"),outside=testsOutsideSpecs(dir);
  assert.deepEqual(outside,[{file:"shared-cases.js",tests:1,lines:[5]}]);
  assert.match(run("--dir",dir).output,/Not counted: shared-cases\.js declares 1 test outside a spec file \(line 5\)\./);
  const ledger="| id | classic sources | status |\n|---|---|---|\n| LEDGER-FIX-1 | uses-helper.spec.js \"a test of its own\" | keep |\n";
  const result=checkLedger(suiteTests(dir),ledger,{outside});
  assert.deepEqual(result.uncited,[]);
  assert.equal(result.ok,false);
  assert.match(result.problems[0],/^shared-cases\.js declares 1 test outside a spec file \(line 5\)/);
});

test("a spec file that does not parse, a missing ledger or an unknown argument exits with 2 and says why",()=>{
  const broken=run("--dir",join(fixtures,"broken"));
  assert.equal(broken.code,2);
  assert.match(broken.output,/broken\.spec\.js cannot be parsed/);
  const missing=run("--check","--dir",suiteDir,"--ledger",join(fixtures,"no-such-ledger.md"));
  assert.equal(missing.code,2);
  assert.match(missing.output,/Cannot read the ledger/);
  const typo=run("--chek");
  assert.equal(typo.code,2);
  assert.match(typo.output,/Unknown or incomplete argument "--chek"/);
  assert.equal(run("--check","--list","--dir",suiteDir).code,2);
  assert.equal(run("--dir").code,2);
});
