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
const parsed=file=>specTests(readFileSync(join(suiteDir,file),"utf8"),file,{dir:suiteDir});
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

test("tests are found on Playwright's test however a spec gets it: its default export, playwright/test, or a local module that exports a test.extend() or mergeTests() of it, also through a re-export",()=>{
  const {tests,problems}=parsed("imports.spec.js");
  assert.deepEqual(tests.map(item=>[...item.describe,item.title].join(" › ")),[
    "declared on the default import","declared through the playwright/test entry","declared on a local fixture module's test",
    "a group on the fixture's test › in a group on the fixture's test","declared on a merged test exported as a default","declared on a test passed on by a re-export",
  ]);
  assert.deepEqual(problems,[]);
});

test("test.skip, test.fixme and test.fail with a title and a named body declare a test, test.fail.only always does, and a condition beside them marks only its own group",()=>{
  const {tests,conditions,problems}=parsed("named-bodies.spec.js");
  assert.deepEqual(tests.map(item=>[item.title,item.kind,item.skipped]),[
    ["a skipped test whose body is a named function","skip","skip"],["a fixme test whose body is an imported function","fixme","fixme"],
    ["a failing test whose body is a member","fail",null],["a skipped test with details and a named body","skip","skip"],
    ["marked by its group's condition","test",null],["a plain test beside them","test",null],
  ]);
  assert.deepEqual(conditions.map(item=>[item.kind,item.scope,item.when,item.reason]),[["fixme","describe","process.env.FIXTURE_FLAG","${REASON}"]]);
  assert.deepEqual(titled(tests,"marked by its group's condition").conditions.map(item=>item.kind),["fixme"]);
  assert.deepEqual(titled(tests,"a plain test beside them").conditions,[]);
  assert.deepEqual(problems,[]);
  assert.deepEqual(parsed("fail-only.spec.js").tests.map(item=>[item.title,item.kind]),[["an only test expected to fail, its body a named function","fail.only"]]);
});

test("a test declared in a helper takes the describe path and skip of the helper's calls, also through a helper that calls it, and has no known path when the calls sit in different groups or the helper may run anywhere",()=>{
  const {tests}=parsed("helper-paths.spec.js");
  assert.deepEqual(tests.map(item=>[item.title,item.describe,item.pathKnown,item.runs,item.helper]),[
    ["the ${name} case",["group A"],true,1,"declareCase"],
    ["inner ${name}",["group B","group for ${name}"],true,2,"declareInner"],
    ["declared from two groups",[],false,2,"declareTwice"],
    ["passed ${name}",[],false,null,"declarePassed"],
    ["declared in an object's method",[],false,null,"a function at line 24"],
  ]);
  assert.equal(titled(tests,"inner ${name}").skipped,"skip");
  assert.equal(titled(tests,"the ${name} case").skipped,null);
});

test("a loop's list is found through the scopes around the loop: a list declared again inside a group hides the file's, and a parameter leaves the passes unknown",()=>{
  const {tests}=parsed("scopes.spec.js");
  assert.deepEqual(tests.map(item=>[[...item.describe,item.title].join(" › "),item.loops.map(loop=>loop.passes),item.runs]),[
    ["one mode only › draws in ${mode}",[1],1],["both modes › fits in ${mode}",[2],2],["follows the passed ${mode}",[null],null],
  ]);
});

