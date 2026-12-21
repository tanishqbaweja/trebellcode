import test from "node:test";
import assert from "node:assert/strict";
import { boundDiagnosticText } from "../src/diagnostic-bounds.mjs";
import { LIVE_TOOL_OUTPUT_LIMIT, nativeCommandOutput } from "../src/native-command-output.mjs";

function capture(environment={},maxOutput=512*1024){
  const sent=[],display=nativeCommandOutput({maxOutput,environment,send:text=>sent.push(text)});
  return {sent,out:text=>display.write("stdout",Buffer.from(text)),err:text=>display.write("stderr",Buffer.from(text)),end:()=>display.end()};
}

// Check the frames already sent, not just the final replacement. The preceding line must come on the timer in every case.
const sample="violetLampSampleOnly";
for(const [name,first,rest,hidden,shown] of [
  ["a configured value",sample.slice(0,-1),sample.slice(-1),sample.slice(0,-1),"[redacted]"],
  ["a URL's user information","https://unit:noncredential","@example.invalid/x","unit:noncredential","https://[redacted]@example.invalid/x"],
  ["a key below its minimum length","sk-sample7","8","sample7","[redacted]"],
])test("the display keeps back "+name+" across timer flushes",t=>{
  t.mock.timers.enable({apis:["setTimeout"]});
  const {out,sent,end}=capture({SAMPLE_SECRET:sample});
  out("first\n"+first);t.mock.timers.tick(50);
  assert.ok(sent[0]?.startsWith("first\n"));
  out(rest+"\n");t.mock.timers.tick(50);
  assert.equal(sent.at(-1),"first\n"+shown+"\n");end();
  assert.equal(sent.some(text=>text.includes(hidden)),false);
});

test("a pipe's byte ceiling is not evidence that a partial value is safe to show",()=>{
  const {out,sent,end}=capture({SAMPLE_SECRET:sample},1024),prefix="a".repeat(1024-sample.length+1);
  out(prefix+sample);end();
  assert.ok(sent.at(-1).startsWith(prefix));
  assert.equal(sent.some(text=>text.includes(sample.slice(0,-1))),false);
});

test("each pipe masks its own fields without moving ordinary writes to the other side of an intervening line",()=>{
  const {out,err,sent,end}=capture({SAMPLE_SECRET:sample});
  err("first "+sample.slice(0,8));out("middle\n");err(sample.slice(8)+"\n");out("last\n");end();
  assert.equal(sent.length,1);
  assert.equal(sent[0].replace("[redacted]",""),"first middle\n\nlast\n");
  assert.ok(sent[0].includes("[redacted]"));
});

test("keeping back a possible prefix on one pipe must not expose the rest on the other pipe",t=>{
  t.mock.timers.enable({apis:["setTimeout"]});
  const {out,err,sent,end}=capture({SAMPLE_SECRET:sample});
  out("first\n"+sample[0]);t.mock.timers.tick(50);
  err(sample.slice(1)+"\n");t.mock.timers.tick(50);
  assert.equal(sent.at(-1),"first\n[redacted]\n");end();
  assert.equal(sent.some(text=>text.includes(sample.slice(1))),false);
});

test("a shorter pipe mask cannot hide the start of a longer match across pipes",t=>{
  t.mock.timers.enable({apis:["setTimeout"]});
  for(const [prefix,shown] of [["Bearer ","Bearer "],["Authorization: Basic ","Authorization: Basic "],["X-API-KEY: ","x-api-key: "],["",""]]){
    const {out,err,sent,end}=capture({SAMPLE_SECRET:sample});
    out(prefix+sample.slice(0,5));t.mock.timers.tick(50);
    err(sample.slice(5)+"\n");t.mock.timers.tick(50);end();
    assert.ok(sent.every(text=>!text.includes(sample.slice(0,5))&&!text.includes(sample.slice(5))),prefix);
    assert.equal(sent.at(-1),shown+"[redacted]\n");
  }
});

test("a field split across the pipes stays masked even without a configured value",()=>{
  const {out,err,sent,end}=capture();
  err("first\nBearer "+sample.slice(0,5));out(sample.slice(5)+"\nlast\n");end();
  assert.deepEqual(sent,["first\nBearer [redacted]\nlast\n"]);
});

test("a harmless partial URL is released at the end even after a timer flush",t=>{
  t.mock.timers.enable({apis:["setTimeout"]});
  const {out,sent,end}=capture();
  out("see https://example.invalid");t.mock.timers.tick(50);end();
  assert.equal(sent.at(-1),"see https://example.invalid");
});

for(const cut of ["head","tail"])test("the bounded display keeps whole characters at the "+cut+" cut",()=>{
  const {out,sent,end}=capture(),length=280000,note="\u{1d11e}";
  const [head,,tail]=boundDiagnosticText("a".repeat(length),LIVE_TOOL_OUTPUT_LIMIT).split("\n");
  const at=(cut==="head"?head.length:length-tail.length)-1;
  out(note+"a".repeat(at-note.length)+note+"b".repeat(length-at-2*note.length)+note);end();
  assert.ok(sent[0].length<=LIVE_TOOL_OUTPUT_LIMIT);
  assert.ok(sent[0].startsWith(note)&&sent[0].endsWith(note));
  assert.equal(/[\uD800-\uDFFF]/u.test(sent[0]),false);
});
