// The part of a command its step names (src/step-command.mjs, docs/ui-spec/03-conversation.md CONV-STEP-01): what the agent wanted to run,
// without the shell around it, a change of folder or variables to set. The whole line stays with the step.
import test from "node:test";
import assert from "node:assert/strict";
import { mainCommand, stepCommand } from "../src/step-command.mjs";
import { timelineItem } from "../src/timeline-items.mjs";

const reads=(pairs)=>{for(const [line,main] of pairs)assert.equal(mainCommand(line),main,line)};

test("CONV-STEP-01: a command is named without the shell that runs it, however the shell was called",()=>reads([
  ['"C:\\Program Files\\PowerShell\\7\\pwsh.exe" -NoLogo -NoProfile -Command "npm test"',"npm test"],
  ["C:\\WINDOWS\\System32\\WindowsPowerShell\\v1.0\\powershell.exe -ExecutionPolicy Bypass -Command 'Get-ChildItem -Recurse src'","Get-ChildItem -Recurse src"],
  ["powershell -c Get-Content package.json | Select-Object -First 5","Get-Content package.json | Select-Object -First 5"],
  ['cmd.exe /d /s /c "npm run build"',"npm run build"],
  ["/bin/bash -lc 'npm test'","npm test"],
  ["bash -o pipefail -lc \"node --test | tail -20\"","node --test | tail -20"],
  ["/bin/zsh -lc 'echo '\\''it runs'\\'''","echo 'it runs'"],
  ['bash -lc "sh -c \'npm test\'"',"npm test"],
  ["bash scripts/check.sh --all","bash scripts/check.sh --all"],
  ["npm test","npm test"],
]));

test("CONV-STEP-01: a change of folder, variables and the shell's own settings before a command are left out, and never the command",()=>reads([
  ["cd H:/work/parser && npm test","npm test"],
  ["cd \"H:/work/my parser\"; NODE_ENV=test CI=1 npm test","npm test"],
  ["set -euo pipefail\nexport PATH=\"$HOME/bin:$PATH\"\n# Run the tests\nnpm test","npm test"],
  ["$env:NODE_ENV='test'; $ErrorActionPreference = 'Stop'; Set-Location parser; npm test","npm test"],
  ["cd parser & npm test","npm test"],
  ["source venv/bin/activate && python -m pytest -k 'a && b'","python -m pytest -k 'a && b'"],
  ["npm run build && npm test","npm run build && npm test"],
  ["cd parser","cd parser"],
  ["bash -lc 'cd parser'","cd parser"],
  ["settle --all && cdk deploy","settle --all && cdk deploy"],
  ["npm test 2>&1 | tail -5","npm test 2>&1 | tail -5"],
]));

test("CONV-STEP-01: a program by its whole path goes by its name, a script of several lines by its first, and a very long line is cut",()=>{
  reads([
    ['"C:\\Program Files\\nodejs\\node.exe" scripts/check.mjs',"node scripts/check.mjs"],
    ["/usr/bin/python3 -m http.server","python3 -m http.server"],
    ["node - <<'EOF'\nconsole.log(1)\nEOF","node - <<'EOF' …"],
    ["./run.sh --all","./run.sh --all"],
    ["",""],
  ]);
  const long=mainCommand("echo "+"x".repeat(900));assert.equal(long.length,300);assert.ok(long.endsWith("…"));
  // A quote that never closes, as a line a harness cut has, is no reason to lose the rest of it.
  assert.equal(mainCommand("bash -lc 'npm test"),"'npm test");
});

test("CONV-STEP-01, WIRE-SHAPE-02: a command's step says what ran, the part that matters and the agent's own words for it, each only where it says more",()=>{
  const command=(line,rawInput,fields={})=>stepCommand({type:"commandExecution",id:"c",command:line,rawInput,status:"completed",...fields});
  const line='cd "H:/work/parser" && npm test 2>&1 | tail -20';
  assert.deepEqual(command(line,{command:line,description:"Run the parser's tests"}),{main:"npm test 2>&1 | tail -20",purpose:"Run the parser's tests"},"Claude Code");
  assert.deepEqual(command("Run the parser's tests",{command:"npm test"}),{line:"npm test",purpose:"Run the parser's tests"},"OpenCode, whose title is its words");
  assert.deepEqual(command("Run command",{command:"npm test"}),{line:"npm test"},"a title that says nothing is no purpose");
  assert.deepEqual(command("pwsh",{command:"cd parser; npm test"}),{line:"cd parser; npm test",main:"npm test"},"nor is the shell's name");
  assert.deepEqual(command("npm test",{command:"cd parser && npm test"}),{line:"cd parser && npm test",main:"npm test"},"nor a part of the line");
  assert.deepEqual(command("`echo probe`",{command:"echo probe"}),{line:"echo probe"},"Cursor's title is the command itself");
  assert.deepEqual(command("Execute `echo probe`",{variant:"Bash",command:"echo probe"}),{line:"echo probe"},"Grok Build's repeats it");
  assert.deepEqual(command("Execute `echo probe`",{variant:"Bash",command:"echo probe",description:"Probe the shell"}),{line:"echo probe",purpose:"Probe the shell"});
  assert.deepEqual(command(["pwsh.exe","-Command","npm test"],undefined),{main:"npm test"},"an argument list");
  assert.deepEqual(command("Run run_command?",{CommandLine:"npm test",Cwd:"/work"}),{line:"npm test"},"Antigravity's name for its tool");
  assert.deepEqual(command("npm test",undefined),{});assert.equal(command("",undefined),null);
  const native=args=>stepCommand({type:"dynamicToolCall",id:"n",namespace:"trebell_terminal",tool:"run",arguments:args});
  assert.deepEqual(native({command:"pwsh",args:["-NoProfile","-Command","cd src; npm test"]}),{main:"npm test"});
  assert.deepEqual(native({command:"node",args:["--test"]}),{});
  assert.deepEqual(native({command:"C:\\Program Files\\nodejs\\node.exe",args:["print.mjs"]}),{main:"node print.mjs"},"a program's path is one word, spaces and all");
  assert.deepEqual(native({command:"C:\\Program Files\\nodejs\\node.exe"}),{main:"node"});assert.deepEqual(native({command:"npm test"}),{},"while a command alone can be a whole line");
  assert.deepEqual(stepCommand({type:"dynamicToolCall",id:"p",namespace:"trebell_process",tool:"start",arguments:{command:"npm",args:["run","dev"]}}),{main:"npm run dev"},"one Native starts in the background");
  assert.equal(stepCommand({type:"dynamicToolCall",id:"n",namespace:"docs",tool:"run",arguments:{command:"x"}}),null);
});
