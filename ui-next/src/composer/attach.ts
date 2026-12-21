import { mentionFailure, newFileId, type Draft, type DraftFile, type DraftNote, type DraftStore, type NoteLine } from "./drafts";
import { fileKind, limitOver } from "./files";
import { MAX_FILES } from "./limits";
import { displayPath, sameProject, type ComposerProject, type MentionPick } from "./mentions";

// Attaching files to a draft (COMPOSER-ATTACH-01) and the long paste (COMPOSER-PASTE-01). Each file is checked at once, before anything
// is read: a folder, and a file over its limit (10 MB for an image, 50 MB for any other), is refused by its name and leaves no chip; a
// draft holds up to 100 files, and the note line says how many past that were left out. The files taken show as uploading at once, and
// as attached once the server keeps them. They upload one at a time, in the order given, and each is read only as its upload starts:
// a file goes to the server as its whole contents in base64, so the page holds one file's at once, never a whole drop's (100 files of up
// to 50 MB), as the classic uploads a drop's files one after another. A file the browser cannot read, or the server cannot keep, is
// named with why and leaves no chip; the files taken with it stay. A chip removed while its file uploads stops the upload, and one
// removed while its file waits its turn goes without its file being read. A paste too long for the draft attaches as a text file of its
// own, and when that file cannot be made, its text goes into the draft after all: a paste never loses text.

/** The name a long paste's text file is kept under on the server, as the classic keeps it (ui/src/App.jsx onPaste). */
export const PASTE_NAME = "pasted-context.txt";

/** A file the person gave, as the browser gives it: a folder is named as one, and read gives its contents as base64. */
export interface FileSource {
  readonly name: string;
  readonly size: number;
  /** The type the browser names, or "" for none. */
  readonly type: string;
  readonly folder: boolean;
  read(): Promise<string>;
}

/** A file the server keeps, as its attachment routes answer: where it keeps it, its stored name, its size and type. */
export interface StoredFile {
  readonly path: string;
  readonly name: string;
  readonly size: number;
  readonly mime: string;
}

export type BlobUpload = { readonly name: string; readonly mime: string; readonly dataBase64: string };
export type TextUpload = { readonly name: string; readonly text: string };

/**
 * The server's attachment routes: a file's contents (POST /api/attachments/blob), a text (POST /api/attachments/text), and, where the
 * desktop's picker gives paths, a file of this computer taken in by its path (POST /api/attachments/import). Each fails with the
 * server's reason, and stops when its signal aborts.
 */
export interface Uploader {
  blob(file: BlobUpload, signal: AbortSignal): Promise<StoredFile>;
  text(file: TextUpload, signal: AbortSignal): Promise<StoredFile>;
  importPath?(path: string, signal: AbortSignal, environmentId?: string | null): Promise<StoredFile>;
}

/** Where a paste went in: the selection it replaces, and the draft as it was when the person pasted. */
export interface PasteAt {
  readonly start: number;
  readonly end: number;
  readonly draft: string;
}

/** The reason an error gives, in its own words, or null when it gives none. */
function reasonOf(error: unknown): string | null {
  const message = error !== null && typeof error === "object" && "message" in error ? (error as { message: unknown }).message : error;
  const reason = typeof message === "string" ? message.trim() : "";
  return reason === "" ? null : reason;
}

const line = (id: NoteLine["id"], name: string | null, reason: string | null): NoteLine => ({
  id,
  ...(name === null ? {} : { values: { name } }),
  ...(reason === null ? {} : { reason }),
});

/** A file's name from its path on this computer, for a file the desktop's picker gave. */
const baseName = (path: string): string => path.split(/[\\/]/).filter(Boolean).pop() ?? path;

