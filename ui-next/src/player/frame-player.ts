import { TimelineAdapter, type ServerMessage } from "../adapter/timeline-adapter";
import type { SubmitParams } from "../protocol/wire";
import { RpcAnswerError, RpcUnansweredError, type RpcErrorBody } from "../socket/agent-socket";
import type { TrebellStore } from "../store/store";

// The frame player, a development tool: it replays a sequence of the server's frames into a store through the timeline adapter, at the
// sequence's own pace, faster, or a step at a time, with no server. It stands in for the socket: the adapter's requests (an item read,
// a resume) are answered by the answers the sequence gives, so a sequence can drop the connection, leave a gap and show the window
// reading again. The gallery's player page draws what it plays (src/gallery/player/), and the unit tests play the sequences of
// sequences.ts. Only the gallery and the tests import it, so it loads only with them, never with the app.

/** An answer the sequence gives to a request of the window's: the first request of that method whose params hold these. */
export interface ScriptedAnswer {
  readonly method: string;
  readonly params?: Readonly<Record<string, unknown>>;
  readonly result?: unknown;
  readonly error?: RpcErrorBody;
}

/** One step of a sequence, at its time in ms from the sequence's start. */
export type FrameStep =
  | { readonly at: number; readonly frame: ServerMessage }
  | { readonly at: number; readonly answer: ScriptedAnswer }
  /**
   * The socket ready with the features the hello switched on. serverNowMs: the server's clock as the hello's answer gives it, which the
   * player keeps as the socket does, as the store's clock offset, so every server time shows through it (PRIN-THIN-01).
   */
  | { readonly at: number; readonly connection: "ready"; readonly features: readonly string[]; readonly serverNowMs?: number }
  | { readonly at: number; readonly connection: "dropped" }
  | { readonly at: number; readonly show: string | null }
  /** The person's Compact of a thread (CONV-COMPACT-01), which the window asks of the server. */
  | { readonly at: number; readonly compact: string }
  /** The person's send (WIRE-SUBMIT-01), as the composer makes it, with the model's name as the window shows it. */
  | { readonly at: number; readonly send: SubmitParams; readonly modelLabel?: string };

/** A sequence: its steps in the order of their times, a JSON array. */
export type FrameSequence = readonly FrameStep[];

export interface FramePlayerOptions {
  readonly store: TrebellStore;
  readonly sequence: FrameSequence;
  /** The adapter's flush at the next animation frame; the browser's by default. */
  readonly schedule?: (run: () => void) => unknown;
  readonly cancel?: (handle: unknown) => void;
  /** The clock the sequence plays by at its pace; setTimeout by default. */
  readonly setTimer?: (run: () => void, ms: number) => unknown;
  readonly clearTimer?: (timer: unknown) => void;
  /** Told after each step, and when playing starts or stops. */
  readonly onChange?: () => void;
  /** Whether the adapter reads a thread's newest turns as it opens one it holds no turn of, as the conversation does. */
  readonly newestTurnsOnOpen?: boolean;
}

/** A request of the window's, as the player got it. */
export interface SentRequest {
  readonly method: string;
  readonly params: unknown;
}

interface Waiting extends SentRequest {
  resolve(result: unknown): void;
  reject(error: Error): void;
}

// Whether a scripted answer is for a request: the same method, and every param the answer names equal to the request's.
function answers(answer: ScriptedAnswer, method: string, params: unknown): boolean {
  if (answer.method !== method) return false;
  const given = (params ?? {}) as Record<string, unknown>;
  return Object.entries(answer.params ?? {}).every(([name, value]) => JSON.stringify(given[name]) === JSON.stringify(value));
}

export class FramePlayer {
  readonly adapter: TimelineAdapter;
  /** Every request the window sent, in order. */
  readonly sent: SentRequest[] = [];
  readonly #sequence: FrameSequence;
  readonly #options: FramePlayerOptions;
  readonly #setTimer: (run: () => void, ms: number) => unknown;
  readonly #clearTimer: (timer: unknown) => void;
  #index = 0;
  #timer: unknown = null;
  #speed = 0;
  #answers: ScriptedAnswer[] = [];
  #waiting: Waiting[] = [];

  constructor(options: FramePlayerOptions) {
    this.#options = options;
    this.#sequence = options.sequence;
    this.#setTimer = options.setTimer ?? ((run, ms) => setTimeout(run, ms));
    this.#clearTimer = options.clearTimer ?? (timer => clearTimeout(timer as ReturnType<typeof setTimeout>));
    this.adapter = new TimelineAdapter({
      store: options.store,
      transport: { request: (method, params) => this.request(method, params) },
      ...(options.schedule ? { schedule: options.schedule } : {}),
      ...(options.cancel ? { cancel: options.cancel } : {}),
      newestTurnsOnOpen: options.newestTurnsOnOpen === true,
    });
  }

