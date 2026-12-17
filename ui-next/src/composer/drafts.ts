import { nextKey, readJson, writeNextJson, type StorageLike } from "../storage/next-storage";
import type { StringId, StringValues } from "../strings/strings";
import { FILE_KINDS, type FileKind } from "./files";

// The drafts (COMPOSER-DRAFT-01): each thread keeps its own draft, with its files and chips, and so does the start screen's new draft.
// A draft is the window's own until it is sent (PRIN-THIN-01): it is kept in the browser under the new UI's own key, trebell-next:drafts,
// never sent to the server to be kept, so a reload or a restart of the app shows each thread's draft as it was left. The key holds each
// attached file's path on the server, never its contents, and no file still uploading. A draft is gone once it is sent or emptied.
//
// Each composer reads its own draft through subscribe and get, so typing in one thread's composer wakes that composer alone (PERF-P3). A
// draft that does not change keeps its object. The browser's copy is written once the person stops typing for a moment (and at once by
// flush, which the page calls as it goes), from the drafts this window changed only: the drafts another window of the new UI stored
// meanwhile are read back first and kept.

/** A file on a draft: uploading until the server has it, then attached, with its path on the server. */
export interface DraftFile {
  readonly id: string;
  readonly state: "uploading" | "attached";
  /** The file's name as the person knows it, which its chip shows. */
  readonly name: string;
  readonly kind: FileKind;
  /** Where the server keeps it, once it is attached. */
  readonly path: string | null;
  readonly mime: string;
  readonly size: number;
}

/** A file picked from the @ menu, which goes with the message as a chip (COMPOSER-MENTION-01). */
export interface DraftChip {
  readonly type: "mention";
  readonly path: string;
}

/** One sentence of a note: a string of the UI with its values, followed by the reason in the words of whoever gave it. */
export interface NoteLine {
  readonly id: StringId;
  readonly values?: StringValues;
  readonly reason?: string;
}

/**
 * What the last attach or paste of a draft has to say, in its note line (COMPOSER-ATTACH-01, COMPOSER-PASTE-01): the files it could
 * not take and why; or what became of a send whose draft came back before its turn started (COMPOSER-SENT-01): not sent, with the
 * server's reason, or unanswered, its turn perhaps still to start. It is the page's alone: the browser's copy of the draft never keeps it.
 */
export interface DraftNote {
  readonly kind: "attach" | "paste" | "not-sent" | "unanswered";
  readonly lines: readonly NoteLine[];
}

export interface Draft {
  readonly text: string;
  readonly files: readonly DraftFile[];
  readonly chips: readonly DraftChip[];
  readonly note: DraftNote | null;
}

/** The draft of a thread or of the new draft that holds nothing: one object, so a composer with no draft draws from the same one. */
export const EMPTY_DRAFT: Draft = Object.freeze({ text: "", files: Object.freeze([]), chips: Object.freeze([]), note: null });

/** The key of the start screen's new draft. */
export const NEW_DRAFT_KEY = "new";
/** The key of a thread's draft. */
export const threadDraftKey = (threadId: string): string => `thread:${threadId}`;

/** When the browser's copy is written: run is called once, a moment after the last change, unless cancel(handle) comes first. */
export interface WriteScheduler {
  schedule(run: () => void): unknown;
  cancel(handle: unknown): void;
}

// The browser's copy is written this long after the last change, so typing writes it once a pause, not once a key.
const WRITE_DELAY_MS = 400;
const TIMER: WriteScheduler = {
  schedule: run => setTimeout(run, WRITE_DELAY_MS),
  cancel: handle => clearTimeout(handle as ReturnType<typeof setTimeout>),
};
const KEY = nextKey("drafts");

let files = 0;
/** A new id for a file on a draft, unique in the page. */
export function newFileId(): string {
  files += 1;
  return `file-${String(files)}`;
}

/** A draft as the browser keeps it: its text, its attached files without their ids and states, and its chips. */
interface StoredDraft {
  readonly text: string;
  readonly files: readonly { readonly name: string; readonly kind: FileKind; readonly path: string; readonly mime: string; readonly size: number }[];
  readonly chips: readonly DraftChip[];
}

const isRecord = (value: unknown): value is Readonly<Record<string, unknown>> => value !== null && typeof value === "object" && !Array.isArray(value);
const isKind = (value: unknown): value is FileKind => typeof value === "string" && (FILE_KINDS as readonly string[]).includes(value);

// A stored file the draft can name: one with a path on the server, a name and a kind the window knows. Any other is left out.
function storedFile(value: unknown): DraftFile | null {
  if (!isRecord(value) || typeof value["path"] !== "string" || !value["path"] || typeof value["name"] !== "string" || !isKind(value["kind"])) return null;
  const size = value["size"];
  return {
    id: newFileId(),
    state: "attached",
    name: value["name"],
    kind: value["kind"],
    path: value["path"],
    mime: typeof value["mime"] === "string" ? value["mime"] : "",
    size: typeof size === "number" && Number.isFinite(size) && size >= 0 ? size : 0,
  };
}

