import assert from "node:assert/strict";
import test from "node:test";
import { defaultStart } from "../socket/bootstrap";
import { outOf, startOf, type HarnessChoice } from "./harness-choices";

// Where a new thread runs (COMPOSER-HARNESS-02): the person's pick, else the harness last picked in this browser, else the app's default
// harness, else Trebell Native, each only while the server still offers it. What Settings names for new threads comes after the pick alone (PROVIDER-START-01).

const CHOICES: readonly HarnessChoice[] = [
  { harness: "native", profiles: [] },
  { harness: "claude", profiles: [{ id: "claude-default", name: "Claude Code" }, { id: "work", name: "Work" }] },
  { harness: "muse", profiles: [{ id: "muse-default", name: "Muse Code" }] },
];

test("COMPOSER-HARNESS-02: a new thread runs where the person picked, else where the last one was picked, else in the app's default harness, else in Trebell Native", () => {
  const work = { harness: "claude", profile: "work" } as const, muse = { harness: "muse", profile: null } as const;
  assert.deepEqual(startOf(CHOICES, work, null, muse, "native"), work);
  assert.deepEqual(startOf(CHOICES, undefined, null, muse, "claude"), muse);
  assert.deepEqual(startOf(CHOICES, undefined, null, null, "claude"), { harness: "claude", profile: null });
  for (const other of ["codex", "gone", null]) assert.deepEqual(startOf(CHOICES, undefined, null, null, other), { harness: "native", profile: null });
});

test("COMPOSER-HARNESS-02 d, PRIN-NATIVE-01: Codex, which every fresh install names, is the person's default only once the first run is done, and any other default was picked", () => {
  const choices: readonly HarnessChoice[] = [...CHOICES, { harness: "codex", profiles: [{ id: "codex-default", name: "Codex" }] }];
  const firstIn = (harness: string | null, firstRunDone: boolean) => startOf(choices, undefined, null, null, defaultStart({ harness, firstRunDone })).harness;
  assert.deepEqual([firstIn("codex", false), firstIn("codex", true)], ["native", "codex"]);
  assert.deepEqual([firstIn("claude", false), firstIn("claude", true), firstIn(null, true)], ["claude", "claude", "native"]);
});

test("COMPOSER-HARNESS-02: a harness with no profile left is passed over, and a profile that is gone gives way to the harness's own", () => {
  const cursor = { harness: "cursor", profile: null } as const;
  assert.deepEqual(startOf(CHOICES, cursor, null, null, "claude"), { harness: "claude", profile: null });
  assert.deepEqual(startOf(CHOICES, undefined, null, cursor, null), { harness: "native", profile: null });
  assert.deepEqual(startOf(CHOICES, { harness: "claude", profile: "removed" }, null, null, null), { harness: "claude", profile: null });
  // Before the profiles are read a remembered one stands.
  const unread = CHOICES.map(({ harness }) => ({ harness, profiles: [] })), work = { harness: "claude", profile: "work" } as const;
  assert.deepEqual(startOf(unread, undefined, null, work, null, false), work);
  assert.deepEqual(startOf(CHOICES, undefined, null, work, null), work);
});

test("PROVIDER-START-01 b, c and d: a draft starts in what Settings names before what was used last and after the person's own pick, whole or not at all, and why it cannot is told", () => {
  const named = (harness: "claude" | "codex" | "cursor", profile: string | null = null) => ({ harness, profile, provider: null, model: null }), last = { harness: "muse", profile: null } as const;
  assert.deepEqual(startOf(CHOICES, undefined, named("claude"), last, null), { harness: "claude", profile: null });
  assert.deepEqual(startOf(CHOICES, undefined, named("claude", "work"), last, null), { harness: "claude", profile: "work" });
  assert.deepEqual(startOf(CHOICES, last, named("claude"), null, null), last);
  assert.deepEqual([startOf(CHOICES, undefined, named("cursor"), last, null), startOf(CHOICES, undefined, named("claude", "removed"), last, null)], [last, last]);
  assert.deepEqual([outOf(CHOICES, named("cursor")), outOf(CHOICES, named("claude", "removed")), outOf(CHOICES, named("claude", "work")), outOf(CHOICES, named("claude"))], ["off", "gone", null, null]);
  // Until the profiles were read one that is named stands, as reading another's models would start its harness for nothing.
  assert.equal(startOf(CHOICES, undefined, named("claude", "removed"), last, null, false).profile, "removed");
});
