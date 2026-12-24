import assert from "node:assert/strict";
import test from "node:test";
import { startOf, type HarnessChoice } from "./harness-choices";

// Where a new thread runs (COMPOSER-HARNESS-02): the person's pick, else the harness last picked in this browser, else the app's default
// harness, else Trebell Native, each only while the server still offers it.

const CHOICES: readonly HarnessChoice[] = [
  { harness: "native", profiles: [] },
  { harness: "claude", profiles: [{ id: "claude-default", name: "Claude Code" }, { id: "work", name: "Work" }] },
  { harness: "muse", profiles: [{ id: "muse-default", name: "Muse Code" }] },
];

test("COMPOSER-HARNESS-02: a new thread runs where the person picked, else where the last one was picked, else in the app's default harness, else in Trebell Native", () => {
  const work = { harness: "claude", profile: "work" } as const, muse = { harness: "muse", profile: null } as const;
  assert.deepEqual(startOf(CHOICES, work, muse, "native"), work);
  assert.deepEqual(startOf(CHOICES, undefined, muse, "claude"), muse);
  assert.deepEqual(startOf(CHOICES, undefined, null, "claude"), { harness: "claude", profile: null });
  for (const other of ["codex", "gone", null]) assert.deepEqual(startOf(CHOICES, undefined, null, other), { harness: "native", profile: null });
});

test("COMPOSER-HARNESS-02: a harness with no profile left is passed over, and a profile that is gone gives way to the harness's own", () => {
  const cursor = { harness: "cursor", profile: null } as const;
  assert.deepEqual(startOf(CHOICES, cursor, null, "claude"), { harness: "claude", profile: null });
  assert.deepEqual(startOf(CHOICES, undefined, cursor, null), { harness: "native", profile: null });
  assert.deepEqual(startOf(CHOICES, { harness: "claude", profile: "removed" }, null, null), { harness: "claude", profile: null });
  // Before the profiles are read a remembered one stands.
  const unread = CHOICES.map(({ harness }) => ({ harness, profiles: [] })), work = { harness: "claude", profile: "work" } as const;
  assert.deepEqual(startOf(unread, undefined, work, null, false), work);
  assert.deepEqual(startOf(CHOICES, undefined, work, null), work);
});
