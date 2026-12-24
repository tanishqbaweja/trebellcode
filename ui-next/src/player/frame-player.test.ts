import assert from "node:assert/strict";
import test from "node:test";
import { timelineItem } from "../../../src/timeline-items.mjs";
import { RpcAnswerError, RpcUnansweredError } from "../socket/agent-socket";
import { createTrebellStore, itemAt, itemKey, turnKey } from "../store/store";
import { CONVERSATION_SEQUENCES, ROW_SAMPLE } from "./conversation-sequences";
import { FramePlayer, type FrameSequence } from "./frame-player";
import { NATIVE_TEXTS, NATIVE_TURN, SEQUENCES, THREAD, TIMELINE_FEATURES } from "./sequences";

// The frame player (U1-5): it plays a sequence of the server's frames into a store at the sequence's own pace, faster, or a step at a
// time, and answers the adapter's requests with the answers the sequence gives. A clock of the test's own stands in for setTimeout.

function testClock() {
  let now = 0;
  const timers: { at: number; run: () => void }[] = [];
  return {
    setTimer: (run: () => void, ms: number): unknown => {
      const timer = { at: now + ms, run };
      timers.push(timer);
      return timer;
    },
    clearTimer: (timer: unknown): void => {
      const at = timers.indexOf(timer as { at: number; run: () => void });
      if (at >= 0) timers.splice(at, 1);
    },
    /** Moves the clock on by ms, running each timer that falls due, in time order. */
    advance(ms: number): void {
      const until = now + ms;
      for (;;) {
        timers.sort((a, b) => a.at - b.at);
        const due = timers[0];
        if (!due || due.at > until) break;
        timers.shift();
        now = due.at;
        due.run();
      }
      now = until;
    },
    get waiting(): number {
      return timers.length;
    },
  };
}
const now = (run: () => void): unknown => (run(), null);
const settle = (): Promise<void> => new Promise(resolve => setImmediate(resolve));

const SHORT: FrameSequence = [
  { at: 0, connection: "ready", features: TIMELINE_FEATURES },
  { at: 100, frame: { method: "turn/started", params: { threadId: THREAD, turn: { id: "tu-1", status: "inProgress", items: [] } } } },
  { at: 300, frame: { method: "trebell/turn/phase", params: { threadId: THREAD, turnId: "tu-1", phase: { kind: "working", startedAtMs: 1 } } } },
  { at: 1000, frame: { method: "turn/completed", params: { threadId: THREAD, turn: { id: "tu-1", status: "completed", items: [] } } } },
];

test("the player plays a sequence at its own pace: each step after the time between it and the step before", () => {
  const clock = testClock();
  const player = new FramePlayer({ store: createTrebellStore(), sequence: SHORT, schedule: now, cancel: () => {}, ...clock });
  player.play();
  assert.equal(player.speed, 1);
  assert.equal(player.position, 0, "nothing plays at once but the steps at time 0, which wait for the clock");
  clock.advance(0);
  assert.equal(player.position, 1);
  clock.advance(99);
  assert.equal(player.position, 1);
  clock.advance(1);
  assert.equal(player.position, 2);
  clock.advance(200);
  assert.equal(player.position, 3);
  clock.advance(699);
  assert.equal(player.position, 3);
  clock.advance(1);
  assert.equal(player.position, 4);
  assert.equal(player.done, true);
  assert.equal(player.speed, 0, "at the end it stops playing");
  assert.equal(clock.waiting, 0);
});

test("the player plays faster at a higher speed, pauses, and plays a step at a time", () => {
  const clock = testClock();
  const store = createTrebellStore();
  const changes: string[] = [];
  const player = new FramePlayer({ store, sequence: SHORT, schedule: now, cancel: () => {}, ...clock, onChange: () => changes.push(`${player.position}@${player.speed}`) });
  player.play(4);
  clock.advance(25);
  assert.equal(player.position, 2, "100 ms of the sequence in 25 ms");
  player.pause();
  clock.advance(10_000);
  assert.equal(player.position, 2, "paused, nothing plays");
  assert.equal(player.step(), true);
  assert.equal(player.position, 3, "a step plays at once, whatever its time");
  assert.equal(selectPhase(store), "working");
  assert.equal(player.step(), true);
  assert.equal(player.step(), false, "past the end there is no step");
  assert.deepEqual(changes, ["0@4", "1@4", "2@4", "2@0", "3@0", "4@0"]);
  assert.throws(() => player.play(0), RangeError);
});

