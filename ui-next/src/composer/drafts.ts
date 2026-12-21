import { storedTarget } from "../app/draft-project";
import type { DraftTarget } from "../app/new-draft";
import { nextKey, readJson, writeNextJson, type StorageLike } from "../storage/next-storage";
import type { StringId, StringValues } from "../strings/strings";
import { newClientMessageId } from "./client-ids";
import { FILE_KINDS, type FileKind } from "./files";
import { movePicks, type ComposerProject, type MentionPick } from "./mentions";

// The drafts (COMPOSER-DRAFT-01): each thread keeps its own draft, with its files and chips, and so does the start screen's new draft.
// A draft is the window's own until it is sent (PRIN-THIN-01): it is kept in the browser under the new UI's own key, trebell-next:drafts,
// never sent to the server to be kept, so a reload or a restart of the app shows each thread's draft as it was left. The key holds each
// attached file's path on the server, never its contents, and no file still uploading. A draft is gone once it is sent or emptied.
//
// Each composer reads its own draft through subscribe and get, so typing in one thread's composer wakes that composer alone (PERF-P3). A
// draft that does not change keeps its object. The browser's copy is written once the person stops typing for a moment (and at once by
// flush, which the page calls as it goes), from the drafts this window changed only: the drafts another window of the new UI stored
// meanwhile are read back first and kept.

/** The search result can have a different path from the stored attachment. A file the person attached separately survives a project change. */
export type MentionOrigin = ComposerProject & { readonly filePath: string; readonly desktop?: boolean };

/** A file on a draft: uploading until the server has it, then attached, with its path on the server. */
export interface DraftFile {
  readonly id: string;
  readonly state: "uploading" | "attaching" | "attached";
  /** A picked file's relative path for context, beside its imported path for the attachment. */
  readonly mention?: string;
  readonly origin?: MentionOrigin;
  /** Each explicit pick keeps the shared import alive until its own word is edited away. */
  readonly pending?: readonly MentionPick[];
  /** A waiting press can follow this import into a desktop file only after a successful merge. */
  readonly mergedFrom?: string;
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
  readonly kind: "attach" | "paste" | "not-sent" | "unanswered" | "command";
  readonly lines: readonly NoteLine[];
}

interface FailedPick {
  readonly pick: MentionPick;
  readonly reason: string | null;
}

/** The menu offers Retry for the oldest failure first, even if other imports finished while it was hidden. */
export function mentionFailure(all: readonly FailedPick[]) {
  return all[0] ? { ...all[0], all } : null;
}

export interface Draft {
  readonly text: string;
  readonly files: readonly DraftFile[];
  readonly chips: readonly DraftChip[];
  readonly note: DraftNote | null;
  readonly mentionFailure?: ReturnType<typeof mentionFailure>;
  readonly menuDismissed?: boolean;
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
  readonly target?: DraftTarget;
  readonly writer?: string;
  readonly text: string;
  readonly files: readonly (Pick<DraftFile, "name" | "kind" | "mime" | "size" | "mention" | "origin"> & { readonly path: string })[];
  readonly chips: readonly DraftChip[];
}

const isRecord = (value: unknown): value is Readonly<Record<string, unknown>> => value !== null && typeof value === "object" && !Array.isArray(value);
const isKind = (value: unknown): value is FileKind => typeof value === "string" && (FILE_KINDS as readonly string[]).includes(value);

type StoredFile = StoredDraft["files"][number];

// A stored file the draft can name: one with a path on the server, a name and a kind the window knows. Any other is left out.
function storedFile(value: unknown): StoredFile | null {
  if (!isRecord(value) || typeof value["path"] !== "string" || !value["path"] || typeof value["name"] !== "string" || !isKind(value["kind"])) return null;
  const size = value["size"];
  const origin = value["origin"];
  const source = isRecord(origin) && typeof origin["path"] === "string" && typeof origin["filePath"] === "string" &&
    (origin["environmentId"] === null || typeof origin["environmentId"] === "string")
    ? { path: origin["path"], filePath: origin["filePath"], environmentId: origin["environmentId"], ...(origin["desktop"] === true ? { desktop: true } : {}) }
    : null;
  return {
    name: value["name"],
    kind: value["kind"],
    path: value["path"],
    ...(typeof value["mention"] === "string" && value["mention"] ? { mention: value["mention"], ...(source ? { origin: source } : {}) } : {}),
    mime: typeof value["mime"] === "string" ? value["mime"] : "",
    size: typeof size === "number" && Number.isFinite(size) && size >= 0 ? size : 0,
  };
}

