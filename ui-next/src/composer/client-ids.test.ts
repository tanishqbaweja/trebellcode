import assert from "node:assert/strict";
import { webcrypto } from "node:crypto";
import test from "node:test";
import { newClientMessageId } from "./client-ids";

// The client ids of the person's sends (WIRE-SUBMIT-01; DECISIONS, S1-10a repair question): a random UUID each, never counted per page
// load, so two page loads or two windows never send one id twice. The e2e checks two page loads of the app itself (live-wiring.spec.js).

const UUID_ID = /^c-[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

test("WIRE-SUBMIT-01: every client id is c- and a random version 4 UUID, and 10,000 of them are all different", () => {
  const ids = Array.from({ length: 10_000 }, () => newClientMessageId());
  for (const id of ids.slice(0, 50)) assert.match(id, UUID_ID);
  assert.equal(new Set(ids).size, ids.length);
});

test("WIRE-SUBMIT-01: a page that is not a secure context, with no randomUUID, makes its client ids from random bytes the same way", () => {
  const random = { getRandomValues: (array: Uint8Array<ArrayBuffer>): Uint8Array<ArrayBuffer> => webcrypto.getRandomValues(array) };
  const ids = Array.from({ length: 1_000 }, () => newClientMessageId(random));
  for (const id of ids) assert.match(id, UUID_ID);
  assert.equal(new Set(ids).size, ids.length);
  // Two pages whose random bytes are the same make the same id: nothing else, no count, goes into it.
  const fixed = { getRandomValues: (array: Uint8Array<ArrayBuffer>): Uint8Array<ArrayBuffer> => array.fill(0xab) };
  assert.equal(newClientMessageId(fixed), newClientMessageId(fixed));
  assert.equal(newClientMessageId(fixed), "c-abababab-abab-4bab-abab-abababababab");
});