function selectPhase(store: ReturnType<typeof createTrebellStore>): string | null {
  return store.getState().turns.byKey[turnKey(THREAD, "tu-1")]?.phase?.kind ?? null;
}

test("a scripted answer goes to the first request of its method whose params hold its own, whether the request or the answer comes first", async () => {
  const thread = (id: string) => ({ thread: { id, runtime: "native", status: { type: "idle" } } });
  const sequence: FrameSequence = [
    { at: 0, connection: "ready", features: TIMELINE_FEATURES },
    { at: 1, answer: { method: "thread/resume", params: { threadId: "th-9" }, result: thread("th-9") } },
    { at: 2, show: THREAD },
    { at: 3, answer: { method: "thread/resume", params: { threadId: THREAD }, error: { code: -32602, message: "This server has no thread th-41.", data: { reason: "no-thread" } } } },
    { at: 4, show: "th-9" },
  ];
  const store = createTrebellStore();
  const player = new FramePlayer({ store, sequence, schedule: now, cancel: () => {} });
  const seen: unknown[] = [];
  while (player.step()) {
    await settle();
    seen.push([player.sent.length, store.getState().sync.byThread[THREAD] ?? null, store.getState().sync.byThread["th-9"] ?? null]);
  }
  assert.deepEqual(seen, [
    [0, null, null],
    [0, null, null],
    // The resume of th-41 waits: the answer for th-9 is not for it.
    [1, "reading", null],
    // Its own answer, an error, fails it.
    [1, "outOfDate", null],
    // The resume of th-9 finds its answer waiting.
    [2, "outOfDate", "current"],
  ]);
  assert.deepEqual(player.sent, [
    { method: "thread/resume", params: { threadId: THREAD, excludeTurns: true } },
    { method: "thread/resume", params: { threadId: "th-9", excludeTurns: true } },
  ]);
  assert.equal(store.getState().threads.byId["th-9"]?.runtime, "native");
});

test("a dropped connection fails the requests on their way, as a closed socket does; an error answer fails its request with the server's error", async () => {
  const sequence: FrameSequence = [
    { at: 0, connection: "ready", features: TIMELINE_FEATURES },
    { at: 1, answer: { method: "trebell/item/read", error: { code: -32602, message: "This turn has no item segment-tu-8-9.", data: { reason: "no-item" } } } },
    { at: 2, connection: "dropped" },
  ];
  const player = new FramePlayer({ store: createTrebellStore(), sequence, schedule: now, cancel: () => {} });
  player.step();
  const unanswered = player.request("thread/resume", { threadId: THREAD });
  const refused = player.request("trebell/item/read", { threadId: THREAD, turnId: "tu-8", itemId: "segment-tu-8-9" });
  player.step();
  await assert.rejects(refused, (error: unknown) => error instanceof RpcAnswerError && error.code === -32602 && (error.data as { reason?: string }).reason === "no-item");
  player.step();
  await assert.rejects(unanswered, (error: unknown) => error instanceof RpcUnansweredError && error.reason === "closed");
});

test("a thread whose read a drop cut off is out of date, so showing it again reads it", async () => {
  const sequence: FrameSequence = [
    { at: 0, connection: "ready", features: TIMELINE_FEATURES },
    { at: 1, show: THREAD },
    { at: 2, connection: "dropped" },
    { at: 3, connection: "ready", features: TIMELINE_FEATURES },
    { at: 4, answer: { method: "thread/resume", result: { thread: { id: THREAD, runtime: "native", status: { type: "idle" } } } } },
  ];
  const store = createTrebellStore();
  const player = new FramePlayer({ store, sequence, schedule: now, cancel: () => {} });
  const seen: unknown[] = [];
  while (player.step()) {
    await settle();
    seen.push(store.getState().sync.byThread[THREAD] ?? null);
  }
  assert.deepEqual(seen, [null, "reading", "outOfDate", "reading", "current"]);
  assert.equal(player.sent.length, 2, "read once before the drop, and again after it");
});

