import type { ServerMessage } from "../../adapter/timeline-adapter";
import type { SubmitParams, ThreadCost } from "../../protocol/wire";
import { RpcAnswerError } from "../../socket/agent-socket";

// A stand-in for Trebell's server on the gallery's threads and composer pages (ThreadsPage.tsx, ComposerPage.tsx), a development tool: it
// answers the window's reads of many Trebell Native threads, in the shapes of 15-wire, and plays the frames of their turns as the relay
// would send them to a timeline window. Its threads are made from their ids, so every load holds the same ones. It answers thread/resume
// with a thread's record and its running turn (WIRE-RESUME-01), thread/turns/list with pages of 20 whole turns newest first from a cursor
// (WIRE-HISTORY-01), a send (WIRE-SUBMIT-01) by starting the turn it asks for, or for a follow-up to the running turn by queueing it or
// steering it in, and a Compact (thread/compact/start) with its compaction. A test makes a thread's reads slow or held until it says, its
// resume fail, a page fail or a cursor unknown, a send refused, held until it says, or its submission failed before its turn, and starts a
// turn that streams its reply, runs steps, reports its usage, takes a Stop or ends while another thread shows. Every request the window
// sends is kept, in order.

/** A request of the window's, as the stand-in got it. */
export interface Sent {
  readonly method: string;
  readonly params: unknown;
}

/** A thread the stand-in holds: its id, its name and its stored turns, oldest first, each in the timeline shape. */
interface Held {
  readonly id: string;
  readonly name: string;
  readonly turns: Record<string, unknown>[];
  /** The turn that runs, in the timeline shape, with its items so far. */
  live: Record<string, unknown> | null;
}

const PAGE = 20;
const MODEL = { model: "gpt-5.6", modelLabel: "GPT-5.6", permissionProfile: "supervised" } as const;
const SENTENCES = [
  "The parser now counts each column from the start of its line.",
  "A tab counts as one column, as the editor shows it.",
  "The tests cover a file with no newline at its end.",
  "Each error names its file, its line and its column.",
  "A line of only spaces keeps its last column.",
  "The offsets of a file that starts with a byte order mark skip it.",
];
const ASKS = ["Fix the column counts", "Now the tabs", "Check the last line", "Name the file in each error", "Keep the spaces", "Skip the byte order mark"];

const sentence = (index: number): string => SENTENCES[index % SENTENCES.length] ?? "";
const segment = (id: string, phase: "commentary" | "final", text: string, turnId: string) => ({
  type: "textSegment",
  id,
  phase,
  text,
  reply: phase === "final" ? { itemId: `assistant-${turnId}`, offset: 0 } : null,
  superseded: null,
});
const readStep = (turnId: string, status: "inProgress" | "completed", path = "src/parser.mjs") => ({
  type: "dynamicToolCall",
  id: `call-${turnId}`,
  namespace: "trebell_repo",
  tool: "read_source",
  arguments: { path },
  status,
  ...(status === "completed" ? { success: true } : {}),
});
const message = (turnId: string, text: string, clientId: string | null = null) => ({ type: "userMessage", id: `user-${turnId}`, clientId, content: [{ type: "text", text }] });

/** A stored turn of a thread: the person's message, the model's commentary, a read of the parser and the final reply. */
function storedTurn(index: number, atMs: number): Record<string, unknown> {
  const id = `tu-${String(index)}`;
  return {
    id,
    status: "completed",
    startedAt: Math.floor(atMs / 1000),
    startedAtMs: atMs,
    completedAt: Math.floor((atMs + 4000) / 1000),
    durationMs: 4000,
    error: null,
    ...MODEL,
    itemsView: "full",
    items: [
      message(id, `${ASKS[index % ASKS.length] ?? "Go on"}, step ${String(index)}`),
      segment(`segment-${id}-1`, "commentary", "I'll read the parser first.", id),
      readStep(id, "completed"),
      segment(`segment-${id}-2`, "final", `${sentence(index)} ${sentence(index + 1)} ${sentence(index + 2)}`, id),
    ],
  };
}

/** How many turns each thread holds, from its id: th-long 45, th-forty 40, th-twenty 20, any other 3. */
export const turnCount = (threadId: string): number => ({ "th-long": 45, "th-forty": 40, "th-twenty": 20 })[threadId] ?? 3;

const record = (thread: Held, active: boolean) => ({
  id: thread.id,
  runtime: "native",
  cwd: "H:/work/parser",
  name: thread.name,
  status: active ? { type: "active", activeFlags: [] } : { type: "idle" },
  turns: [],
  historyMode: "paginated",
});