// The images the server keeps by their type (src/gui-server.mjs), named by their extension for a file the desktop's picker gave by path.
const IMAGE_TYPES: Readonly<Record<string, string>> = { png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", gif: "image/gif", webp: "image/webp", bmp: "image/bmp", svg: "image/svg+xml" };
const typeOfPath = (name: string): string => IMAGE_TYPES[name.slice(name.lastIndexOf(".") + 1).toLowerCase()] ?? "";

// A desktop attachment is local. The same spelling in another environment is not the same file.
function desktopFile(draft: Draft, project: ComposerProject, path: string): DraftFile | undefined {
  if (project.environmentId) return undefined;
  const local = path.replace(/\\/g, "/");
  return draft.files.find(item => !item.mention && item.path?.replace(/\\/g, "/") === local);
}

function withContext(draft: Draft, path: string) {
  return draft.chips.some(chip => chip.path === path) ? draft.chips : [...draft.chips, { type: "mention" as const, path }];
}

export class Attacher {
  readonly #drafts: DraftStore;
  readonly #upload: Uploader;
  // Each upload on its way or waiting its turn, by its file's id, so removing the chip stops it.
  readonly #uploads = new Map<string, AbortController>();
  // The end of the last upload given, which the next one waits for: the uploads go one at a time.
  #line: Promise<void> = Promise.resolve();

  constructor(drafts: DraftStore, upload: Uploader) {
    this.#drafts = drafts;
    this.#upload = upload;
  }

  /**
   * Attaches the files given to the draft under key: picked, dropped or pasted. The checks are made and the chips shown before this
   * returns; the promise settles once every upload has.
   */
  attach(key: string, sources: readonly FileSource[]): Promise<void> {
    const lines: NoteLine[] = [];
    const taken: { readonly source: FileSource; readonly file: DraftFile }[] = [];
    let room = MAX_FILES - this.#drafts.get(key).files.length;
    let leftOut = 0;
    for (const source of sources) {
      if (source.folder) {
        lines.push(line("composer.attach.folder", source.name, null));
        continue;
      }
      const over = limitOver(source.size, source.type);
      if (over !== null) {
        lines.push(line(over === "image" ? "composer.attach.imageTooLarge" : "composer.attach.fileTooLarge", source.name, null));
        continue;
      }
      if (room <= 0) {
        leftOut += 1;
        continue;
      }
      room -= 1;
      taken.push({ source, file: { id: newFileId(), state: "uploading", name: source.name, kind: fileKind(source.name, source.type), path: null, mime: source.type, size: source.size } });
    }
    if (leftOut > 0) lines.push({ id: "composer.attach.leftOut", values: { count: leftOut } });
    this.#begin(key, taken.map(item => item.file), lines.length > 0 ? { kind: "attach", lines } : null);
    return this.#all(taken.map(({ source, file }) => this.#send(key, file, async signal => this.#upload.blob({ name: source.name, mime: source.type, dataBase64: await this.#read(source, signal) }, signal))));
  }

  /**
   * Attaches files of this computer by their paths, as the desktop's picker gives them: the server takes each in and checks its limit,
   * and a file it refuses is named with its reason.
   */
  attachPaths(key: string, paths: readonly string[]): Promise<void> {
    const importPath = this.#upload.importPath?.bind(this.#upload);
    if (!importPath) return Promise.resolve();
    const room = Math.max(0, MAX_FILES - this.#drafts.get(key).files.length);
    const taken = paths.slice(0, room).map(path => ({ path, file: this.#pathFile(path) }));
    const leftOut = paths.length - taken.length;
    this.#begin(key, taken.map(item => item.file), leftOut > 0 ? { kind: "attach", lines: [{ id: "composer.attach.leftOut", values: { count: leftOut } }] } : null);
    return this.#all(taken.map(({ path, file }) => this.#send(key, file, signal => importPath(path, signal))));
  }

  /** Import a picked path once. The chip reserves its place and file limit immediately, and losing it cancels this request alone. */
  async mention(key: string, pick: MentionPick): Promise<void> {
    const { file, project } = pick;
    const held = this.#drafts.get(key);
    if (!held.text.startsWith(`@${displayPath(file.relativePath)}`, pick.start)) return;
    const known = held.files.find(item => item.origin?.filePath === file.path && sameProject(project, item.origin));
    if (known) {
      const pending = known.pending;
      if (pending && !pending.some(other => other.start === pick.start)) {
        this.#drafts.update(key, draft => ({ ...draft, files: draft.files.map(item => item === known ? { ...item, pending: [...pending, pick] } : item) }));
      }
      return;
    }
    const origin = { ...project, filePath: file.path };
    const mention = file.relativePath;
    const failures = held.mentionFailure?.all ?? [];
    const retrying = (other: MentionPick) => sameProject(project, other.project) && file.path === other.file.path;
    const remaining = mentionFailure(failures.filter(issue => !retrying(issue.pick)));
    const desktop = desktopFile(held, project, file.path);
    if (desktop) {
      this.#drafts.update(key, draft => ({
        ...draft, mentionFailure: remaining, chips: withContext(draft, mention),
        files: draft.files.map(item => item === desktop ? { ...item, mention, origin: { ...origin, desktop: true } } : item),
      }));
      return;
    }
    if (held.files.length >= MAX_FILES) {
      this.#begin(key, [], { kind: "attach", lines: [{ id: "composer.attach.leftOut", values: { count: 1 } }] });
      return;
    }
    const others = failures.flatMap(issue => retrying(issue.pick) && issue.pick.start !== pick.start ? [issue.pick] : []);
    const entry: DraftFile = { ...this.#pathFile(file.path), state: "attaching", mention, origin, pending: [pick, ...others] };
    const controller = new AbortController();
    this.#uploads.set(entry.id, controller);
    this.#drafts.update(key, draft => ({ ...draft, files: [...draft.files, entry], mentionFailure: remaining }));
    const current = () => this.#drafts.get(key).files.find(item => item.id === entry.id)?.pending;
    const unsubscribe = this.#drafts.subscribe(key, () => {
      if (!current()) controller.abort();
    });
    let stored: StoredFile;
    try {
      if (!this.#upload.importPath) throw new Error("");
      stored = await this.#upload.importPath(file.path, controller.signal, project.environmentId);
    } catch (error) {
      const pending = current();
      if (!pending || controller.signal.aborted) return;
      const reason = reasonOf(error);
      this.#drafts.update(key, draft => ({
        ...draft, files: draft.files.filter(item => item.id !== entry.id),
        mentionFailure: mentionFailure([...(draft.mentionFailure?.all ?? []), ...pending.map(pick => ({ pick, reason }))]),
      }));
      return;
    } finally {
      unsubscribe();
      this.#uploads.delete(entry.id);
    }
    if (!current() || controller.signal.aborted) return;
    this.#drafts.update(key, draft => {
      // The server can resolve two different input paths to one file. Record which slot it satisfied, not just the smaller count.
      const duplicate = desktopFile(draft, project, stored.path);
      const files = draft.files.flatMap((item): DraftFile[] => {
        if (item.id === entry.id) return duplicate ? [] : [{ ...item, pending: undefined, state: "attached", path: stored.path, size: stored.size, mime: stored.mime || item.mime }];
        if (item === duplicate) return [{ ...item, mention, origin: { ...origin, desktop: true }, mergedFrom: entry.id }];
        return [item];
      });
      return { ...draft, files, chips: withContext(draft, mention) };
    });
  }

  /** The start screen can change project without changing its draft key. Never accept an old project's answer or offer its retry. */
  changeProject(key: string, project: ComposerProject | null): void {
    this.#drafts.update(key, draft => {
      const stale = (file: DraftFile) => file.origin && !sameProject(project, file.origin);
      const failures = draft.mentionFailure?.all ?? [];
      const kept = failures.filter(issue => sameProject(project, issue.pick.project));
      if (!draft.files.some(stale) && failures.length === kept.length) return draft;
      const removed = new Set<string>();
      const files = draft.files.flatMap(file => {
        if (!stale(file)) return [file];
        if (file.mention) removed.add(file.mention);
        return file.origin?.desktop ? [{ ...file, origin: undefined, mention: undefined, mergedFrom: undefined }] : [];
      });
      const chips = draft.chips.filter(chip => !removed.has(chip.path) || files.some(file => file.state === "attached" && file.mention === chip.path));
      return { ...draft, files, chips, mentionFailure: mentionFailure(kept) };
    });
  }

  /** Takes a file off the draft under key, stopping its upload if it is on its way. */
  remove(key: string, fileId: string): void {
    this.#uploads.get(fileId)?.abort();
    this.#uploads.delete(fileId);
    this.#drafts.update(key, draft => {
      const removed = draft.files.find(file => file.id === fileId);
      if (!removed) return draft;
      const files = draft.files.filter(file => file.id !== fileId);
      const clear = removed.mention && !files.some(file => file.state === "attached" && file.mention === removed.mention);
      return { ...draft, files, chips: clear ? draft.chips.filter(chip => chip.path !== removed.mention) : draft.chips };
    });
  }

  /**
   * A paste too long for the draft (COMPOSER-PASTE-01): its text attaches as a text file of its own, "Pasted text", and the draft keeps
   * what it had. When the file cannot be made, or the draft has no room for it, the text goes into the draft where it was pasted, or
   * after what the person typed since, and the note line says it could not be attached.
   */
  paste(key: string, text: string, at: PasteAt): Promise<void> {
    if (this.#drafts.get(key).files.length >= MAX_FILES) {
      this.#putBack(key, text, at, null);
      return Promise.resolve();
    }
    const file: DraftFile = { id: newFileId(), state: "uploading", name: PASTE_NAME, kind: "pasted", path: null, mime: "text/plain", size: new TextEncoder().encode(text).length };
    this.#begin(key, [file], null);
    return this.#send(key, file, signal => this.#upload.text({ name: PASTE_NAME, text }, signal), (error, owner) => this.#putBack(owner, text, at, reasonOf(error)));
  }

  // The chips of the files taken, shown as uploading, and this attach's note in place of the last one's.
  #begin(key: string, files: readonly DraftFile[], note: DraftNote | null): void {
    this.#drafts.update(key, draft => ({ ...draft, files: files.length > 0 ? [...draft.files, ...files] : draft.files, note }));
  }

  #all(uploads: readonly Promise<void>[]): Promise<void> {
    return Promise.all(uploads).then(() => undefined);
  }

  #pathFile(path: string): DraftFile {
    const name = baseName(path);
    const type = typeOfPath(name);
    return { id: newFileId(), state: "uploading", name, kind: fileKind(name, type), path: null, mime: type, size: 0 };
  }

  // The file's contents, read by the browser; a file it cannot read is named with the browser's reason, and nothing is sent for it.
  async #read(source: FileSource, signal: AbortSignal): Promise<string> {
    try {
      return await source.read();
    } catch (error) {
      if (!signal.aborted) throw new Unreadable(reasonOf(error));
      throw error;
    }
  }

  /**
   * One file's upload, once the uploads given before it have ended: the chip turns attached once the server keeps it, or goes, its file
   * named in the note line with why (or handed to failed, for a paste). A chip removed meanwhile stops it, before its file is read when
   * it still waits its turn, and nothing more is said of it.
   */
  async #send(key: string, file: DraftFile, upload: (signal: AbortSignal) => Promise<StoredFile>, failed?: (error: unknown, owner: string) => void): Promise<void> {
    const controller = new AbortController();
    this.#uploads.set(file.id, controller);
    const before = this.#line;
    let ended = (): void => undefined;
    this.#line = new Promise<void>(resolve => {
      ended = () => resolve();
    });
    try {
      await before;
      if (controller.signal.aborted) return;
      const stored = await upload(controller.signal);
      if (controller.signal.aborted) return;
      this.#drafts.update(this.#drafts.fileOwner(key, file.id), draft =>
        draft.files.some(held => held.id === file.id)
          ? { ...draft, files: draft.files.map(held => (held.id === file.id ? { ...held, state: "attached", path: stored.path, size: stored.size, mime: stored.mime || held.mime } : held)) }
          : draft,
      );
    } catch (error) {
      if (controller.signal.aborted) return;
      const owner = this.#drafts.fileOwner(key, file.id);
      this.#drop(owner, file.id);
      if (failed) failed(error, owner);
      else this.#say(owner, error instanceof Unreadable ? line("composer.attach.unreadable", file.name, error.reason) : line("composer.attach.failed", file.name, reasonOf(error)));
    } finally {
      if (this.#uploads.get(file.id) === controller) this.#uploads.delete(file.id);
      ended();
    }
  }

  #drop(key: string, fileId: string): void {
    this.#drafts.update(key, draft => (draft.files.some(file => file.id === fileId) ? { ...draft, files: draft.files.filter(file => file.id !== fileId) } : draft));
  }

  // A line added to what the draft's attaches have to say.
  #say(key: string, added: NoteLine): void {
    this.#drafts.update(key, draft => ({ ...draft, note: { kind: "attach", lines: [...(draft.note?.kind === "attach" ? draft.note.lines : []), added] } }));
  }

  // A paste's text back in the draft: where it was pasted, while the draft is as it was then, else after what the person typed since.
  #putBack(key: string, text: string, at: PasteAt, reason: string | null): void {
    this.#drafts.update(key, draft => {
      const held = draft.text;
      const next = held === at.draft ? held.slice(0, at.start) + text + held.slice(at.end) : held === "" || held.endsWith("\n") ? held + text : `${held}\n${text}`;
      return { ...draft, text: next, note: { kind: "paste", lines: [line("composer.paste.failed", null, reason)] } };
    });
  }
}

/** A file the browser could not read, with the browser's reason. */
class Unreadable extends Error {
  readonly reason: string | null;
  constructor(reason: string | null) {
    super(reason ?? "");
    this.name = "Unreadable";
    this.reason = reason;
  }
}
