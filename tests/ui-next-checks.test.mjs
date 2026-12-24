import test from "node:test";
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { existsSync, globSync, readFileSync } from "node:fs";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

// npm test runs the new UI's own unit tests, which sit beside the code they test (ui-next/src/**/*.test.ts), with Node's test runner
// through tsx, as the classic's tests/*.test.mjs run, and checks the new UI's TypeScript, which its build does not: Vite only strips
// the types. The check is npm run ui-next:typecheck's: tsc --noEmit over the app (ui-next/tsconfig.json) and over its unit tests
// (ui-next/tsconfig.test.json), whose project adds Node's types for node:test, which the app, a page in a browser, must not see.
const repoRoot=fileURLToPath(new URL("..",import.meta.url));
const UNIT_TESTS="ui-next/src/**/*.test.ts";
const ROUTES_TEST="ui-next/src/router/routes.test.ts";
const PROJECTS=["ui-next","ui-next/tsconfig.test.json"];
const TSC=join(repoRoot,"node_modules","typescript","bin","tsc");
const pkg=JSON.parse(readFileSync(join(repoRoot,"package.json"),"utf8"));

// A child runs as a file of its own: Node's test runner marks the files it starts (NODE_TEST_CONTEXT), and a runner started under
// that mark would report to this file instead of printing.
function run(args,{cwd=repoRoot}={}){
  const {NODE_TEST_CONTEXT:_mark,...env}=process.env;
  return new Promise(resolve=>execFile(process.execPath,args,{cwd,env,windowsHide:true,maxBuffer:16*1024*1024},(error,stdout,stderr)=>resolve({code:error?(typeof error.code==="number"?error.code:1):0,output:`${stdout}${stderr}`})));
}
const tsc=(project,options)=>run([TSC,"--noEmit","-p",project],options);

test("the new UI's test launchers isolate their homes without passing a Claude configuration override",()=>{
  const launchers=["ui-next/playwright.config.mjs","ui-next/e2e/desktop-window.spec.js"];
  const overrides=launchers.filter(name=>/\bCLAUDE_CONFIG_DIR\s*[:=]/i.test(readFileSync(join(repoRoot,name),"utf8")));
  assert.deepEqual(overrides,[],"leave the variable absent even for a temporary home");
});

