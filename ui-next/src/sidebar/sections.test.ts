import assert from "node:assert/strict";
import test from "node:test";
import type { ThreadFeedRecord } from "../protocol/wire";
import { drawnRange, entryOffsets, scrollToShow } from "./drawn";
import { isFolded, listEntries, sidebarSections, threadCount } from "./sections";

// The thread list's sections and the part of it that is drawn (SIDEBAR-LIST-01).

function feedRecord(id: string, patch: Partial<ThreadFeedRecord> = {}): ThreadFeedRecord {
  return {
    id,
    harness: "native",
    runtimeInstanceId: null,
    title: `Thread ${id}`,
    project: { path: "H:/work/parser", environmentId: null },
    section: { kind: "active", name: null },
    snoozedUntil: null,
    archived: false,
    parentThreadId: null,
    run: "idle",
    pending: null,
    lastError: null,
    unseen: null,
    attention: null,
    activityAtMs: 1_765_350_000_000,
    pullRequests: [],
    seq: 1,
    ...patch,
  };
}

const recordsOf = (records: readonly ThreadFeedRecord[]): Record<string, ThreadFeedRecord> => Object.fromEntries(records.map(record => [record.id, record]));

test("SIDEBAR-LIST-01 a: the sections read Pinned, General, Active, the named ones, Snoozed and Settled, each thread once, in the feed's order", () => {
  const records = [
    feedRecord("set-1", { section: { kind: "settled", name: null } }),
    feedRecord("act-1"),
    feedRecord("rel-1", { section: { kind: "named", name: "Release" } }),
    feedRecord("pin-1", { section: { kind: "pinned", name: null } }),
    feedRecord("gen-1", { section: { kind: "general", name: null }, project: null }),
    feedRecord("snz-1", { section: { kind: "snoozed", name: null } }),
    feedRecord("ops-1", { section: { kind: "named", name: "Ops" } }),
    feedRecord("act-2"),
    feedRecord("rel-2", { section: { kind: "named", name: "Release" } }),
    feedRecord("pin-2", { section: { kind: "pinned", name: null } }),
  ];
  const order = records.map(record => record.id);
  const sections = sidebarSections([...order, "act-1", "gone"], recordsOf(records));
  assert.deepEqual(
    sections.map(section => [section.key, section.name, section.threadIds]),
    [
      ["pinned", null, ["pin-1", "pin-2"]],
      ["general", null, ["gen-1"]],
      ["active", null, ["act-1", "act-2"]],
      ["named:Release", "Release", ["rel-1", "rel-2"]],
      ["named:Ops", "Ops", ["ops-1"]],
      ["snoozed", null, ["snz-1"]],
      ["settled", null, ["set-1"]],
    ],
  );
  assert.equal(threadCount(sections), 10, "each thread once, and an id with no record is not listed");
});

test("SIDEBAR-LIST-01: a section with no thread does not show, and within a section the order is the feed's", () => {
  const records = [feedRecord("b"), feedRecord("a"), feedRecord("c")];
  const sections = sidebarSections(["c", "a", "b"], recordsOf(records));
  assert.deepEqual(sections.map(section => section.key), ["active"]);
  assert.deepEqual(sections[0]?.threadIds, ["c", "a", "b"]);
});

test("SIDEBAR-LIST-01 f: Snoozed and Settled start folded, every other section open, and a section the person pressed keeps their choice", () => {
  const records = [feedRecord("a"), feedRecord("s", { section: { kind: "settled", name: null } }), feedRecord("z", { section: { kind: "snoozed", name: null } })];
  const sections = sidebarSections(["a", "s", "z"], recordsOf(records));
  assert.deepEqual(sections.map(section => isFolded(section, {})), [false, true, true]);
  assert.deepEqual(
    listEntries(sections, {}).map(entry => entry.key),
    ["section:active", "row:a", "section:snoozed", "section:settled"],
  );
  assert.deepEqual(
    listEntries(sections, { settled: false, active: true }).map(entry => entry.key),
    ["section:active", "section:snoozed", "section:settled", "row:s"],
  );
});

test("SIDEBAR-SEARCH-01: match every word across title and project name, open folded matches without changing the folds", () => {
  const project = { path: "H:/work/parser-docs", environmentId: null };
  const projects = [{ ...project, name: "Manual", id: "local" }, { ...project, environmentId: "other", name: "Parser", id: "other" }];
  const records = recordsOf([
    feedRecord("a", { project, title: "Release notes" }),
    feedRecord("b", { project: projects[1]!, title: "Release plan", section: { kind: "settled", name: null } }),
    feedRecord("c", { project: projects[1]!, title: "Review" }),
  ]);
  const sections = sidebarSections(["a", "b", "c"], records);
  const keys = (query: string) => listEntries(sections, {}, { query, records, projects }).map(entry => entry.key);
  assert.deepEqual(keys("  PARSER   release "), ["section:settled", "row:b"]);
  assert.deepEqual(keys("work"), []);
  assert.deepEqual(keys("manual"), ["section:active", "row:a"]);
  assert.deepEqual(keys("  "), ["section:active", "row:a", "row:c", "section:settled"]);
  // What matches keeps the list's own order.
  const newest = sidebarSections(["c", "b", "a"], records);
  assert.deepEqual(listEntries(newest, {}, { query: "re", records, projects }).map(entry => entry.key), ["section:active", "row:c", "row:a", "section:settled", "row:b"]);
});

test("SIDEBAR-LIST-01 d: of 1,000 rows only those within a view's height of the view are drawn, and the list's height reaches the last", () => {
  const heights = [28, ...Array.from({ length: 1000 }, () => 32)];
  const offsets = entryOffsets(heights);
  assert.equal(offsets[offsets.length - 1], 28 + 32_000);
  const view = 860;
  const top = drawnRange(offsets, 0, view);
  assert.equal(top.start, 0);
  assert.ok(top.end - top.start <= 100, `${String(top.end - top.start)} entries drawn at the top`);
  const middle = drawnRange(offsets, 16_000, view);
  assert.ok(middle.end - middle.start <= 100, `${String(middle.end - middle.start)} entries drawn in the middle`);
  assert.ok((offsets[middle.start] ?? 0) <= 16_000 - view && (offsets[middle.end] ?? 0) >= 16_000 + 2 * view, "a view's height above and below");
  const endTop = (offsets[offsets.length - 1] ?? 0) - view;
  const bottom = drawnRange(offsets, endTop, view);
  assert.equal(bottom.end, 1001, "scrolled to its end, the last row is drawn");
  assert.equal(scrollToShow(offsets, 1000, 0, view), (offsets[1001] ?? 0) - view, "the last row is shown at the view's bottom");
  assert.equal(scrollToShow(offsets, 3, 0, view), null, "a row in view needs no scroll");
  assert.equal(scrollToShow(offsets, 0, 500, view), 0);
  assert.deepEqual(drawnRange(entryOffsets([]), 0, view), { start: 0, end: 0 });
});