// A stored draft the window can read: one with its text. Its files and chips that cannot be read are left out, and the rest kept.
function storedDraft(value: unknown): StoredDraft | null {
  if (!isRecord(value) || typeof value["text"] !== "string") return null;
  const files = Array.isArray(value["files"]) ? value["files"].map(storedFile).filter((file): file is StoredFile => file !== null) : [];
  const chips = Array.isArray(value["chips"])
    ? value["chips"].filter((chip): chip is DraftChip => isRecord(chip) && chip["type"] === "mention" && typeof chip["path"] === "string" && chip["path"] !== "").map(chip => ({ type: "mention" as const, path: chip.path }))
    : [];
  if (value["text"] === "" && files.length === 0 && chips.length === 0) return null;
  return { text: value["text"], files, chips };
}

/** The drafts the browser keeps, by their keys, as stored; nothing when there are none or they cannot be read. */
function storedDrafts(storage: StorageLike | null): Readonly<Record<string, unknown>> {
  const stored = readJson(storage, KEY);
  return isRecord(stored) && isRecord(stored["drafts"]) ? stored["drafts"] : {};
}

// Only an older draft without a target can use the separate folder key. Null is General, and malformed data needs a choice.
function homeTargetOf(value: Readonly<Record<string, unknown>>, storage: StorageLike | null): DraftTarget {
  if ("target" in value) return storedTarget(value["target"]);
  const legacy = readJson(storage, nextKey("composer"));
  return storedTarget(isRecord(legacy) ? legacy["draftFolder"] : undefined);
}

// Normalize both copies as on load. An older file or chip can have the same fields in a different order.
function homeVersion(value: unknown, storage: StorageLike | null): string {
  return isRecord(value) ? JSON.stringify([storedDraft(value), homeTargetOf(value, storage)]) : "";
}

function homeWriter(value: unknown): string | undefined {
  return isRecord(value) && typeof value["writer"] === "string" ? value["writer"] : undefined;
}

/** What the browser keeps of a draft: null for a draft that keeps nothing there (no text, no attached file and no chip). */
function toStored(draft: Draft): StoredDraft | null {
  const files = draft.files.flatMap(({ state, path, name, kind, mime, size, mention, origin }) =>
    state === "attached" && path !== null ? [{ name, kind, path, mime, size, ...(mention ? { mention, origin } : {}) }] : [],
  );
  if (draft.text === "" && files.length === 0 && draft.chips.length === 0) return null;
  return { text: draft.text, files, chips: draft.chips.map(chip => ({ type: chip.type, path: chip.path })) };
}

const holdsNothing = (draft: Draft): boolean => draft.text === "" && draft.files.length === 0 && draft.chips.length === 0 && draft.note === null;
const sameDraft = (a: Draft, b: Draft): boolean => a.text === b.text && a.files === b.files && a.chips === b.chips && a.note === b.note &&
  a.mentionFailure === b.mentionFailure && a.menuDismissed === b.menuDismissed;

// Every text change, including a returned draft or a failed paste, moves or cancels outstanding imports and their retries.
function afterEdit(before: string, draft: Draft, caret?: number): Draft {
  const note = draft.note?.kind === "command" ? null : draft.note;
  const edited = draft.menuDismissed || note !== draft.note ? { ...draft, note, menuDismissed: false } : draft;
  if (!draft.mentionFailure && !draft.files.some(file => file.pending)) return edited;
  const move = movePicks(before, draft.text, caret);
  const files = draft.files.flatMap(file => {
    if (!file.pending) return [file];
    const pending = file.pending.flatMap(move);
    return pending.length ? [{ ...file, pending }] : [];
  });
  const failures = draft.mentionFailure?.all.flatMap(issue => move(issue.pick).map(pick => ({ pick, reason: issue.reason })));
  return { ...edited, files, mentionFailure: mentionFailure(failures ?? []) };
}