test("the suite's counts share every declared test out between the buckets, count spec files in subfolders and leave helper modules out",()=>{
  const suite=suiteTests(suiteDir);
  assert.deepEqual(suite.map(file=>file.file),[
    "bindings.spec.js","fail-only.spec.js","groups.spec.js","helper-paths.spec.js","helpers.spec.js","imports.spec.js","loops.spec.js","modifiers.spec.js",
    "named-bodies.spec.js","nested/deep.spec.js","plain.spec.js","scopes.spec.js","titles.spec.js","windows-only.spec.js",
  ]);
  const counts=suiteCounts(suite);
  assert.deepEqual(counts,{
    files:14,declared:72,inRun:93,inRunKnown:false,plain:49,looped:14,loopedRuns:30,inHelper:9,inHelperRuns:14,unknownRuns:6,loopedUnknown:3,inHelperUnknown:3,
    pathUnknown:3,uncountable:0,only:2,declaredSkip:4,declaredFixme:2,declaredFail:3,inSkippedGroup:3,conditional:2,conditionallySkipped:6,groups:21,serialGroups:2,
    conditions:6,conditionScopes:{file:1,describe:2,hook:1,test:2},
  });
  assert.equal(counts.plain+counts.looped+counts.inHelper,counts.declared);
  assert.ok(suite.every(file=>file.problems.length===0));
  assert.deepEqual(testsOutsideSpecs(suiteDir),[]);
  const {code,output}=run("--dir",suiteDir);
  assert.equal(code,0);
  assert.match(output,/14 files, 72 tests declared, 93\+ in a run\.$/m);
  assert.match(output,/^\s+11\s+26\+\s+loops\.spec\.js$/m);
  assert.match(output,/^\s+5\s+7\+\s+helper-paths\.spec\.js$/m);
  assert.match(output,/^\s+1\s+1\s+nested\/deep\.spec\.js$/m);
  assert.match(output,/3 whose list is built at run time count as 1, shown with a \+/);
  assert.match(output,/3 have no known describe path/);
  assert.doesNotMatch(output,/\(cannot be counted\)|^Cannot be counted:|cannot be counted in full/m);
});

test("--list shows each test with its passes, kind, group and conditions",()=>{
  const {code,output}=run("--list","--dir",suiteDir);
  assert.equal(code,0);
  assert.equal(output.split("\n").length,72);
  assert.match(output,/^loops\.spec\.js:10 {2}\[x6\] fits \$\{width\} wide in \$\{mode\}$/m);
  assert.match(output,/^groups\.spec\.js:25 {2}\[in a skip group\] a skipped group › skipped with its group$/m);
  assert.match(output,/^windows-only\.spec\.js:5 {2}\[skip when process\.platform !== "win32"\] first Windows test$/m);
  assert.match(output,/^helpers\.spec\.js:16 {2}\[x\?; in a callback at line 15\] inside a callback/m);
  assert.match(output,/^named-bodies\.spec\.js:18 {2}a plain test beside them$/m);
  assert.match(output,/^helper-paths\.spec\.js:7 {2}\[in declareCase\] group A › the \$\{name\} case$/m);
  assert.match(output,/^helper-paths\.spec\.js:18 {2}\[x2; in declareTwice; describe path unknown\] declared from two groups$/m);
  assert.match(output,/^scopes\.spec\.js:9 {2}one mode only › draws in \$\{mode\}$/m);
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
  assert.equal(rows.length,16);
  assert.equal(rows[11].status,"drop: the fixture shows a second citation");
  const result=checkLedger(suiteTests(suiteDir),text);
  assert.equal(result.ok,true);
  assert.deepEqual(result.uncited,[]);
  assert.deepEqual(result.missing,[]);
  assert.deepEqual(result.uncountable,[]);
  assert.deepEqual(result.twice.map(item=>[item.test.title,item.ids]),[["Ctrl+` opens the terminal",["LEDGER-FIX-11","LEDGER-FIX-12"]]]);
  const {code,output}=run("--check",...fixtureArgs("ledger-complete.md"));
  assert.equal(code,0);
  assert.match(output,/16 rows cite 72 of the 72 tests declared in 14 spec files \(93 in a run\)/);
  assert.match(output,/Every test is cited by a row, and every citation names a test\./);
});

test("--check reports every test no row cites, every citation that names no test and every line it cannot read, and exits with 1",()=>{
  const result=checkLedger(suiteTests(suiteDir),readFileSync(join(fixtures,"ledger-gaps.md"),"utf8"));
  assert.equal(result.ok,false);
  assert.equal(result.uncited.length,68);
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
  assert.match(output,/Tests no row cites \(68\):/);
  assert.match(output,/Citations that name no test of the suite \(4\):/);
});

