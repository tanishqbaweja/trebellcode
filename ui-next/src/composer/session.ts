import { localStore, sessionStore } from "../storage/next-storage";
import { Attacher, type Uploader } from "./attach";
import { serverUploader } from "./browser-files";
import { DraftStore } from "./drafts";
import { PickStore } from "./picks";

// What a window's composers share: the drafts, the attacher that puts files on them, the person's picks of a model and an access level
// in each (COMPOSER-PICKS-01), and the Stops pressed for the turns that run. Each thread's composer is drawn afresh as its thread shows,
// and finds them here as it left them: its draft, its files on their way, its picks, and a Stop it sent that the server has not said it
// took (CONV-STOP-01).

export class ComposerSession {
  readonly drafts: DraftStore;
  readonly attacher: Attacher;
  readonly picks: PickStore;
  readonly #stops = new Set<string>();
  readonly #listeners = new Set<() => void>();

  /** picks: where the picks are kept, by default for this page alone, with no last model kept in the browser. */
  constructor(drafts: DraftStore, uploader: Uploader, picks: PickStore = new PickStore(null)) {
    this.drafts = drafts;
    this.attacher = new Attacher(drafts, uploader);
    this.picks = picks;
  }

  /**
   * The person pressed Stop for a turn or a send on its way, kept under its key (turn-state's turnStopKey or sendStopKey), which reads
   * Stopping until the turn ends.
   */
  pressStop(key: string): void {
    if (this.#stops.has(key)) return;
    this.#stops.add(key);
    for (const listener of [...this.#listeners]) listener();
  }

  /** A refused or lost request is not a server phase. The turn may still need its Stop after a reconnect. */
  releaseStop(key: string): void {
    if (this.#stops.delete(key)) for (const listener of [...this.#listeners]) listener();
  }

  stopPressed(key: string): boolean {
    return this.#stops.has(key);
  }

  subscribeStops(listener: () => void): () => void {
    this.#listeners.add(listener);
    return () => {
      this.#listeners.delete(listener);
    };
  }

  /** Writes the drafts to the browser as the page goes or is hidden, so a reload or a closed window keeps them. Returns the way to stop. */
  persist(): () => void {
    const flush = (): void => this.drafts.flush();
    const hidden = (): void => {
      if (document.visibilityState === "hidden") flush();
    };
    window.addEventListener("pagehide", flush);
    document.addEventListener("visibilitychange", hidden);
    return () => {
      window.removeEventListener("pagehide", flush);
      document.removeEventListener("visibilitychange", hidden);
      flush();
    };
  }
}

/**
 * The composers' session of a page: drafts and the last model kept in the browser's own storage, files sent to the server's attachment
 * routes.
 */
export function pageComposerSession(): ComposerSession {
  const storage = localStore();
  return new ComposerSession(new DraftStore(storage, undefined, sessionStore()), serverUploader, new PickStore(storage));
}