export class DraftStore {
  readonly #storage: StorageLike | null;
  readonly #scheduler: WriteScheduler;
  readonly #drafts = new Map<string, Draft>();
  readonly #listeners = new Map<string, Set<() => void>>();
  readonly #pickers = new Set<{ key: string }>();
  readonly #sending = new Set<string>();
  readonly #previousListeners = new Set<() => void>();
  // The drafts changed since the browser's copy was last written, and the write that waits for a pause.
  readonly #changed = new Set<string>();
  #waiting = false;
  #handle: unknown = null;

  readonly #windowStorage: StorageLike | null;
  readonly #writer: string | undefined;
  #homeTarget: DraftTarget | undefined;
  #lastHome: string;
  #homeEdited = false;

  /** A window reload uses its own Home. A restart without that window's storage starts with the browser's most recent Home. */
  constructor(storage: StorageLike | null, scheduler: WriteScheduler = TIMER, windowStorage: StorageLike | null = null) {
    this.#storage = storage;
    this.#scheduler = scheduler;
    this.#windowStorage = windowStorage;
    const shared = storedDrafts(storage);
    const windowCopy = readJson(windowStorage, KEY);
    const hasCopy = isRecord(windowCopy) && "home" in windowCopy;
    const home = hasCopy ? windowCopy["home"] : shared[NEW_DRAFT_KEY];
    // Only a reload inherits the writer's id. Opening the shared draft in a second window does not make it the writer.
    this.#writer = windowStorage ? (hasCopy ? homeWriter(home) : undefined) ?? newClientMessageId() : undefined;
    for (const [key, value] of Object.entries({ ...shared, [NEW_DRAFT_KEY]: home })) {
      const draft = storedDraft(value);
      if (draft) this.#drafts.set(key, { ...draft, files: draft.files.map(file => ({ ...file, id: newFileId(), state: "attached" })), note: null });
    }
    if (this.#drafts.has(NEW_DRAFT_KEY) && isRecord(home)) this.#homeTarget = homeTargetOf(home, storage);
    this.#lastHome = homeVersion(home, storage);
    if (windowStorage && !hasCopy) writeNextJson(windowStorage, "drafts", { home: this.#storedHome() });
  }

  get homeTarget(): DraftTarget {
    return this.#homeTarget === undefined ? "choose" : this.#homeTarget;
  }

  /** Choosing a destination in an empty composer is not a write to another window's draft. */
  setHomeTarget(target: DraftTarget): void {
    const next = storedTarget(target);
    if (JSON.stringify(this.#homeTarget) === JSON.stringify(next)) return;
    this.#homeTarget = next;
    if (toStored(this.get(NEW_DRAFT_KEY))) {
      this.#changed.add(NEW_DRAFT_KEY);
      this.#schedule();
    }
  }

  #storedHome(): StoredDraft | null {
    const stored = toStored(this.get(NEW_DRAFT_KEY));
    return stored && { ...stored, target: this.#homeTarget, writer: this.#writer };
  }

  /** A desktop dialog owns a draft before there is a file id. Closing it returns the draft's key at that moment. */
  openPicker(key: string): () => string {
    const owner = { key };
    this.#pickers.add(owner);
    return () => {
      this.#pickers.delete(owner);
      return owner.key;
    };
  }

  hasPicker(key: string): boolean {
    for (const owner of this.#pickers) if (owner.key === key) return true;
    return false;
  }

  movePickers(from: string, to: string): void {
    for (const owner of this.#pickers) if (owner.key === from) owner.key = to;
  }

  /** A send can take a draft to its new thread while a later attachment uploads. The chip's id follows that move. */
  fileOwner(key: string, id: string): string {
    if (!this.get(key).files.some(file => file.id === id)) {
      for (const [owner, draft] of this.#drafts) if (draft.files.some(file => file.id === id)) return owner;
    }
    return key;
  }

  /** A parked draft is not available to restore until its send finishes or names the thread it made. */
  holdPrevious(key: string): () => void {
    this.#sending.add(key);
    return () => {
      this.#sending.delete(key);
      for (const listener of this.#previousListeners) listener();
    };
  }

  /** The keys of other unsent drafts, including any kept over a reload. */
  previousKeys(): readonly string[] {
    return [...this.#drafts.keys()].filter(key => key.startsWith(`${NEW_DRAFT_KEY}:`) && !this.#sending.has(key));
  }

  subscribePrevious = (listener: () => void): (() => void) => {
    this.#previousListeners.add(listener);
    return () => this.#previousListeners.delete(listener);
  };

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

  /** Escape belongs to this draft, even after a visit to another thread. A caret move is not an edit. */
  dismissMenu(key: string): void {
    this.update(key, draft => ({ ...draft, menuDismissed: true }));
  }

  /** Replacing a selection with the same text is an edit too, even when the only change is reopening a dismissed menu. */
  setText(key: string, text: string, caret?: number): void {
    const held = this.get(key);
    if (held.text === text && !held.menuDismissed) return;
    this.update(key, draft => ({ ...draft, text, ...(draft.menuDismissed ? { menuDismissed: false } : {}) }), caret);
  }

  /** Changes the draft under key; a change that leaves it as it was changes nothing and wakes nobody. */
  update(key: string, change: (draft: Draft) => Draft, caret?: number): void {
    const held = this.get(key);
    const changed = change(held);
    const next = held.text !== changed.text ? afterEdit(held.text, changed, caret) : changed;
    if (next === held || sameDraft(next, held)) return;
    if (holdsNothing(next)) this.#drafts.delete(key);
    else this.#drafts.set(key, next);
    if (toStoredChanged(held, next)) {
      if (key === NEW_DRAFT_KEY) this.#homeEdited = true;
      this.#changed.add(key);
      this.#schedule();
    }
    for (const listener of [...(this.#listeners.get(key) ?? [])]) listener();
    // A file dialog can give a parked draft its first file long after the person left it.
    if (key.startsWith(`${NEW_DRAFT_KEY}:`) && (held === EMPTY_DRAFT || !this.#drafts.has(key))) {
      for (const listener of this.#previousListeners) listener();
    }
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
    if (this.#changed.size === 0 || (this.#storage === null && this.#windowStorage === null)) {
      this.#changed.clear();
      return;
    }
    const drafts: Record<string, unknown> = { ...storedDrafts(this.#storage) };
    let changed = false;
    for (const key of this.#changed) {
      const stored = key === NEW_DRAFT_KEY ? this.#storedHome() : toStored(this.get(key));
      if (key === NEW_DRAFT_KEY) {
        writeNextJson(this.#windowStorage, "drafts", { home: stored });
        // Any window may send or empty the draft it restored. Only the writer may redirect it without editing the content.
        const edited = this.#homeEdited && stored !== null;
        const canReplace = stored === null || homeWriter(drafts[key]) === this.#writer;
        const current = edited || (canReplace && this.#lastHome === homeVersion(drafts[key], this.#storage));
        this.#homeEdited = false;
        this.#lastHome = homeVersion(stored, this.#storage);
        if (!current) continue;
      }
      if (stored === null) delete drafts[key];
      else drafts[key] = stored;
      changed = true;
    }
    this.#changed.clear();
    if (changed) writeNextJson(this.#storage, "drafts", { drafts });
  }
}

// Whether a change touches what the browser keeps: a note, or a file that only goes on uploading, leaves the copy as it was.
function toStoredChanged(held: Draft, next: Draft): boolean {
  if (held.text !== next.text || held.chips !== next.chips) return true;
  if (held.files === next.files) return false;
  return JSON.stringify(toStored(held)?.files ?? []) !== JSON.stringify(toStored(next)?.files ?? []);
}
