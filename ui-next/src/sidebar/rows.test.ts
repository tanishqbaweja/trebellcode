import assert from "node:assert/strict";
import test from "node:test";
import type { ThreadFeedRecord } from "../protocol/wire";
import { ageOf, folderName, harnessName, markPulses, otherHarness, pullRequestChip, rowEnd, rowState, stateWord } from "./rows";
import { AgeClock } from "./age-clock";
import { menuActions } from "./source";

// What a thread's row shows, from its feed record alone (SIDEBAR-ROW-01, SIDEBAR-STATUS-01), its menu's items (SIDEBAR-MENU-01), and the
// clock its age reads (PRIN-VOICE-02, PERF-P1).

const NOW = new Date(2026, 11, 16, 12, 0, 0).getTime();
const run = (patch: Partial<Pick<ThreadFeedRecord, "pending" | "run" | "unseen">>) => ({ pending: null, run: "idle" as const, unseen: null, ...patch });

test("SIDEBAR-STATUS-01: the mark says what waits on the person first, then a Stop, the turn at work or a send, then a failure, then a finish", () => {
  assert.equal(rowState(run({ pending: "approval", run: "working", unseen: "failed" })), "approval");
  assert.equal(rowState(run({ pending: "question" })), "question");
  assert.equal(rowState(run({ pending: "form" })), "form");
  assert.equal(rowState(run({ run: "stopping", unseen: "finished" })), "stopping");
  assert.equal(rowState(run({ run: "working", unseen: "failed" })), "working");
  assert.equal(rowState(run({ run: "starting" })), "sending");
  assert.equal(rowState(run({ unseen: "failed" })), "failed");
  assert.equal(rowState(run({ unseen: "finished" })), "finished");
  assert.equal(rowState(run({})), "idle");
  assert.equal(stateWord("approval"), "sidebar.status.approval");
  assert.equal(stateWord("idle"), null, "no mark, no word");
  assert.deepEqual(["working", "sending", "stopping", "approval", "finished"].map(state => markPulses(state as never)), [true, true, false, false, false], "only the working mark pulses; stopping is the working mark at rest");
});

test("PRIN-VOICE-02: ages read now, 5m, 3h, 2d up to 7 days, then the date in the person's locale", () => {
  assert.deepEqual(ageOf(NOW - 59_000, NOW), { id: "format.age.now" });
  assert.deepEqual(ageOf(NOW + 5_000, NOW), { id: "format.age.now" }, "a time a little ahead of the clock reads now");
  assert.deepEqual(ageOf(NOW - 5 * 60_000, NOW), { id: "format.age.minutes", values: { minutes: 5 } });
  assert.deepEqual(ageOf(NOW - 3 * 3_600_000 - 59_000, NOW), { id: "format.age.hours", values: { hours: 3 } });
  assert.deepEqual(ageOf(NOW - 2 * 86_400_000, NOW), { id: "format.age.days", values: { days: 2 } });
  assert.deepEqual(ageOf(NOW - 7 * 86_400_000 - 1000, NOW), { id: "format.age.days", values: { days: 7 } });
  assert.deepEqual(ageOf(new Date(2026, 11, 1, 12).getTime(), NOW, "en-US"), { data: "Dec 1" });
  assert.deepEqual(ageOf(new Date(2025, 5, 3, 12).getTime(), NOW, "en-US"), { data: "Jun 3, 2025" });
});