const cursorOf = (turnId: string): string => `turn:${turnId}`;

export class ThreadsServer {
  /** Every request the window sent, in order. */
  readonly sent: Sent[] = [];
  readonly #threads = new Map<string, Held>();
  readonly #deliver: (message: ServerMessage) => void;
  readonly #delays = new Map<string, number>();
  // The threads whose reads are held, each with the answers that wait until the test releases them.
  readonly #heldReads = new Map<string, (() => void)[]>();
  // The thread's next resume fails, with the server's words.
  readonly #readFailures = new Map<string, string>();
  readonly #failures = new Map<string, string>();
  readonly #forgotten = new Set<string>();
  // The thread's next send, refused or failed before its turn: the server's words, and how many ms after the send it says so.
  readonly #refusals = new Map<string, { readonly reason: string; readonly ms: number }>();
  readonly #sendFailures = new Map<string, { readonly reason: string; readonly ms: number }>();
  // How many replies stream in each thread now.
  readonly #streams = new Map<string, number>();
  readonly #timers = new Set<ReturnType<typeof setTimeout>>();
  // While sends are held, each waits here, answered once the test releases them.
  #holdingSends = false;
  readonly #heldSends: (() => void)[] = [];
  #submissions = 0;
  #turns = 100;
  #compactions = 0;
  readonly #compactFailures = new Map<string, string>();

  failNextCompact(threadId: string, reason: string): void {
    this.#compactFailures.set(threadId, reason);
  }

  /** deliver: hands a frame to the window, as the socket hands it to the timeline adapter. */
  constructor(threadIds: readonly string[], names: (threadId: string) => string, deliver: (message: ServerMessage) => void) {
    this.#deliver = deliver;
    const start = Date.now() - 3_600_000;
    for (const id of threadIds) {
      const count = turnCount(id);
      this.#threads.set(id, { id, name: names(id), turns: Array.from({ length: count }, (_, index) => storedTurn(index + 1, start + index * 10_000)), live: null });
    }
  }

  /** The thread's next reads answer after this many ms. */
  delay(threadId: string, ms: number): void {
    this.#delays.set(threadId, ms);
  }

