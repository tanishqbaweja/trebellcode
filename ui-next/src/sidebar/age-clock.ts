// The clock the rows' ages read (SIDEBAR-ROW-01). It moves on once a minute while the window is visible, and the rows whose age text
// changed draw again, together, in one drawing; a row whose text stays draws nothing. While a turn runs in the shown thread it waits for
// that turn's end, so a streaming turn draws nothing in the sidebar (PERF-P1), and it moves on at once when the turn ends or the window
// shows again. Its time is the server's, through the clock's offset the hello gave (PRIN-THIN-01).

export const AGE_TICK_MS = 60_000;

export interface AgeClockOptions {
  /** The server's time now, in ms. */
  readonly now: () => number;
  /** Whether the clock waits now: a turn runs in the shown thread, or the window is hidden. */
  readonly waiting: () => boolean;
  /** Tells the clock when what waiting reads may have changed; returns the way to stop telling. */
  readonly watchWaiting: (changed: () => void) => () => void;
  readonly setTimer?: (run: () => void, ms: number) => unknown;
  readonly clearTimer?: (timer: unknown) => void;
}

export class AgeClock {
  readonly #options: AgeClockOptions;
  readonly #listeners = new Set<() => void>();
  readonly #setTimer: (run: () => void, ms: number) => unknown;
  readonly #clearTimer: (timer: unknown) => void;
  #now: number;
  #timer: unknown = null;
  #owed = false;
  #unwatch: (() => void) | null = null;

  constructor(options: AgeClockOptions) {
    this.#options = options;
    this.#setTimer = options.setTimer ?? ((run, ms) => setInterval(run, ms));
    this.#clearTimer = options.clearTimer ?? (timer => clearInterval(timer as ReturnType<typeof setInterval>));
    this.#now = options.now();
  }

  /** The time the rows read their ages against. */
  now(): number {
    return this.#now;
  }

  /** A row's subscription: it reads now() again each time the clock moves on. The clock runs while anything subscribes. */
  subscribe = (listener: () => void): (() => void) => {
    this.#listeners.add(listener);
    if (this.#listeners.size === 1) this.#start();
    return () => {
      this.#listeners.delete(listener);
      if (this.#listeners.size === 0) this.#stop();
    };
  };

  /** Moves the clock on now, unless it waits, when it moves on once it stops waiting. */
  tick(): void {
    if (this.#options.waiting()) {
      this.#owed = true;
      return;
    }
    this.#owed = false;
    this.#now = this.#options.now();
    for (const listener of [...this.#listeners]) listener();
  }

  #start(): void {
    this.#now = this.#options.now();
    this.#timer = this.#setTimer(() => this.tick(), AGE_TICK_MS);
    this.#unwatch = this.#options.watchWaiting(() => {
      if (this.#owed && !this.#options.waiting()) this.tick();
    });
  }

  #stop(): void {
    if (this.#timer !== null) this.#clearTimer(this.#timer);
    this.#timer = null;
    this.#unwatch?.();
    this.#unwatch = null;
  }
}
