import test from "node:test";
import assert from "node:assert/strict";
import { codexAppServerExitText, codexStopReason } from "../src/codex-stop-reason.mjs";
import * as gui from "../src/gui-server.mjs";

const logs=(...texts)=>texts.map((text,at)=>({at,stream:"stderr",text}));

// A Codex app-server that stopped was named by the last line it wrote, which a launcher's stack frames or exit-code summary, or
// Trebell's own note of the exit, often were. The line that says what failed wins.
test("a Codex app-server's stop reason is the line that says what failed, past stack frames, warnings and exit summaries",()=>{
  assert.equal(codexStopReason(logs("Error: failed to bind 127.0.0.1:4500: address in use\n","app-server exited code=1 signal=null\n")),"failed to bind 127.0.0.1:4500: address in use");
  assert.equal(codexStopReason(logs("thread 'main' panicked at core/src/rollout.rs:88:5:\nrollout file is corrupt\nnote: run with `RUST_BACKTRACE=1` environment variable to display a backtrace\n")),"thread 'main' panicked at core/src/rollout.rs:88:5:");
  assert.equal(codexStopReason("TypeError [ERR_INVALID_ARG_TYPE]: The \"path\" argument must be of type string\n    at Object.join (node:path:1172:7)\n    at main (codex.js:12:3)\nThe launcher stopped with exit code 1\n"),"TypeError [ERR_INVALID_ARG_TYPE]: The \"path\" argument must be of type string");
  assert.equal(codexStopReason(logs("WARNING: proceeding, even though we could not update PATH\n","fatal: not a git repository\n","remote app-server exited code=128 signal=null\n")),"fatal: not a git repository");
  assert.equal(codexStopReason("starting the listener\nthe config file names a model this account cannot use\n"),"the config file names a model this account cannot use","with no error line, the last line that says something");
  assert.equal(codexStopReason("Error: "+"x".repeat(400)).length,300);
  for(const nothing of [[],"","\n\n",logs("app-server exited code=1 signal=null\n"),[{stream:"stdout",text:"Error: on stdout\n"}]])assert.equal(codexStopReason(nothing),null,JSON.stringify(nothing));
});

// A start that failed says why in those words too.
test("an app-server that exited before it was ready is named with the line that says what failed",()=>{
  const exited=text=>({child:{exitCode:1,signalCode:null},environment:null,logs:[{at:1,stream:"stderr",text},{at:2,stream:"stderr",text:"app-server exited code=1 signal=null\n"}]});
  assert.equal(gui.appServerStartError(exited("Error: failed to load config.toml: unknown field `modle`\n    at load (config.js:4:1)\nexit code 1\n"),"Codex"),"Codex app-server profile 'Codex' exited before it was ready: failed to load config.toml: unknown field `modle`");
});

// The thread says what became of its own app-server in the server's words (trebellAppServerExit's message): how it ended, what it
// wrote of why, and the turn that ended with it.
test("a thread's Codex app-server that died is worded with how it ended, what it wrote of why and the turn that ended with it",()=>{
  assert.equal(codexAppServerExitText({signal:"SIGKILL",turnRunning:true}),"The Codex app-server running this thread was stopped by SIGKILL, so the turn that was running ended. Trebell started it again.");
  assert.equal(codexAppServerExitText({code:1,reason:"could not write the rollout file: the disk is full",turnRunning:true}),'The Codex app-server running this thread exited with code 1 after it wrote "could not write the rollout file: the disk is full", so the turn that was running ended. Trebell started it again.');
  assert.equal(codexAppServerExitText({code:0}),"The Codex app-server running this thread exited with code 0. Trebell started it again.");
  assert.equal(codexAppServerExitText(),"The Codex app-server running this thread exited. Trebell started it again.");
});