  /** The thread's reads, its resume and its pages, are held from now on: none is answered until releaseReads. */
  holdReads(threadId: string): void {
    if (!this.#heldReads.has(threadId)) this.#heldReads.set(threadId, []);
  }

  /** Answers every read held so far, in the order they came, and holds none from now on. */
  releaseReads(): void {
    const held = [...this.#heldReads.values()].flat();
    this.#heldReads.clear();
    for (const answer of held) answer();
  }

  /** The thread's next resume fails with this reason, as a server that cannot read the thread answers. */
  failNextRead(threadId: string, reason: string): void {
    this.#readFailures.set(threadId, reason);
  }

  /** The thread's next page of earlier turns fails with this reason. */
  failNextPage(threadId: string, reason: string): void {
    this.#failures.set(threadId, reason);
  }

  /** The thread's next page of earlier turns names a cursor the server no longer knows (-32602). */
  forgetCursor(threadId: string): void {
    this.#forgotten.add(threadId);
  }

  /** The thread's next send is refused ms after it is sent, as a server that cannot read the send's params answers (WIRE-SUBMIT-01). */
  refuseNextSend(threadId: string, reason: string, ms: number): void {
    this.#refusals.set(threadId, { reason, ms });
  }

  /** The thread's next send is taken, and its submission fails ms later, before its turn starts (WIRE-SUBMIT-04). */
  failNextSend(threadId: string, reason: string, ms: number): void {
    this.#sendFailures.set(threadId, { reason, ms });
  }

  /** While on, each send the window makes is kept, and answered only once releaseSends is called, as a slow server answers. */
  holdSends(on: boolean): void {
    this.#holdingSends = on;
  }

  /** Answers the sends held so far, in the order they came. */
  releaseSends(): void {
    for (const answer of this.#heldSends.splice(0)) answer();
  }

  /** Whether a reply streams in the thread. */
  streaming(threadId: string): boolean {
    return (this.#streams.get(threadId) ?? 0) > 0;
  }

  /** Whether a turn runs in the thread. */
  runs(threadId: string): boolean {
    return this.#threads.get(threadId)?.live != null;
  }

  /** Stops every turn it plays. */
  dispose(): void {
    for (const timer of this.#timers) clearTimeout(timer);
    this.#timers.clear();
  }

  /** The socket's side of the window's requests. */
  request(method: string, params: unknown): Promise<unknown> {
    this.sent.push({ method, params });
    const given = (params ?? {}) as Record<string, unknown>;
    const threadId = typeof given["threadId"] === "string" ? given["threadId"] : "";
    const thread = this.#threads.get(threadId);
    switch (method) {
      case "thread/resume":
        return this.#later(threadId, () => {
          if (!thread) throw new RpcAnswerError(method, { code: -32602, message: `This server has no thread ${threadId}.` });
          const failure = this.#readFailures.get(threadId);
          if (failure !== undefined) {
            this.#readFailures.delete(threadId);
            throw new RpcAnswerError(method, { code: -32603, message: failure });
          }
          return { thread: record(thread, thread.live !== null), turnsBackwardsCursor: null, itemsBackwardsCursor: null, ...(thread.live ? { liveTurn: thread.live } : {}) };
        });
      case "thread/turns/list":
        return this.#later(threadId, () => this.#page(method, thread, typeof given["cursor"] === "string" ? given["cursor"] : null));
      case "trebell/turn/submit": {
        const params = given as unknown as SubmitParams;
        if (!this.#holdingSends) return this.#answerSubmit(method, params);
        return new Promise(resolve => this.#heldSends.push(() => resolve(this.#answerSubmit(method, params))));
      }
      case "thread/compact/start":
        return this.#later(threadId, () => {
          if (!thread) throw new RpcAnswerError(method, { code: -32602, message: `This server has no thread ${threadId}.` });
          const failure = this.#compactFailures.get(threadId);
          if (failure) {
            this.#compactFailures.delete(threadId);
            throw new RpcAnswerError(method, { code: -32603, message: failure });
          }
          this.#compactions += 1;
          return { compaction: { id: `compaction-${String(this.#compactions)}` } };
        });
      default:
        return Promise.reject(new RpcAnswerError(method, { code: -32601, message: `The stand-in does not answer ${method}.` }));
    }
  }

  // A send's answer: refused, when a test asked for that, else its submission.
  #answerSubmit(method: string, params: SubmitParams): Promise<unknown> {
    const target = "threadId" in params.target ? params.target.threadId : "";
    const refusal = this.#refusals.get(target);
    if (refusal === undefined) return Promise.resolve(this.#submit(params));
    this.#refusals.delete(target);
    return new Promise((_, reject) => this.#after(refusal.ms, () => reject(new RpcAnswerError(method, { code: -32602, message: refusal.reason }))));
  }

  // An answer after the thread's delay, if a test gave it one, and once the test releases it, if it holds the thread's reads.
  #later(threadId: string, answer: () => unknown): Promise<unknown> {
    const ms = this.#delays.get(threadId) ?? 0;
    return new Promise((resolve, reject) => {
      const run = (): void => {
        try {
          resolve(answer());
        } catch (error) {
          reject(error instanceof Error ? error : new Error(String(error)));
        }
      };
      const go = (): void => {
        if (ms <= 0) queueMicrotask(run);
        else this.#after(ms, run);
      };
      const held = this.#heldReads.get(threadId);
      if (held) held.push(go);
      else go();
    });
  }

  // A page of 20 whole turns, newest first, from the turn the cursor names, with its running turn as the resume gives it.
  #page(method: string, thread: Held | undefined, cursor: string | null): unknown {
    if (!thread) throw new RpcAnswerError(method, { code: -32602, message: "Thread not found" });
    if (cursor !== null) {
      const failure = this.#failures.get(thread.id);
      if (failure !== undefined) {
        this.#failures.delete(thread.id);
        throw new RpcAnswerError(method, { code: -32603, message: failure });
      }
      if (this.#forgotten.delete(thread.id)) throw new RpcAnswerError(method, { code: -32602, message: "Thread turn cursor no longer exists" });
    }
    const turns = [...thread.turns, ...(thread.live ? [thread.live] : [])];
    let start = turns.length - 1;
    if (cursor !== null) start = turns.findIndex(turn => cursorOf(String(turn["id"])) === cursor);
    if (start < 0) throw new RpcAnswerError(method, { code: -32602, message: "Thread turn cursor no longer exists" });
    const data = turns.slice(Math.max(0, start - PAGE + 1), start + 1).reverse();
    const next = start - PAGE >= 0 ? turns[start - PAGE] : undefined;
    return { data, nextCursor: next ? cursorOf(String(next["id"])) : null, backwardsCursor: data[0] ? cursorOf(String(data[0]["id"])) : null };
  }

  #after(ms: number, run: () => void): void {
    const timer = setTimeout(() => {
      this.#timers.delete(timer);
      run();
    }, ms);
    this.#timers.add(timer);
  }

  #frame(method: string, params: Record<string, unknown>): void {
    this.#deliver({ method, params });
  }

  /**
   * A running turn in a thread: it starts with the person's message (or the one a send gave), then the model's call. When the window
   * sent it, its message carries the send's client id. Returns the turn's id.
   */
  startTurn(threadId: string, text: string, clientId: string | null = null): string {
    const thread = this.#threads.get(threadId);
    if (!thread) return "";
    this.#turns += 1;
    const id = `tu-${String(this.#turns)}`;
    const now = Date.now();
    thread.live = { id, status: "inProgress", startedAt: Math.floor(now / 1000), startedAtMs: now, completedAt: null, durationMs: null, error: null, ...MODEL, itemsView: "full", items: [message(id, text, clientId)] };
    this.#frame("turn/started", { threadId, turn: thread.live });
    this.#frame("trebell/turn/phase", { threadId, turnId: id, phase: { kind: "model-call", model: "gpt-5.6", provider: "openai", call: 1, startedAtMs: now } });
    return id;
  }

  /**
   * The running turn's reply, streamed: pieces of `chars` characters every `everyMs` ms for `seconds`, as a final segment, in sentences
   * of the stand-in's own. Returns once it has started.
   */
  streamReply(threadId: string, { seconds, chars = 24, everyMs = 31 }: { readonly seconds: number; readonly chars?: number; readonly everyMs?: number }): void {
    const thread = this.#threads.get(threadId);
    const live = thread?.live;
    if (!thread || !live) return;
    const turnId = String(live["id"]);
    const itemId = `segment-${turnId}-${String((live["items"] as unknown[]).length)}`;
    // Open while it streams: its phase is known only once it completes (WIRE-SEGMENT-01).
    const item: Record<string, unknown> = { type: "textSegment", id: itemId, phase: null, text: "", reply: null, superseded: null };
    const items = live["items"] as Record<string, unknown>[];
    items.push(item);
    this.#frame("item/started", { threadId, turnId, item: { ...item }, startedAtMs: Date.now() });
    const pieces = Math.max(1, Math.floor((seconds * 1000) / everyMs));
    const words = SENTENCES.join(" ") + " ";
    let sentPieces = 0;
    this.#streams.set(threadId, (this.#streams.get(threadId) ?? 0) + 1);
    const done = (): void => {
      this.#streams.set(threadId, Math.max(0, (this.#streams.get(threadId) ?? 0) - 1));
    };
    const next = (): void => {
      if (thread.live !== live) {
        done();
        return;
      }
      const offset = String(item["text"]).length;
      let delta = "";
      while (delta.length < chars) delta += words.charAt((offset + delta.length) % words.length);
      item["text"] = String(item["text"]) + delta;
      this.#frame("item/agentMessage/delta", { threadId, turnId, itemId, offset, delta });
      sentPieces += 1;
      if (sentPieces < pieces) this.#after(everyMs, next);
      else {
        item["phase"] = "final";
        item["reply"] = { itemId: `assistant-${turnId}`, offset: 0 };
        this.#frame("item/completed", { threadId, turnId, item: { ...item }, completedAtMs: Date.now() });
        done();
      }
    };
    this.#after(everyMs, next);
  }

  /** Steps that start in the running turn, one every `everyMs` ms, each a read of another file, each done everyMs after it starts. */
  runSteps(threadId: string, count: number, everyMs = 200): void {
    const thread = this.#threads.get(threadId);
    const live = thread?.live;
    if (!thread || !live) return;
    const turnId = String(live["id"]);
    const now = Date.now();
    this.#frame("trebell/turn/phase", { threadId, turnId, phase: { kind: "working", startedAtMs: now } });
    for (let index = 0; index < count; index += 1) {
      this.#after(everyMs * (index + 1), () => {
        if (thread.live !== live) return;
        const items = live["items"] as Record<string, unknown>[];
        const step = { ...readStep(`${turnId}-${String(index + 1)}`, "inProgress", `src/part-${String(index + 1)}.mjs`) };
        items.push(step);
        this.#frame("item/started", { threadId, turnId, item: step, startedAtMs: Date.now() });
        this.#after(everyMs, () => {
          if (thread.live !== live) return;
          const done = { ...readStep(`${turnId}-${String(index + 1)}`, "completed", `src/part-${String(index + 1)}.mjs`) };
          items[items.indexOf(step)] = done;
          this.#frame("item/completed", { threadId, turnId, item: done, completedAtMs: Date.now() });
        });
      });
    }
  }

  /** The usage of the thread's turn after a model call, as Native sends it to a window with phases on (WIRE-USAGE-01), and what the thread came to. */
  usage(threadId: string, tokenUsage: Readonly<Record<string, unknown>>, cost?: ThreadCost): void {
    const thread = this.#threads.get(threadId);
    if (!thread) return;
    const turn = thread.live ?? thread.turns[thread.turns.length - 1];
    this.#frame("thread/tokenUsage/updated", { threadId, turnId: turn ? String(turn["id"]) : null, tokenUsage, ...(cost && { cost }) });
  }
  /** What the thread came to where that changed with no word on its tokens. */
  cost(threadId: string, cost: ThreadCost | null): void {
    this.#frame("trebell/thread/cost", { threadId, cost });
  }

  /** The server takes the Stop of the thread's running turn: the turn's stopping phase (WIRE-PHASE-02). */
  stopping(threadId: string): void {
    const live = this.#threads.get(threadId)?.live;
    if (live) this.#frame("trebell/turn/phase", { threadId, turnId: String(live["id"]), phase: { kind: "stopping", startedAtMs: Date.now() } });
  }

  /** The running turn ends, completed with the items it holds; the thread stores it. */
  finishTurn(threadId: string): void {
    const thread = this.#threads.get(threadId);
    const live = thread?.live;
    if (!thread || !live) return;
    const now = Date.now();
    const items = (live["items"] as Record<string, unknown>[]).map(item => (item["type"] === "textSegment" && item["phase"] === null ? { ...item, phase: "final" } : item));
    const ended = { ...live, status: "completed", completedAt: Math.floor(now / 1000), durationMs: now - Number(live["startedAtMs"]), items };
    thread.live = null;
    thread.turns.push(ended);
    this.#frame("turn/completed", { threadId, turn: ended });
  }

  /** A whole short turn, a message and its reply, that starts and ends at once: one another window ran. */
  runShortTurn(threadId: string, text: string, reply: string): void {
    const id = this.startTurn(threadId, text);
    const thread = this.#threads.get(threadId);
    if (!thread?.live || !id) return;
    const item = segment(`segment-${id}-1`, "final", reply, id);
    (thread.live["items"] as Record<string, unknown>[]).push(item);
    this.#frame("item/started", { threadId, turnId: id, item, startedAtMs: Date.now() });
    this.#frame("item/completed", { threadId, turnId: id, item, completedAtMs: Date.now() });
    this.finishTurn(threadId);
  }

  // The person's send (WIRE-SUBMIT-01): answered with its submission, whose turn starts with the message under the send's client id and
  // streams a reply long enough to fill the view, or which fails before its turn when a test asked for that. A follow-up to the thread's
  // running turn is queued, or steered into the turn, where its message shows (COMPOSER-FOLLOW-01).
  #submit(params: SubmitParams): unknown {
    this.#submissions += 1;
    const submissionId = `sub-${String(this.#submissions)}`;
    const threadId = "threadId" in params.target ? params.target.threadId : "";
    const live = this.#threads.get(threadId)?.live;
    if (params.followUp !== null && live) {
      this.#after(20, () => {
        if (params.followUp === "steer" && this.#threads.get(threadId)?.live === live) {
          const turnId = String(live["id"]);
          const items = live["items"] as Record<string, unknown>[];
          const steered = message(`${turnId}-${String(items.length)}`, params.draft.text, params.clientMessageId);
          items.push(steered);
          this.#frame("item/started", { threadId, turnId, item: steered, startedAtMs: Date.now() });
          this.#frame("item/completed", { threadId, turnId, item: steered, completedAtMs: Date.now() });
        }
        this.#frame("trebell/submission/phase", { submissionId, step: params.followUp ?? "queue", state: "done", atMs: Date.now(), threadId });
      });
      return { submissionId };
    }
    const failure = this.#sendFailures.get(threadId);
    if (failure !== undefined) {
      this.#sendFailures.delete(threadId);
      this.#after(failure.ms, () =>
        this.#frame("trebell/submission/failed", { submissionId, threadId, reason: "error", error: { code: "provider", message: failure.reason }, draft: params.draft }),
      );
      return { submissionId };
    }
    this.#after(20, () => {
      this.#frame("trebell/submission/phase", { submissionId, step: "turn", state: "running", atMs: Date.now(), threadId });
      const turnId = this.startTurn(threadId, params.draft.text, params.clientMessageId);
      this.#frame("trebell/submission/phase", { submissionId, step: "turn", state: "done", atMs: Date.now(), threadId, turnId });
      // The reply starts a moment after the turn, so a window that does not follow the end counts the message alone first.
      this.#after(800, () => this.streamReply(threadId, { seconds: 4, chars: 24, everyMs: 31 }));
    });
    return { submissionId };
  }
}
