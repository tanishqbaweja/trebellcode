import test from "node:test";
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { carriedRows, checkLedger, citation, citedTests, main, parseLedger, parseSources, specTests, suiteCounts, suiteTests, testsOutsideSpecs, testsOutsideUnitFiles, unitCounts, unitTests } from "../scripts/ui-ledger.mjs";

const exec=promisify(execFile);
const root=fileURLToPath(new URL("..",import.meta.url));
const fixtures=join(root,"tests","fixtures","ui-ledger"),suiteDir=join(fixtures,"e2e"),unitRoot=join(fixtures,"unit"),carriedRoot=join(fixtures,"carried");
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

test("node:test's tests are found under every name a file gives them, also as .skip, .todo and .only, in describe and suite groups and in loops, and their options and the test context's t.skip() and t.todo() only mark them",()=>{
  const {tests,groups,problems}=unitTests(unitRoot).find(file=>file.file==="tests/labels.test.mjs");
  assert.deepEqual(problems,[]);
  assert.deepEqual(tests.map(item=>[[...item.describe,item.title].join(" › "),item.kind,item.runs]),[
    ["a plain test","test",1],["a skipped test","skip",1],["a todo test","todo",1],["an only test","only",1],
    ["skipped by its option","test",1],["skipped when a condition holds","test",1],["not skipped by a false option","test",1],
    ["skips itself","test",1],["skips itself when told to","test",1],["marks itself todo","test",1],
    ["namedAfterItsBody","test",1],["<anonymous>","test",1],["declared with it","test",1],["declared through the namespace","test",1],
    ["declared through the default export's it","test",1],["a group › in the group","test",1],["a group › an inner group › in the inner group","test",1],
    ["a skipped group › skipped with its group","test",1],["a suite with options › marked by its suite's option","test",1],
    ["a group on the default export › in the default export's group","test",1],["draws in ${mode}","test",2],
  ]);
  assert.deepEqual(tests.filter(item=>item.conditions.length).map(item=>[item.title,item.conditions.map(mark=>[mark.kind,mark.scope,mark.when,mark.reason])]),[
    ["skipped by its option",[["skip","test","always","not on this machine"]]],
    ["skipped when a condition holds",[["skip","test",'process.platform !== "win32" && "lays out Windows folders"',""]]],
    ["skips itself",[["skip","test","always","always"]]],
    ["skips itself when told to",[["skip","test","a condition in its body","told to"]]],
    ["marks itself todo",[["todo","test","always",""]]],
    ["marked by its suite's option",[["todo","describe","always",""]]],
  ]);
  assert.deepEqual(tests.filter(item=>item.skipped).map(item=>[item.title,item.skipped]),[["a skipped test","skip"],["a todo test","todo"],["skipped with its group","skip"]]);
  assert.deepEqual(groups.map(group=>[group.title,group.flags]),[["a group",[]],["an inner group",[]],["a skipped group",["skip"]],["a suite with options",[]],["a group on the default export",[]]]);
});

test("the unit suite is every file of tests/*.test.mjs that imports a module of ui/src, directly, by import() of a path written out or through a helper module of tests/, each with the modules it imports, and no file that only reads ui/src as text, imports none or sits in a subfolder",()=>{
  const suite=unitTests(unitRoot);
  assert.deepEqual(suite.map(file=>[file.file,file.ui,file.helpers,file.tests.length,file.problems]),[
    ["tests/dynamic.test.mjs",["labels.js"],[],1,[]],
    ["tests/labels.test.mjs",["components/Card.jsx","labels.js"],[],21,[]],
    ["tests/through-helper.test.mjs",["turns.js"],["tests/support/ui-helpers.mjs"],1,[]],
  ]);
  const counts=unitCounts(suite);
  assert.deepEqual([counts.files,counts.declared,counts.inRun,counts.plain,counts.looped,counts.loopedRuns,counts.inHelper,counts.modules,counts.uncountable],[3,23,24,22,1,2,0,3,0]);
  assert.deepEqual([counts.only,counts.declaredSkip,counts.declaredTodo,counts.inSkippedGroup,counts.conditionallySkipped,counts.markedTodo,counts.groups],[1,1,1,1,4,2,5]);
  assert.deepEqual(testsOutsideUnitFiles(unitRoot,suite),[]);
});

