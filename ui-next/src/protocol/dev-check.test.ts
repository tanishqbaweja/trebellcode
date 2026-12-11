import assert from "node:assert/strict";
import test from "node:test";
import { checkFrame } from "./dev-check";

// The development build's check of every frame against the wire contract (src/protocol/dev-check.ts): it loads the schemas on its first
// frame, logs a frame that does not match with what is wrong, and logs nothing for one that matches.

test("the development check logs a frame that does not match the wire contract, naming what is wrong, and nothing for one that matches", async t => {
  const logged: unknown[][] = [];
  t.mock.method(console, "warn", (...args: unknown[]) => logged.push(args));
  const delta = { threadId: "th-41", turnId: "tu-8", itemId: "segment-tu-8-1", offset: 0, delta: "I'll read the parser" };
  checkFrame({ method: "item/agentMessage/delta", params: delta }, null);
  checkFrame({ method: "item/agentMessage/delta", params: { ...delta, offset: undefined } }, null);
  checkFrame({ id: 0, result: { item: { type: "textSegment", id: "segment-tu-8-1" }, open: true, turnStatus: "inProgress" } }, "trebell/item/read");
  for (let waited = 0; logged.length < 2 && waited < 5_000; waited += 10) await new Promise(resolve => setTimeout(resolve, 10));
  assert.equal(logged.length, 2, "two of the three frames do not match");
  const [first, second] = logged;
  assert.match(String(first?.[0]), /item\/agentMessage\/delta does not match 15-wire\.md/);
  assert.deepEqual(first?.[1], ["params.offset: Invalid input: expected number, received undefined"]);
  assert.match(String(second?.[0]), /trebell\/item\/read does not match 15-wire\.md/);
  assert.ok((second?.[1] as string[]).some(line => line.startsWith("result.item.")), "the read's item is missing the segment's fields");
});