test("SIDEBAR-ROW-01 d: a snoozed thread's row reads when it wakes, and once that time has passed while it is still snoozed, Due to wake", () => {
  const snoozed = { section: { kind: "snoozed" as const, name: null }, activityAtMs: NOW - 60_000 };
  // Monday 9:00 in the person's own time zone, which the row reads it in.
  const monday = new Date(2026, 11, 21, 9, 0).getTime();
  const shown = rowEnd({ ...snoozed, snoozedUntil: monday }, NOW, "en-US");
  assert.ok("id" in shown && shown.id === "sidebar.row.wakes", "Wakes, with its time");
  assert.match(String("id" in shown ? shown.values?.["time"] : ""), /^Mon \d{1,2}:00/);
  assert.deepEqual(rowEnd({ ...snoozed, snoozedUntil: NOW - 1 }, NOW), { id: "sidebar.row.wakeDue" });
  assert.deepEqual(rowEnd({ ...snoozed, snoozedUntil: null }, NOW), { id: "format.age.minutes", values: { minutes: 1 } }, "no wake time, the age");
  assert.deepEqual(rowEnd({ section: { kind: "active", name: null }, snoozedUntil: monday, activityAtMs: NOW - 60_000 }, NOW), { id: "format.age.minutes", values: { minutes: 1 } });
});

test("SIDEBAR-ROW-01 a, b, c: a project is named by its folder's own name, another harness by its name, and pull requests by the first's number", () => {
  assert.equal(folderName("H:/work/parser"), "parser");
  assert.equal(folderName("H:\\work\\parser-docs\\"), "parser-docs");
  assert.equal(folderName("C:\\"), "C:\\", "a root is named by its path");
  assert.deepEqual(harnessName("claude"), { id: "harness.claude" });
  assert.deepEqual(harnessName("native"), { id: "harness.native" });
  assert.deepEqual(harnessName("newharness"), { data: "newharness" });
  assert.equal(otherHarness({ harness: "claude" }), true);
  assert.equal(otherHarness({ harness: "native" }), false);
  const pr = (number: number) => ({ number, url: `https://example.test/pull/${String(number)}`, state: "open" });
  assert.equal(pullRequestChip({ pullRequests: [] }), null);
  assert.equal(pullRequestChip({ pullRequests: [pr(42)] }), "#42");
  assert.equal(pullRequestChip({ pullRequests: [pr(42), pr(43)] }), "#42 +1");
});

test("SIDEBAR-MENU-01 a, b, e: the menu's items follow the thread's section, and another harness's thread offers Copy ID alone", () => {
  const native = (kind: ThreadFeedRecord["section"]["kind"]) => ({ harness: "native", section: { kind, name: null } });
  assert.deepEqual(menuActions(native("pinned"), true), ["unpin", "snooze", "settle", "fork", "copyId", "archive", "delete"]);
  assert.deepEqual(menuActions(native("snoozed"), false), ["pin", "wake", "settle", "copyId", "archive", "delete"]);
  assert.deepEqual(menuActions(native("settled"), false), ["pin", "snooze", "unsettle", "copyId", "archive", "delete"]);
  assert.deepEqual(menuActions({ harness: "claude", section: { kind: "pinned", name: null } }, true), ["copyId"]);
});

test("SIDEBAR-ROW-01, PERF-P1: the rows' clock moves on once a minute, waits while the shown thread's turn runs, and moves on when it ends", () => {
  let now = 1_000;
  let waiting = false;
  let changed: (() => void) | null = null;
  const timers: (() => void)[] = [];
  const clock = new AgeClock({
    now: () => now,
    waiting: () => waiting,
    watchWaiting: listener => {
      changed = listener;
      return () => {
        changed = null;
      };
    },
    setTimer: run => (timers.push(run), timers.length),
    clearTimer: () => {},
  });
  let heard = 0;
  const stop = clock.subscribe(() => (heard += 1));
  assert.equal(timers.length, 1, "a minute's timer while a row reads it");
  now = 61_000;
  timers[0]?.();
  assert.equal(clock.now(), 61_000);
  assert.equal(heard, 1);
  waiting = true;
  now = 121_000;
  timers[0]?.();
  assert.equal(clock.now(), 61_000, "it waits while a turn runs in the shown thread");
  assert.equal(heard, 1);
  (changed as (() => void) | null)?.();
  assert.equal(heard, 1, "still waiting");
  waiting = false;
  (changed as (() => void) | null)?.();
  assert.equal(clock.now(), 121_000, "the turn's end moves it on at once");
  assert.equal(heard, 2);
  stop();
  assert.equal(changed, null, "no row reads it, it stops watching");
});