test("a sequence's compact step is the person's Compact of a thread, which the window asks of the server", async () => {
  const store = createTrebellStore();
  const sequence: FrameSequence = [
    { at: 0, connection: "ready", features: TIMELINE_FEATURES },
    { at: 1, compact: THREAD },
  ];
  const player = new FramePlayer({ store, sequence, schedule: now, cancel: () => {} });
  while (player.step()) await settle();
  assert.deepEqual(player.sent, [{ method: "thread/compact/start", params: { threadId: THREAD } }]);
  assert.equal(player.unanswered, 1, "the Compact waits for the server's answer");
  assert.equal(store.getState().compactions.byThread[THREAD]?.[0]?.state, "running");
});

// Every sequence the gallery plays: the player page's, the conversation's live and opened again, and the conversation's page of rows.
const GALLERY_SEQUENCES: readonly (readonly [string, FrameSequence])[] = [
  ...Object.entries(SEQUENCES),
  ...Object.entries(CONVERSATION_SEQUENCES).flatMap(([name, sequence]) => [[`conversation ${name}`, sequence.live] as const, [`conversation ${name} opened again`, sequence.reopen] as const]),
  ["the conversation's rows", ROW_SAMPLE],
];

test("every frame and every scripted answer of the gallery's sequences matches the wire contract (src/ui-protocol)", async () => {
  type FrameIssues = (message: unknown, options: { from: "server" | "window"; method?: string | null }) => readonly string[];
  const { frameIssues } = (await import("../../../src/ui-protocol/index.mjs")) as { frameIssues: FrameIssues };
  const mismatches: string[] = [];
  for (const [name, sequence] of GALLERY_SEQUENCES) {
    for (const step of sequence) {
      let issues: readonly string[] = [];
      if ("frame" in step) issues = frameIssues(step.frame, { from: "server" });
      else if ("answer" in step) {
        const { method, result, error } = step.answer;
        issues = frameIssues(error ? { id: 0, error } : { id: 0, result: result ?? null }, { from: "server", method });
      }
      if (issues.length > 0) mismatches.push(`${name} at ${String(step.at)} ms: ${issues.join("; ")}`);
    }
  }
  assert.deepEqual(mismatches, []);
});

test("every sequence of the gallery plays to its end with no step left unanswered, and the Native turn ends as its frames say", async () => {
  for (const [name, sequence] of GALLERY_SEQUENCES) {
    let changes = 0;
    const store = createTrebellStore();
    // The conversation's sequences play as the conversation opens a thread: with its newest turns.
    const newestTurnsOnOpen = name.startsWith("conversation");
    const player = new FramePlayer({ store, sequence, newestTurnsOnOpen, schedule: now, cancel: () => {}, onChange: () => (changes += 1) });
    while (player.step()) await settle();
    assert.equal(player.done, true, name);
    assert.equal(player.unanswered, 0, `${name}: every request the window sent was answered`);
    assert.equal(changes, sequence.length, `${name}: told after each step`);
    const times = sequence.map(step => step.at);
    assert.deepEqual(times, [...times].sort((a, b) => a - b), `${name}: its steps in the order of their times`);
  }
  const store = createTrebellStore();
  const player = new FramePlayer({ store, sequence: NATIVE_TURN, schedule: now, cancel: () => {} });
  while (player.step()) await settle();
  const reply = itemAt(store.getState(), turnKey(THREAD, "tu-8"), itemKey(THREAD, "tu-8", "segment-tu-8-3")) as unknown as { text: string } | undefined;
  assert.equal(reply?.text, NATIVE_TEXTS.reply);
});

test("U1-5: an exact edit in the conversation's sequences is the item the server sends for its call", () => {
  const edits = new Map<string, Readonly<Record<string, unknown>>>();
  const read = (value: unknown): void => {
    if (!value || typeof value !== "object") return;
    const item = value as Readonly<Record<string, unknown>>;
    if (item["tool"] === "replace_text" && item["status"] === "completed" && typeof item["id"] === "string") edits.set(item["id"], item);
    Object.values(item).forEach(read);
  };
  read(CONVERSATION_SEQUENCES);
  assert.ok(edits.size > 1, "the sequences hold exact edits");
  for (const item of edits.values()) {
    const { changes, ...call } = item;
    assert.ok(Array.isArray(changes) && changes.length === 1);
    assert.deepEqual(item, timelineItem(call));
  }
});