// The build fails on such an import, or leaves a name out that is only missed once a page asks for it. Neither shows in the types.
test("what the new UI shares with the server reaches no module of Node's, which a page cannot load",()=>{
  const FROM=/(?:^|[\s;}])(?:import|export)\s*(?:[\w$*{][^"';]*?\sfrom\s*)?["']([^"']+)["']/g,shared=new Set(),found=[];
  const importsOf=file=>[...readFileSync(file,"utf8").matchAll(FROM)].map(([,name])=>name);
  const follow=(file,way)=>{
    for(const name of importsOf(file)){
      if(name.startsWith("node:")&&shared.has(file)){found.push([...way,name].join(" > "));continue}
      const at=resolve(dirname(file),name);
      if(!name.startsWith(".")||!name.endsWith(".mjs")||!existsSync(at)||shared.has(at))continue;
      shared.add(at);follow(at,[...way,relative(repoRoot,at).replaceAll("\\","/")]);
    }
  };
  for(const file of globSync("ui-next/src/**/*.{ts,tsx}",{cwd:repoRoot}))if(!/\.test\.tsx?$/.test(file))follow(join(repoRoot,file),[file.replaceAll("\\","/")]);
  assert.ok(shared.size>10,"the shared modules are found");
  assert.deepEqual(found,[]);
});

test("npm test and npm run test:fast run the new UI's unit tests through tsx with the classic's tests",async()=>{
  for(const name of ["test","test:fast"]){
    const args=pkg.scripts[name].split(/\s+/);
    assert.equal(args[0],"node",name);
    assert.equal(args[args.indexOf("--import")+1],"tsx",`${name} runs through tsx`);
    assert.ok(args.includes("--test"),name);
    assert.ok(args.includes("tests/*.test.mjs"),`${name} still runs the classic's tests`);
    // Quoted, so that no shell expands the pattern (a POSIX shell would read ** as *): Node's test runner expands it on every platform.
    assert.ok(args.includes(`"${UNIT_TESTS}"`),`${name} runs ${UNIT_TESTS}`);
  }
  // CI's unit job runs what npm test runs, so it hands the runner the same pattern.
  const ciRuns=readFileSync(join(repoRoot,".github","workflows","ci.yml"),"utf8").split(/\r?\n/).map(line=>line.trim()).filter(line=>line.startsWith("node --import tsx --test "));
  assert.equal(ciRuns.length,1,"CI's unit job starts the test runner once");
  assert.ok(ciRuns[0].split(/\s+/).includes(`"${UNIT_TESTS}"`),`CI's unit job runs ${UNIT_TESTS}`);
  assert.ok(globSync(UNIT_TESTS,{cwd:repoRoot}).map(file=>file.replace(/\\/g,"/")).includes(ROUTES_TEST),"the pattern finds the new UI's unit tests");
  // The runner started as the script starts it runs a TypeScript test through tsx and it passes. It is handed one test file, not the
  // pattern: npm test's own run takes every file the pattern finds, so handing it the pattern here would run each of them twice.
  const result=await run(["--import","tsx","--test","--test-reporter=tap",ROUTES_TEST]);
  assert.equal(result.code,0,result.output);
  assert.ok(Number(/^# pass (\d+)$/m.exec(result.output)?.[1])>=1,"at least one of the new UI's unit tests ran:\n"+result.output);
  assert.match(result.output,/^# fail 0$/m);
});

test("the new UI typechecks: tsc --noEmit over its app and over its unit tests finds no error",async()=>{
  assert.equal(pkg.scripts["ui-next:typecheck"],PROJECTS.map(project=>`tsc --noEmit -p ${project}`).join(" && "));
  for(const project of PROJECTS){
    const result=await tsc(project);
    assert.equal(result.code,0,`tsc --noEmit -p ${project}:\n${result.output}`);
  }
  // Each project checks its own files: the app's leaves the unit tests out, and the unit tests' takes them with what they import.
  const listed=async project=>(await run([TSC,"--noEmit","-p",project,"--listFilesOnly"])).output.split(/\r?\n/).map(line=>line.trim().replace(/\\/g,"/")).filter(Boolean);
  const [app,unit]=await Promise.all(PROJECTS.map(listed));
  const has=(files,path)=>files.some(file=>file.endsWith("/"+path));
  assert.ok(has(app,"ui-next/src/main.tsx")&&has(app,"ui-next/src/router/routes.ts"),"the app's project checks the app");
  assert.ok(!has(app,"ui-next/src/router/routes.test.ts"),"the app's project leaves the unit tests out");
  assert.ok(!app.some(file=>/\/@types\/node\//.test(file)),"the app's project has no Node types");
  assert.ok(has(unit,"ui-next/src/router/routes.test.ts")&&has(unit,"ui-next/src/router/routes.ts"),"the unit tests' project checks the tests and what they import");
});

test("the typecheck fails on a type error",async t=>{
  const dir=await mkdtemp(join(tmpdir(),"trebell-typecheck-"));
  t.after(()=>rm(dir,{recursive:true,force:true,maxRetries:8,retryDelay:100}));
  await writeFile(join(dir,"tsconfig.json"),JSON.stringify({extends:join(repoRoot,"ui-next","tsconfig.json").replace(/\\/g,"/"),compilerOptions:{types:[]},include:["wrong.ts"]}));
  await writeFile(join(dir,"wrong.ts"),"export const count: number = \"three\";\n");
  const result=await tsc(dir,{cwd:dir});
  assert.notEqual(result.code,0,result.output);
  assert.match(result.output,/wrong\.ts.*TS2322/s);
});
