import { useState, useSyncExternalStore } from "react";
import type { ThreadFeedRecord } from "../../protocol/wire";
import { Home } from "../../screens/Home";
import { Shell } from "../../shell/Shell";
import { storeAgeClock } from "../../sidebar/app-source";
import { menuHasItem } from "../../sidebar/RowMenu";
import { SidebarSourceProvider, type SidebarSource } from "../../sidebar/source";
import { withFeed } from "../../store/timeline";
import { createTrebellStore } from "../../store/store";

// The gallery's sidebar page (U1-12a): the shell with a sidebar of its own store, which holds a thread in every section and in every
// state a row can show (SIDEBAR-ROW-01, SIDEBAR-STATUS-01): waiting on the person, working, sending, stopping, failed and finished while
// the person was elsewhere, another harness's thread, pull requests, a General chat, a named section, a snoozed thread with its wake time
// and one due to wake, an untitled thread and a long title. A press on a row shows it as the current one; nothing is sent anywhere.

const MINUTE = 60_000;

function sampleRecords(now: number): ThreadFeedRecord[] {
  const base = (id: string, title: string | null, ago: number, patch: Partial<ThreadFeedRecord> = {}): ThreadFeedRecord => ({
    id,
    harness: "native",
    runtimeInstanceId: null,
    title,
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
    activityAtMs: now - ago,
    pullRequests: [],
    seq: 1,
    ...patch,
  });
  return [
    base("th-pinned", "Keep the parser's error format", 40 * MINUTE, { section: { kind: "pinned", name: null }, pullRequests: [{ number: 42, url: "https://example.test/pull/42", state: "open" }, { number: 43, url: "https://example.test/pull/43", state: "open" }] }),
    base("th-general", "What makes a good error message", 3 * 60 * MINUTE, { section: { kind: "general", name: null }, project: null }),
    base("th-approval", "Plan the move to the new reader", 1 * MINUTE, { run: "working", pending: "approval" }),
    base("th-working", "Fix the parser's offsets when a line ends in a tab and the next one starts with a byte order mark", 20_000, { run: "working", pullRequests: [{ number: 42, url: "https://example.test/pull/42", state: "open" }] }),
    base("th-sending", "Add a test for the offsets", 5_000, { run: "starting" }),
    base("th-stopping", "Rename the columns", 2 * MINUTE, { run: "stopping" }),
    base("th-failed", "Update the benchmarks", 5 * MINUTE, { unseen: "failed", lastError: { message: "The provider refused the key.", atMs: now - 5 * MINUTE } }),
    base("th-finished", "Add the export test", 60 * MINUTE, { unseen: "finished" }),
    base("th-claude", "Review the lexer", 2 * 24 * 60 * MINUTE, { harness: "claude" }),
    base("th-untitled", null, 9 * 24 * 60 * MINUTE),
    base("th-release", "Release notes", 30 * MINUTE, { section: { kind: "named", name: "Release" } }),
    base("th-snoozed", "Look at the flaky test again", 4 * 60 * MINUTE, { section: { kind: "snoozed", name: null }, snoozedUntil: now + 3 * 24 * 60 * MINUTE }),
    base("th-due", "Check the nightly run", 6 * 60 * MINUTE, { section: { kind: "snoozed", name: null }, snoozedUntil: now - MINUTE }),
    base("th-settled", "Move the docs", 7 * 24 * 60 * MINUTE, { section: { kind: "settled", name: null } }),
  ];
}

function startSidebarPage(): SidebarSource {
  const store = createTrebellStore();
  store.setState(state => ({ ...withFeed(state, sampleRecords(Date.now()), [], 1, { replace: true }), threadList: { listed: true, reading: false, failed: false, reason: null } }));
  let current: string | null = "th-working";
  const listeners = new Set<() => void>();
  const watch = (listener: () => void): (() => void) => {
    listeners.add(listener);
    return () => listeners.delete(listener);
  };
  const show = (threadId: string | null): void => {
    current = threadId;
    for (const listener of [...listeners]) listener();
  };
  return {
    store,
    clock: storeAgeClock(store, () => current),
    useCurrentThread: () => useSyncExternalStore(watch, () => current, () => current),
    openThread: show,
    readAhead: () => null,
    newThread: () => show(null),
    retryList: () => {},
    offers: action => menuHasItem(action),
    act: () => {},
  };
}

export function SidebarGalleryPage() {
  const [source] = useState(startSidebarPage);
  return (
    <SidebarSourceProvider value={source}>
      <Shell panel="closed" connection="ready" onTogglePanel={() => {}}>
        <Home />
      </Shell>
    </SidebarSourceProvider>
  );
}