  /** How many steps have played. */
  get position(): number {
    return this.#index;
  }

  get length(): number {
    return this.#sequence.length;
  }

  get done(): boolean {
    return this.#index >= this.#sequence.length;
  }

  /** How many of the window's requests wait for an answer the sequence has not given yet. */
  get unanswered(): number {
    return this.#waiting.length;
  }

  /** The speed it plays at, 1 for the sequence's own pace; 0 while it does not play. */
  get speed(): number {
    return this.#speed;
  }

  /** The step that plays next, or null at the end. */
  next(): FrameStep | null {
    return this.#sequence[this.#index] ?? null;
  }

  /** Plays the next step now. Returns false at the end. */
  step(): boolean {
    const step = this.#sequence[this.#index];
    if (!step) return false;
    this.#index += 1;
    this.#play(step);
    this.#options.onChange?.();
    return true;
  }

  /** Plays the rest of the sequence at speed times its own pace: 1 is its pace, 4 four times as fast. */
  play(speed = 1): void {
    if (!(speed > 0) || !Number.isFinite(speed)) throw new RangeError("The frame player plays at a speed above 0");
    this.#stopTimer();
    this.#speed = speed;
    this.#options.onChange?.();
    this.#next();
  }

  pause(): void {
    this.#stopTimer();
    if (this.#speed === 0) return;
    this.#speed = 0;
    this.#options.onChange?.();
  }

  /** Stops playing and lets the adapter go. */
  dispose(): void {
    this.#stopTimer();
    this.#speed = 0;
    this.adapter.dispose();
  }

  #stopTimer(): void {
    if (this.#timer !== null) this.#clearTimer(this.#timer);
    this.#timer = null;
  }

  // Each step waits for the time between it and the step before, at the speed it plays at.
  #next(): void {
    const step = this.#sequence[this.#index];
    if (!step || this.#speed === 0) {
      if (this.#speed !== 0) {
        this.#speed = 0;
        this.#options.onChange?.();
      }
      return;
    }
    const before = this.#sequence[this.#index - 1]?.at ?? 0;
    this.#timer = this.#setTimer(
      () => {
        this.#timer = null;
        this.step();
        this.#next();
      },
      Math.max(0, step.at - before) / this.#speed,
    );
  }

  #play(step: FrameStep): void {
    if ("frame" in step) {
      const { frame } = step;
      if (frame.id !== undefined) this.adapter.serverRequest({ ...frame, id: frame.id });
      else this.adapter.receive(frame);
    } else if ("answer" in step) this.#answer(step.answer);
    else if ("show" in step) this.adapter.showThread(step.show);
    else if ("compact" in step) this.adapter.compact(step.compact);
    else if ("send" in step) this.adapter.submit(step.send, step.modelLabel ?? null);
    else if (step.connection === "ready") {
      if (typeof step.serverNowMs === "number") this.#options.store.getState().patchConnection({ clockOffsetMs: step.serverNowMs - Date.now() });
      this.adapter.connected(step.features);
    } else this.#drop();
  }

  /** The socket's side of the adapter's requests: each is answered by the first answer of the sequence that is for it. */
  request(method: string, params: unknown): Promise<unknown> {
    this.sent.push({ method, params });
    return new Promise((resolve, reject) => {
      const waiting: Waiting = { method, params, resolve, reject };
      const at = this.#answers.findIndex(answer => answers(answer, method, params));
      if (at < 0) {
        this.#waiting.push(waiting);
        return;
      }
      const [answer] = this.#answers.splice(at, 1);
      if (answer) this.#settle(waiting, answer);
    });
  }

  // An answer goes to the first request waiting for it, or waits for one.
  #answer(answer: ScriptedAnswer): void {
    const at = this.#waiting.findIndex(waiting => answers(answer, waiting.method, waiting.params));
    if (at < 0) {
      this.#answers.push(answer);
      return;
    }
    const [waiting] = this.#waiting.splice(at, 1);
    if (waiting) this.#settle(waiting, answer);
  }

  #settle(waiting: Waiting, answer: ScriptedAnswer): void {
    if (answer.error) waiting.reject(new RpcAnswerError(waiting.method, answer.error));
    else waiting.resolve(answer.result ?? null);
  }

  // A dropped socket takes its requests with it, unanswered.
  #drop(): void {
    const waiting = this.#waiting;
    this.#waiting = [];
    this.adapter.dropped();
    for (const request of waiting) request.reject(new RpcUnansweredError(request.method, "closed"));
  }
}