test("--list names each unit test with the modules of ui/src its file imports, the counts name the unit suite and how each kind was counted, and --json carries each test's citation",()=>{
  const list=run("--list","--root",unitRoot);
  assert.equal(list.code,0);
  assert.equal(list.output.split("\n").length,23);
  assert.match(list.output,/^tests\/labels\.test\.mjs:10 {2}a plain test {2}\[ui\/src: components\/Card\.jsx, labels\.js\]$/m);
  assert.match(list.output,/^tests\/labels\.test\.mjs:20 {2}\[skip when a condition in its body\] skips itself when told to {2}\[ui\/src: /m);
  assert.match(list.output,/^tests\/labels\.test\.mjs:49 {2}\[x2\] draws in \$\{mode\} {2}\[ui\/src: components\/Card\.jsx, labels\.js\]$/m);
  assert.match(list.output,/^tests\/through-helper\.test\.mjs:5 {2}reaches ui\/src through a helper {2}\[ui\/src: turns\.js\]$/m);
  const counts=run("--root",unitRoot);
  assert.equal(counts.code,0);
  assert.match(counts.output,/^Unit tests that import ui\/src, tests\/\*\.test\.mjs of tests\/fixtures\/ui-ledger\/unit, parsed without running: 3 files, 23 tests declared, 24 in a run; they import 3 modules of ui\/src\.$/m);
  assert.match(counts.output,/^\s+21\s+22\s+tests\/labels\.test\.mjs$/m);
  assert.match(counts.output,/^\s+2\s+test\.skip or test\.todo \(1 skip, 1 todo\)$/m);
  assert.doesNotMatch(counts.output,/Classic e2e suite|cannot be counted/);
  const json=JSON.parse(run("--json","--root",unitRoot).output);
  assert.equal(json.files,undefined);
  assert.deepEqual(json.unit.files.map(file=>file.file),["tests/dynamic.test.mjs","tests/labels.test.mjs","tests/through-helper.test.mjs"]);
  assert.equal(json.unit.files[1].tests[11].cite,'tests/labels.test.mjs "\\<anonymous\\>"');
  assert.equal(json.unit.counts.declared,23);
});

test("a sources cell names the lines of a behaviour no test pins after no test:, one file or several, and what cannot be read is named",()=>{
  assert.deepEqual(parseSources("no test: ui/src/App.jsx:775-797, `ui/src/components/ThreadSidebar.jsx:115`"),{refs:[],problems:[],
    sources:[{path:"ui/src/App.jsx",from:775,to:797},{path:"ui/src/components/ThreadSidebar.jsx",from:115,to:115}]});
  assert.deepEqual(parseSources("no test: ui/src/App.jsx").problems,['cannot read "ui/src/App.jsx" after "no test:", which takes file:line or file:line-line']);
  assert.deepEqual(parseSources('tests/turn-outcome.test.mjs "a title", "a start"…').refs,[{file:"tests/turn-outcome.test.mjs",text:"a title",prefix:false},{file:"tests/turn-outcome.test.mjs",text:"a start",prefix:true}]);
});

test("--check passes on a ledger that cites every unit test and names lines of a file for each row no test pins, and names every unit test no row cites, every row with no source and every source that names no lines",()=>{
  const suite=unitTests(unitRoot);
  const passing=checkLedger(suite,readFileSync(join(fixtures,"ledger-unit.md"),"utf8"),{repository:unitRoot});
  assert.equal(passing.ok,true);
  assert.deepEqual([passing.uncited,passing.missing,passing.sources,passing.problems],[[],[],[],[]]);
  assert.deepEqual(passing.rows.filter(row=>row.sources.length).map(row=>[row.id,row.sources]),[
    ["LEDGER-FIX-6",[{path:"ui/src/labels.js",from:2,to:4},{path:"ui/src/components/Card.jsx",from:2,to:2}]],
    ["LEDGER-FIX-7",[{path:"ui/src/turns.js",from:2,to:2}]],
  ]);
  const check=run("--check","--root",unitRoot,"--ledger",join(fixtures,"ledger-unit.md"));
  assert.equal(check.code,0);
  assert.match(check.output,/7 rows cite 23 of the 23 unit tests declared in 3 test files that import ui\/src \(24 in a run\)\./);
  assert.match(check.output,/^2 of the rows name no test and the file:line they come from instead\.$/m);
  assert.match(check.output,/Every test is cited by a row, every citation names a test, and every row that names no test names lines of a file\./);
  const gaps=checkLedger(suite,readFileSync(join(fixtures,"ledger-unit-gaps.md"),"utf8"),{repository:unitRoot});
  assert.equal(gaps.ok,false);
  assert.equal(gaps.uncited.length,21);
  assert.deepEqual(gaps.uncited.slice(0,1).map(item=>[item.test.file,item.test.line,item.cite]),[["tests/labels.test.mjs",11,'tests/labels.test.mjs "a skipped test"']]);
  assert.deepEqual(gaps.missing,['LEDGER-FIX-9 (line 13): tests/server-only.test.mjs "a server test" names no unit test file of the suite (a tests/*.test.mjs that imports ui/src)']);
  assert.deepEqual(gaps.sources,[
    "LEDGER-FIX-3 (line 7): no test: ui/src/missing.js:1: there is no such file",
    "LEDGER-FIX-4 (line 8): no test: ui/src/labels.js:3-40: the file has 4 lines",
    "LEDGER-FIX-5 (line 9): no test: ui/src/labels.js:3-2: the lines run backwards",
    "LEDGER-FIX-6 (line 10): no test: ../ledger-unit.md:1 names a file outside the repository",
    "LEDGER-FIX-10 (line 14): no test: ui/src/labels.js:0: the file has 4 lines",
  ]);
  assert.deepEqual(gaps.problems,[
    "line 6 (LEDGER-FIX-2): the row names no source; cite the tests that pin it, or write no test: and the file:line it comes from",
    'line 11 (LEDGER-FIX-7): "no test:" names no file:line',
    'line 12 (LEDGER-FIX-8): "no test:" in a cell that names tests',
  ]);
  const failing=run("--check","--root",unitRoot,"--ledger",join(fixtures,"ledger-unit-gaps.md"));
  assert.equal(failing.code,1);
  assert.match(failing.output,/^Tests no row cites \(21\):$/m);
  assert.match(failing.output,/^Sources that name no lines of a file \(5\):$/m);
  assert.match(failing.output,/^ {2}tests\/labels\.test\.mjs:11 {2}cite as: tests\/labels\.test\.mjs "a skipped test"$/m);
  // A run that reads only the e2e suite reads the sources of rows no test pins in this repository.
  const own="| id | classic sources | status |\n|---|---|---|\n| LEDGER-FIX-1 | no test: scripts/ui-ledger.mjs:1-3 | keep |\n| LEDGER-FIX-2 | no test: scripts/ui-ledger.mjs:100000 | keep |\n";
  assert.deepEqual(checkLedger([],own).sources,[`LEDGER-FIX-2 (line 4): no test: scripts/ui-ledger.mjs:100000: the file has ${readFileSync(join(root,"scripts","ui-ledger.mjs"),"utf8").split("\n").length-1} lines`]);
});

test("a unit test file whose tests the script cannot all see is named by the counts and fails --check: a subtest, a test from a wrapper it cannot follow, an import() of a computed name that may reach ui/src, no test found, and a helper module that declares tests",()=>{
  const dir=join(fixtures,"unit-uncountable"),suite=unitTests(dir),subtest=" declares a subtest, which the script does not count; declare the test at the top of the file or in a describe group";
  assert.deepEqual(suite.map(file=>[file.file,file.problems]),[
    ["tests/computed.test.mjs",['line 6: import(new URL("../ui/src/" + name, import.meta.url)) may load a module of ui/src, which the script cannot name; import the module by its path written out']],
    ["tests/no-tests.test.mjs",["the script finds no test in it"]],
    ["tests/shared.test.mjs",[]],
    ["tests/subtests.test.mjs",['line 7: t.test("a subtest", () => {})'+subtest,'line 10: test("a test inside a test", () => {})'+subtest]],
    ["tests/wrapped.test.mjs",['line 2: the script cannot follow the default export, imported from "./support/wrapper.mjs", to node:test\'s test: the module does not export node:test\'s test']],
  ]);
  assert.deepEqual(suite.flatMap(file=>file.tests.map(item=>file.file+": "+item.title)),[
    "tests/computed.test.mjs: loads a module by a computed name","tests/shared.test.mjs: a test of its own",
    "tests/subtests.test.mjs: declares a subtest on its context","tests/subtests.test.mjs: declares a test while it runs","tests/subtests.test.mjs: a plain test beside them",
  ]);
  const outside=testsOutsideUnitFiles(dir,suite);
  assert.deepEqual(outside,[{file:"tests/support/shared-cases.mjs",tests:1,lines:[5],unit:true},{file:"tests/support/wrapper.mjs",tests:1,lines:[6],unit:true}]);
  const result=checkLedger(suite,readFileSync(join(fixtures,"ledger-unit-uncountable.md"),"utf8"),{outside,repository:dir});
  assert.deepEqual([result.uncited,result.missing,result.sources],[[],[],[]]);
  assert.equal(result.ok,false);
  assert.deepEqual(result.uncountable.map(item=>item.file),["tests/computed.test.mjs","tests/no-tests.test.mjs","tests/subtests.test.mjs","tests/wrapped.test.mjs"]);
  assert.match(result.problems[0],/^tests\/support\/shared-cases\.mjs declares 1 test outside a test file \(line 5\); move them into a test file/);
  const check=run("--check","--root",dir,"--ledger",join(fixtures,"ledger-unit-uncountable.md"));
  assert.equal(check.code,1);
  assert.match(check.output,/^Unit test files the script cannot count in full \(4\):$/m);
  assert.match(check.output,/^ {2}tests\/no-tests\.test\.mjs: the script finds no test in it$/m);
  assert.doesNotMatch(check.output,/Every test is cited|^Spec files/m);
  const counts=run("--root",dir);
  assert.match(counts.output,/5 files, 5 tests declared, 5 in a run; they import 1 module of ui\/src\. 4 test files cannot be counted in full, as listed at the end\./);
  assert.match(counts.output,/^Not counted: tests\/support\/wrapper\.mjs declares 1 test outside a test file \(line 6\)\.$/m);
  assert.match(run("--list","--root",dir).output,/^tests\/wrapped\.test\.mjs {2}\[cannot be counted\] line 2: the script cannot follow the default export/m);
});

test("a run that names --dir and --root reads both suites and --check cites from both, a run that names neither reads both of this repository's, and a --root that cannot be read exits with 2",()=>{
  const both=run("--check","--dir",suiteDir,"--root",unitRoot,"--ledger",join(fixtures,"ledger-complete.md"));
  assert.equal(both.code,1);
  assert.match(both.output,/16 rows cite 72 of the 72 tests declared in 14 spec files \(93 in a run\) and 0 of the 23 unit tests declared in 3 test files that import ui\/src \(24 in a run\)\./);
  assert.match(both.output,/^Tests no row cites \(23\):$/m);
  const own=run();
  assert.equal(own.code,0);
  assert.match(own.output,/^Classic e2e suite ui\/e2e, parsed without running: /m);
  assert.match(own.output,/^Unit tests that import ui\/src, tests\/\*\.test\.mjs, parsed without running: \d+ files, \d+ tests declared/m);
  const missing=run("--root",join(fixtures,"no-such-root"));
  assert.equal(missing.code,2);
  assert.match(missing.output,/^Cannot read the unit tests in /);
  assert.equal(run("--root").code,2);
});

test("a cell that names a test file and no title of it is reported, in the classic sources and in the new tests, since it cites nothing",()=>{
  assert.deepEqual(parseSources('a.spec.js; b.spec.js "a title"').problems,["a.spec.js with no title after it; quote the test's title, or write (all n)"]);
  assert.deepEqual(parseSources('a.spec.js "a title"; b.spec.js').problems,["b.spec.js with no title after it; quote the test's title, or write (all n)"]);
  assert.deepEqual(parseSources('a.spec.js "a title"; a.spec.js').problems,["a.spec.js with no title after it; quote the test's title, or write (all n)"]);
  assert.deepEqual(parseSources('a.spec.js b.spec.js (all 2)').problems,["a.spec.js with no title after it; quote the test's title, or write (all n)"]);
});

test("--check passes when every spec item a row names is a heading of a chapter and every new test names a test of the new UI or the server, and allows a row with neither",()=>{
  const {code,output}=run("--check","--root",carriedRoot,"--ledger",join(carriedRoot,"ledger.md"));
  assert.equal(code,0,output);
  assert.match(output,/^The new UI's side: 3 of the rows name a spec item and 2 a new test\.$/m);
  const [first,,third,fourth]=parseLedger(readFileSync(join(carriedRoot,"ledger.md"),"utf8")).rows;
  assert.deepEqual([first.items,first.milestone,first.behaviour],[["CONV-PLAN-01","WIRE-PLAN-01"],"M1","A turn shows its plan."]);
  assert.deepEqual(first.tests.map(ref=>ref.file),["ui-next/e2e/plans.spec.js","ui-next/e2e/plans.spec.js","ui-next/e2e/plans.spec.js","ui-next/src/composer/choices.test.ts","tests/turn-plan.test.mjs"]);
  assert.deepEqual([third.items,third.tests,fourth.items,fourth.tests],[["CONV-PLAN-01"],[],[],[]]);
});

test("--check names every spec item that is no heading of a chapter or is marked Removed, and every new test whose file or title is not there, names two tests, counts wrong, never runs or cannot be read",()=>{
  const ledger=join(carriedRoot,"ledger-gaps.md"),result=checkLedger([],readFileSync(ledger,"utf8"),{repository:carriedRoot});
  assert.equal(result.ok,false);
  assert.deepEqual(result.items,[
    "LEDGER-FIX-1 (line 5): CONV-NONE-01 is no heading of a chapter in docs/ui-spec","LEDGER-FIX-1 (line 5): CONV-NAMED-01 is no heading of a chapter in docs/ui-spec",
    "LEDGER-FIX-2 (line 6): CONV-OLD-01 is marked Removed in 03-conversation.md",
  ]);
  assert.deepEqual(result.tests,[
    'LEDGER-FIX-4 (line 8): ui-next/e2e/missing.spec.js "anything": there is no such file',
    'LEDGER-FIX-4 (line 8): ui/e2e/plans.spec.js "anything" is no test file of the new UI or the server (ui-next/e2e/*.spec.js, ui-next/src/**/*.test.ts or tests/*.test.mjs)',
    'LEDGER-FIX-5 (line 9): ui-next/e2e/plans.spec.js "a plan nobody shows" matches no test',
    'LEDGER-FIX-5 (line 9): ui-next/e2e/plans.spec.js "CONV-PLAN-01 a:"… matches 2 tests; a title names one',
    "LEDGER-FIX-6 (line 10): tests/turn-plan.test.mjs (all 3): the file has 2 tests",
    'LEDGER-FIX-7 (line 11): ui-next/e2e/plans.spec.js "CONV-PLAN-01 b: waits for a later item": the test "CONV-PLAN-01 b: waits for a later item" never runs, as it is marked skip',
    'LEDGER-FIX-7 (line 11): ui-next/src/composer/choices.test.ts "a level still to come": the test "a level still to come" never runs, as it is marked todo',
  ]);
  assert.deepEqual(result.problems,[
    'line 7 (LEDGER-FIX-3): spec item: cannot read "CONV-PLAN-01 (later)"; name items by their ids, separated by commas',
    "line 12 (LEDGER-FIX-8): new test: ui-next/e2e/plans.spec.js with no title after it; quote the test's title, or write (all n)",
    'line 13 (LEDGER-FIX-9): new test: cannot read "(a, the plan)"',
    'line 14 (LEDGER-FIX-10): new test: "no test:" belongs to the classic sources; a new test is a test',
  ]);
  const {code,output}=run("--check","--root",carriedRoot,"--ledger",ledger);
  assert.equal(code,1);
  assert.match(output,/^Spec items that no chapter states \(3\):$/m);
  assert.match(output,/^New tests that do not hold \(7\):$/m);
  assert.doesNotMatch(output,/Every test is cited/);
});

test("--carried lists every row to keep of the milestones named that names no spec item or no new test, and exits with 1 until there is none, while a dropped row waits for nothing",()=>{
  const ledger=join(carriedRoot,"ledger.md"),carried=(...argv)=>run("--carried",...argv,"--root",carriedRoot,"--ledger",ledger);
  const done=carried("M1");
  assert.equal(done.code,0,done.output);
  assert.match(done.output,/^Ledger tests\/fixtures\/ui-ledger\/carried\/ledger\.md, rows to keep that name a spec item and a new test: M1 2 of 2\.$/m);
  const left=carried("M1,M2");
  assert.equal(left.code,1);
  assert.deepEqual(left.output.split("\n"),[
    "Ledger tests/fixtures/ui-ledger/carried/ledger.md, rows to keep that name a spec item and a new test: M1 2 of 2, M2 0 of 2.","",
    "Rows the new UI does not carry yet (2):",
    "  LEDGER-FIX-3 (line 7, M2): no new test. A row that names its spec item and still waits for its test, with a behaviour long enough that the…",
    "  LEDGER-FIX-4 (line 8, M2): no spec item; no new test. A row that names neither.",
  ]);
  // With --check both reports show, and either one fails the run.
  const both=carried("M2","--check");
  assert.equal(both.code,1);
  assert.match(both.output,/^The new UI's side: 3 of the rows name a spec item and 2 a new test\.$/m);
  assert.match(both.output,/^Rows the new UI does not carry yet \(2\):$/m);
  assert.equal(carried("M1","--check").code,0);
});

test("--carried counts a row as carried only when what it names holds, so the gate cannot pass on a test that is not there or a row it cannot read",()=>{
  const ledger=join(carriedRoot,"ledger-gaps.md"),{code,output}=run("--carried","M1","--root",carriedRoot,"--ledger",ledger);
  assert.equal(code,1);
  assert.match(output,/rows to keep that name a spec item and a new test: M1 1 of 11\.$/m);
  assert.match(output,/^ {2}LEDGER-FIX-1 \(line 5, M1\): CONV-NONE-01 is no heading of a chapter in docs\/ui-spec; CONV-NAMED-01 is no heading of a chapter in docs\/ui-spec\. An item that is no heading/m);
  assert.match(output,/^ {2}LEDGER-FIX-4 \(line 8, M1\): ui-next\/e2e\/missing\.spec\.js "anything": there is no such file; ui\/e2e\/plans\.spec\.js "anything" is no test file/m);
  assert.match(output,/^ {2}LEDGER-FIX-9 \(line 13, M1\): no new test; new test: cannot read "\(a, the plan\)"\. Words beside a file/m);
  assert.doesNotMatch(output,/LEDGER-FIX-11/);
  const lost="| id | milestone | status |\n|---|---|---|\n| LEDGER-FIX-1 | M1 | keep |\n",held="| id | classic sources | spec item | new test | milestone | status |\n|---|---|---|---|---|---|\n| LEDGER-FIX-2 | no test: tests/turn-plan.test.mjs:1 | CONV-PLAN-01 | tests/turn-plan.test.mjs (all 2) | M1 | keep |\n";
  assert.equal(carriedRows(held,["M1"],{repository:carriedRoot}).ok,true);
  assert.deepEqual(carriedRows(held+"\n"+lost,["M1"],{repository:carriedRoot}).lost,['line 7: LEDGER-FIX-1 is in a table with no "classic sources" column']);
  assert.equal(carriedRows(held+"\n"+lost,["M1"],{repository:carriedRoot}).ok,false);
});

test("--carried refuses a milestone no row to keep has, a missing list and a company other than --check, so that a mistyped gate never passes",()=>{
  const at=["--root",carriedRoot,"--ledger",join(carriedRoot,"ledger.md")];
  const typo=run("--carried","M1,M11",...at);
  assert.equal(typo.code,2);
  assert.match(typo.output,/^No row to keep has the milestone "M11"\.$/m);
  assert.equal(run("--carried","",...at).code,2);
  assert.equal(run(...at,"--carried").code,2);
  assert.equal(run("--carried","M1","--list",...at).code,2);
  assert.match(run("--carried","M1","--json",...at).output,/--carried goes alone or with --check/);
  assert.equal(run("--carried","M1","--root",carriedRoot,"--ledger",join(carriedRoot,"no-such-ledger.md")).code,2);
});

// The problem a use of the runner's test other than a call of it, or of one of its members by name, gives.
const usedOtherwise=(line,name)=>"line "+line+": "+name+" is used other than by calling it or one of its members by name (passed on, kept, returned or picked by a computed key), so the script cannot see a test declared through that use; declare each test by calling "+name+" or one of its members by name";

test("a unit test file that uses test other than by calling it or one of its members by name cannot be counted in full: test passed to a function, kept in an object, a name or a parameter's default, returned, picked by a computed key or called through call, while a name declared to hold it is followed",()=>{
  const files=new Map(unitTests(join(fixtures,"unit-hidden")).map(file=>[file.file,file]));
  assert.deepEqual(files.get("tests/passed-on.test.mjs").problems,[usedOtherwise(9,"test"),usedOtherwise(13,"test")]);
  assert.deepEqual(files.get("tests/kept.test.mjs").problems,[usedOtherwise(7,"test"),usedOtherwise(9,"test"),usedOtherwise(12,"test"),usedOtherwise(15,"nodeTest"),usedOtherwise(18,"test")]);
  assert.deepEqual(files.get("tests/indirect.test.mjs").problems,[usedOtherwise(5,"test"),
    'line 6: test.call(undefined, "called through call", () => {}) calls test through call, so the script cannot see a test declared through it; declare each test by calling test or one of its members by name']);
  for(const name of ["tests/passed-on.test.mjs","tests/kept.test.mjs","tests/indirect.test.mjs"])assert.equal(files.get(name).tests.length,1,name+" shows one test");
  const followed=files.get("tests/followed.test.mjs");
  assert.deepEqual(followed.problems,[]);
  assert.deepEqual(followed.tests.map(item=>[...item.describe,item.title].join(" › ")),[
    "declared on a name that holds test","declared on a name that holds the module's test","a skipped test","a group on the module › in the module's group","a plain test",
  ]);
  assert.deepEqual(testsOutsideUnitFiles(join(fixtures,"unit-hidden"),[...files.values()]),[]);
});

test("a unit test file's import() of a computed name may load a module of ui/src when its text, or what the file gives a name the text uses, names ui/src, and any such import() may in a file that imports no module of ui/src by a path written out, so --check fails on both",()=>{
  const dir=join(fixtures,"unit-hidden"),suite=unitTests(dir),files=new Map(suite.map(file=>[file.file,file]));
  assert.deepEqual(suite.map(file=>file.file),["tests/followed.test.mjs","tests/given-path.test.mjs","tests/indirect.test.mjs","tests/kept.test.mjs","tests/known-import.test.mjs","tests/passed-on.test.mjs","tests/var-import.test.mjs"]);
  const unnamed=(line,text)=>"line "+line+": import("+text+") may load a module of ui/src, which the script cannot name; import the module by its path written out";
  assert.deepEqual(files.get("tests/var-import.test.mjs").problems,[unnamed(7,"target")]);
  assert.deepEqual(files.get("tests/known-import.test.mjs").problems,[unnamed(14,"other")]);
  assert.deepEqual(files.get("tests/given-path.test.mjs").problems,["line 6: import(path) loads a module the script cannot name, and the file imports no module of ui/src by a path written out, so it may be one of the suite's; import the module by its path written out"]);
  assert.deepEqual([files.get("tests/var-import.test.mjs").ui,files.get("tests/given-path.test.mjs").ui,files.get("tests/known-import.test.mjs").ui],[[],[],["labels.js"]]);
  assert.deepEqual(files.get("tests/var-import.test.mjs").tests.map(item=>item.title),["loads its module through a name"]);
  const ledger=join(fixtures,"ledger-unit-hidden.md"),result=checkLedger(suite,readFileSync(ledger,"utf8"),{repository:dir});
  assert.deepEqual([result.uncited,result.missing,result.sources,result.problems],[[],[],[],[]]);
  assert.equal(result.ok,false);
  assert.deepEqual(result.uncountable.map(item=>item.file),["tests/given-path.test.mjs","tests/indirect.test.mjs","tests/kept.test.mjs","tests/known-import.test.mjs","tests/passed-on.test.mjs","tests/var-import.test.mjs"]);
  const check=run("--check","--root",dir,"--ledger",ledger);
  assert.equal(check.code,1);
  assert.match(check.output,/^Unit test files the script cannot count in full \(6\):$/m);
  assert.match(check.output,/^ {2}tests\/var-import\.test\.mjs: line 7: import\(target\) may load a module of ui\/src/m);
  assert.doesNotMatch(check.output,/Every test is cited/);
  assert.match(run("--root",dir).output,/7 files, 11 tests declared, 11 in a run; they import 1 module of ui\/src\. 6 test files cannot be counted in full, as listed at the end\./);
  assert.match(run("--list","--root",dir).output,/^tests\/passed-on\.test\.mjs {2}\[cannot be counted\] line 9: test is used other than by calling it/m);
});

test("a spec file that uses Playwright's test other than by calling it or one of its members by name cannot be counted in full, while a name declared to hold it and a mergeTests() of it are followed",()=>{
  const source=[
    'import { test as base, mergeTests } from "@playwright/test";',
    'import { declareCases } from "./cases.js";',
    "const test = base.extend({ fixture: async ({}, use) => use(1) });",
    "const merged = mergeTests(base, test);",
    "const alias = test;",
    'test("a test of its own", async () => {});',
    'alias("declared on a name that holds the test", async () => {});',
    'merged("declared on a merged test", async () => {});',
    "declareCases(test);",
    'test[process.env.FLAG ? "skip" : "fixme"]("picked by a computed key", async () => {});',
    "export { base };",
  ].join("\n");
  const {tests,problems}=specTests(source,"hidden.spec.js");
  assert.deepEqual(tests.map(item=>item.title),["a test of its own","declared on a name that holds the test","declared on a merged test"]);
  assert.deepEqual(problems,[usedOtherwise(9,"test"),usedOtherwise(10,"test"),usedOtherwise(11,"base")]);
  assert.deepEqual(parsed("bindings.spec.js").problems,[]);
  assert.deepEqual(parsed("imports.spec.js").problems,[]);
});