// A stored draft the window can read: one with its text. Its files and chips that cannot be read are left out, and the rest kept.
function storedDraft(value: unknown): Draft | null {
  if (!isRecord(value) || typeof value["text"] !== "string") return null;
  const files = Array.isArray(value["files"]) ? value["files"].map(storedFile).filter((file): file is DraftFile => file !== null) : [];
  const chips = Array.isArray(value["chips"])
    ? value["chips"].filter((chip): chip is DraftChip => isRecord(chip) && chip["type"] === "mention" && typeof chip["path"] === "string" && chip["path"] !== "").map(chip => ({ type: "mention" as const, path: chip.path }))
    : [];
  const draft: Draft = { text: value["text"], files, chips, note: null };
  return holdsNothing(draft) ? null : draft;
}

/** The drafts the browser keeps, by their keys, as stored; nothing when there are none or they cannot be read. */
function storedDrafts(storage: StorageLike | null): Readonly<Record<string, unknown>> {
  const stored = readJson(storage, KEY);
  return isRecord(stored) && isRecord(stored["drafts"]) ? stored["drafts"] : {};
}

/** What the browser keeps of a draft: null for a draft that keeps nothing there (no text, no attached file and no chip). */
function toStored(draft: Draft): StoredDraft | null {
  const files = draft.files.flatMap(file => (file.state === "attached" && file.path !== null ? [{ name: file.name, kind: file.kind, path: file.path, mime: file.mime, size: file.size }] : []));
  if (draft.text === "" && files.length === 0 && draft.chips.length === 0) return null;
  return { text: draft.text, files, chips: draft.chips.map(chip => ({ type: chip.type, path: chip.path })) };
}

const holdsNothing = (draft: Draft): boolean => draft.text === "" && draft.files.length === 0 && draft.chips.length === 0 && draft.note === null;
const sameDraft = (a: Draft, b: Draft): boolean => a.text === b.text && a.files === b.files && a.chips === b.chips && a.note === b.note;

export class DraftStore {
  readonly #storage: StorageLike | null;
  readonly #scheduler: WriteScheduler;
  readonly #drafts = new Map<string, Draft>();
  readonly #listeners = new Map<string, Set<() => void>>();
  // The drafts changed since the browser's copy was last written, and the write that waits for a pause.
  readonly #changed = new Set<string>();
  #waiting = false;
  #handle: unknown = null;

  /** storage: the browser's local storage, or null where there is none; scheduler: when a change is written (a moment later, by default). */
  constructor(storage: StorageLike | null, scheduler: WriteScheduler = TIMER) {
    this.#storage = storage;
    this.#scheduler = scheduler;
    for (const [key, value] of Object.entries(storedDrafts(storage))) {
      const draft = storedDraft(value);
      if (draft) this.#drafts.set(key, draft);
    }
  }

  /** The draft under key, or EMPTY_DRAFT for one that holds nothing. */
  get(key: string): Draft {
    return this.#drafts.get(key) ?? EMPTY_DRAFT;
  }

  /** Wakes listener whenever the draft under key changes, and no other draft; returns the way to stop. */
  subscribe(key: string, listener: () => void): () => void {
    let listeners = this.#listeners.get(key);
    if (!listeners) {
      listeners = new Set();
      this.#listeners.set(key, listeners);
    }
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
      if (listeners.size === 0 && this.#listeners.get(key) === listeners) this.#listeners.delete(key);
    };
  }

  /** The person's text for the draft under key. */
  setText(key: string, text: string): void {
    if (this.get(key).text === text) return;
    this.update(key, draft => ({ ...draft, text }));
  }

  /** Changes the draft under key; a change that leaves it as it was changes nothing and wakes nobody. */
  update(key: string, change: (draft: Draft) => Draft): void {
    const held = this.get(key);
    const next = change(held);
    if (next === held || sameDraft(next, held)) return;
    if (holdsNothing(next)) this.#drafts.delete(key);
    else this.#drafts.set(key, next);
    if (toStoredChanged(held, next)) {
      this.#changed.add(key);
      this.#schedule();
    }
    for (const listener of [...(this.#listeners.get(key) ?? [])]) listener();
  }

  /** The draft under key is gone: it was sent. */
  clear(key: string): void {
    this.update(key, () => EMPTY_DRAFT);
  }

  /** Writes the browser's copy now, if a change waits for it. */
  flush(): void {
    if (this.#waiting) {
      this.#scheduler.cancel(this.#handle);
      this.#waiting = false;
      this.#handle = null;
    }
    this.#write();
  }

  #schedule(): void {
    if (this.#waiting) this.#scheduler.cancel(this.#handle);
    this.#waiting = true;
    this.#handle = this.#scheduler.schedule(() => {
      this.#waiting = false;
      this.#handle = null;
      this.#write();
    });
  }

  // The browser's copy as another window may have left it, with the drafts this window changed written over it, each gone once it
  // keeps nothing.
  #write(): void {
    if (this.#changed.size === 0 || this.#storage === null) {
      this.#changed.clear();
      return;
    }
    const drafts: Record<string, unknown> = { ...storedDrafts(this.#storage) };
    for (const key of this.#changed) {
      const stored = toStored(this.get(key));
      if (stored === null) delete drafts[key];
      else drafts[key] = stored;
    }
    this.#changed.clear();
    writeNextJson(this.#storage, "drafts", { drafts });
  }
}

// Whether a change touches what the browser keeps: a note, or a file that only goes on uploading, leaves the copy as it was.
function toStoredChanged(held: Draft, next: Draft): boolean {
  if (held.text !== next.text || held.chips !== next.chips) return true;
  if (held.files === next.files) return false;
  return JSON.stringify(toStored(held)?.files ?? []) !== JSON.stringify(toStored(next)?.files ?? []);
}