test("the command line exits with 1 when --check finds a gap and with 0 when it finds none",async()=>{
  const options={cwd:root,windowsHide:true};
  const passing=await exec(process.execPath,["scripts/ui-ledger.mjs","--check",...fixtureArgs("ledger-complete.md")],options);
  assert.match(passing.stdout,/Every test is cited by a row/);
  await assert.rejects(exec(process.execPath,["scripts/ui-ledger.mjs","--check",...fixtureArgs("ledger-gaps.md")],options),error=>error.code===1&&/Tests no row cites \(68\)/.test(error.stdout));
});

test("a spec whose tests the script cannot all see is named by the counts and --list, and fails --check even when the ledger cites every test the script sees",()=>{
  const dir=join(fixtures,"uncountable"),suite=suiteTests(dir),cannotFollow="the module does not export it as Playwright's test or a test made from it with test.extend() or mergeTests()";
  assert.deepEqual(suite.map(file=>[file.file,file.problems]),[
    ["missing-module.spec.js",['line 1: the script cannot follow test, imported from "./no-such-fixtures.js", to Playwright\'s test: there is no such file']],
    ["namespace.spec.js",['line 5: the script cannot follow fixtures.test, from "./fixtures.js" imported whole, to Playwright\'s test: '+cannotFollow]],
    ["no-tests.spec.js",["the script finds no test in it"]],
    ["other-package.spec.js",['line 1: the script cannot follow test, imported from "node:test", to Playwright\'s test: it is a package other than Playwright\'s test module']],
    ["unclear-skip.spec.js",["line 6: test.skip(title, body) could declare a test or only mark the tests around it, and the file does not show which; for a test write its title as a string or its body as a function, and for a condition its reason as a string"]],
    ["wrapped-test.spec.js",['line 2: the script cannot follow test, imported from "./fixtures.js", to Playwright\'s test: '+cannotFollow]],
  ]);
  assert.deepEqual(suite.flatMap(file=>file.tests.map(item=>file.file+": "+item.title)),["unclear-skip.spec.js: a plain test beside it","wrapped-test.spec.js: a test the script sees"]);
  assert.deepEqual(suite.find(file=>file.file==="unclear-skip.spec.js").tests[0].conditions,[]);
  assert.deepEqual(testsOutsideSpecs(dir),[]);
  const ledgerPath=join(fixtures,"ledger-uncountable.md"),result=checkLedger(suite,readFileSync(ledgerPath,"utf8"));
  assert.deepEqual([result.uncited,result.missing,result.problems],[[],[],[]]);
  assert.equal(result.ok,false);
  assert.deepEqual(result.uncountable.map(item=>item.file),["missing-module.spec.js","namespace.spec.js","no-tests.spec.js","other-package.spec.js","unclear-skip.spec.js","wrapped-test.spec.js"]);
  const check=run("--check","--dir",dir,"--ledger",ledgerPath);
  assert.equal(check.code,1);
  assert.match(check.output,/^Spec files the script cannot count in full \(6\):$/m);
  assert.match(check.output,/^ {2}no-tests\.spec\.js: the script finds no test in it$/m);
  assert.doesNotMatch(check.output,/Every test is cited/);
  const counts=run("--dir",dir);
  assert.equal(counts.code,0);
  assert.match(counts.output,/6 files, 2 tests declared, 2 in a run\. 6 spec files cannot be counted in full, as listed at the end\./);
  assert.match(counts.output,/^\s+0\s+0\s+no-tests\.spec\.js \(cannot be counted\)$/m);
  assert.match(counts.output,/^Cannot be counted: wrapped-test\.spec\.js: line 2: the script cannot follow test/m);
  assert.match(run("--list","--dir",dir).output,/^unclear-skip\.spec\.js {2}\[cannot be counted\] line 6: test\.skip\(title, body\) could declare a test/m);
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
