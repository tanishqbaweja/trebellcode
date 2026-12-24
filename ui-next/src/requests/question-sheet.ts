import { createStore } from "zustand/vanilla";
import { readableTextNote } from "../../../src/attachment-line.mjs";
import type { FileSource, Uploader } from "../composer/attach";
import type { questionFiles } from "./question-files";
import { serverUploader } from "../composer/browser-files";
import type { Draft } from "../composer/drafts";
import { limitOver } from "../composer/files";
import { MAX_FILES } from "../composer/limits";
import type { SubmitDraft } from "../protocol/wire";
import { t } from "../strings/strings";
import { fields, text, type Question } from "./answers";

interface Part {
  readonly draft: Draft;
  readonly selected: readonly string[];
}

export type ValidateFiles = (paths: readonly string[], environmentId: string | null, signal: AbortSignal) => Promise<ReadonlyMap<string, string>>;

async function attachmentFiles(action: "import" | "validate", paths: readonly string[], environmentId: string | null, signal: AbortSignal) {
  const response = await fetch(`/api/attachments/${action}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ paths, environmentId }),
    signal,
  });
  const result = fields(await response.json());
  signal.throwIfAborted();
  if (!response.ok || !Array.isArray(result.files) || result.files.length !== paths.length) throw new Error(text(result.error) || (!response.ok && response.statusText) || t("error.noMessage"));
  return result.files.map(file => {
    const { path, textPath } = fields(file);
    if (typeof path !== "string" || !path.trim()) throw new Error(t("error.noMessage"));
    return { path, textPath: text(textPath) };
  });
}

// Validation names the extracted text of a document. It belongs only to this answer and the environment of the thread that asked,
// never to the thread that happens to be on screen when the check finishes.
export const validateFiles: ValidateFiles = async (paths, environmentId, signal) => {
  const files = await attachmentFiles("validate", paths, environmentId, signal);
  const documents = new Map<string, string>();
  for (const { path, textPath } of files) if (textPath) documents.set(path, textPath);
  return documents;
};

/** A question's words and attachments live as long as the request, even while a virtual row or a whole thread is off screen. The
 * draft store has no backing storage: these are not composer drafts, and a different window never gets them. */
export class QuestionSheet {
  readonly questions: readonly Question[];
  readonly parts = createStore<readonly Part[]>(() => []);
  readonly #upload: Uploader;
  #files?: ReturnType<typeof questionFiles>;
  #preparing = 0;
  #closed = false;

  constructor(questions: readonly Question[], upload: Uploader = serverUploader) {
    this.questions = questions;
    this.#upload = upload;
    this.parts.setState(questions.map(() => ({ draft: { text: "", files: [], chips: [], note: null }, selected: [] })), true);
  }

  #change(id: string, patch: { draft?: Partial<Draft>; selected?: readonly string[] }): void {
    if (this.#closed) return;
    this.parts.setState(parts => parts.map((part, index) => this.questions[index]?.id === id ? {
      draft: patch.draft ? { ...part.draft, ...patch.draft } : part.draft,
      selected: patch.selected ?? part.selected,
    } : part), true);
  }

  choose(q: Question, value: string): void {
    const part = this.parts.getState()[this.questions.indexOf(q)];
    if (!part || !q.options.some(option => option.value === value)) return;
    const old = part.selected;
    const selected = !q.multiple ? [value] : old.includes(value) ? old.filter(choice => choice !== value) : [...old, value];
    this.#change(q.id, { selected });
  }

  write(q: Question, value: string): void {
    if (q.custom) this.#change(q.id, { draft: { text: value } });
  }

  get count(): number {
    return this.parts.getState().reduce((count, part) => count + part.draft.files.length, 0);
  }

  get uploading(): boolean {
    return this.#preparing > 0 || this.parts.getState().some(part => part.draft.files.some(file => file.state === "uploading"));
  }

  /** Whether a question has its answer: words, a file, or as many choices as it wants. */
  answered(index: number): boolean {
    const { draft, selected } = this.parts.getState()[index]!, { min = 1, max = Infinity } = this.questions[index]!;
    return selected.length ? selected.length >= min && selected.length <= max : !!draft.text.trim() || draft.files.some(file => file.state === "attached");
  }

  get complete(): boolean {
    return this.questions.every(({ required }, index) => (!required && !this.parts.getState()[index]!.selected.length) || this.answered(index));
  }

  async attach(q: Question, sources: readonly FileSource[] | readonly string[]): Promise<void> {
    if (this.#closed || !q.custom || !sources.length) return;
    // Questions and approvals work on the first paint without the composer's file machinery. Block Submit before yielding,
    // then let the shared uploader claim each place in order, including when two pickers finish while the code loads.
    const preparing = !this.#files;
    if (preparing) {
      this.#preparing++;
      this.#change(q.id, {});
    }
    try {
      if (!this.#files) {
        const { questionFiles } = await import("./question-files");
        if (this.#closed) return;
        this.#files ??= questionFiles(this.questions, this.#upload, (id, draft) => this.#change(id, { draft }));
      }
      let room = MAX_FILES - this.count;
      // Oversize files get their own note but never take another question's last free place.
      const { attacher } = this.#files;
      if (typeof sources[0] === "string") return attacher.attachPaths(q.id, (sources as readonly string[]).slice(0, room));
      return attacher.attach(q.id, (sources as readonly FileSource[]).filter(file => file.folder || limitOver(file.size, file.type) !== null || room-- > 0));
    } catch (error) {
      this.pickerFailed(q, error);
    } finally {
      if (preparing) {
        this.#preparing--;
        this.#change(q.id, {});
      }
    }
  }

  pickerFailed(q: Question, error: unknown): void {
    if (this.#closed) return;
    const reason = error instanceof Error ? error.message : text(error);
    const note: Draft["note"] = { kind: "attach", lines: [{ id: "request.question.attach", reason: reason || t("error.noMessage") }] };
    // Once the uploader exists its next file update carries the note as well. A removal must not clear a later picker error.
    if (this.#files) this.#files.drafts.update(q.id, draft => ({ ...draft, note }));
    else this.#change(q.id, { draft: { note } });
  }

  remove(q: Question, fileId: string): void {
    this.#files?.attacher.remove(q.id, fileId);
  }

  /**
   * What the person wrote and attached here that went to nobody, as a draft for the composer. An answer nobody else should read stays here,
   * and a file still on its way is not taken along.
   */
  unsent(): SubmitDraft | null {
    const kept = this.parts.getState().flatMap(({ draft }, index) => this.questions[index]!.secret ? [] : [draft]);
    const words = kept.map(draft => draft.text.trim()).filter(Boolean).join("\n\n");
    const attachments = kept.flatMap(draft => draft.files.flatMap(({ path, name, mime, size }) => path ? [{ path, name, mime, size }] : []));
    return words || attachments.length ? { text: words, attachments, contextChips: [] } : null;
  }

  close(): void {
    this.#closed = true;
    this.parts.getState().forEach(({ draft }, index) => {
      for (const file of draft.files) this.remove(this.questions[index]!, file.id);
    });
  }

  async result(validate: ValidateFiles, environmentId: string | null, signal: AbortSignal) {
    const parts = this.parts.getState().map(({ draft, selected }) => ({
      values: draft.text.trim() ? [...selected, draft.text] : [...selected],
      paths: draft.files.flatMap(file => file.path ? [file.path] : []),
    }));
    // Uploads and picker paths start on this computer. Import them together for the asking thread, keeping the order rather than
    // looking up copies by local path: two questions can attach the same file and get different paths on the host.
    const local = parts.flatMap(part => part.paths);
    const prepared = local.length && environmentId ? (await attachmentFiles("import", local, environmentId, signal)).map(file => file.path) : local;
    signal.throwIfAborted();
    const documents = prepared.length ? await validate(prepared, environmentId, signal) : null;
    let offset = 0;
    const answers = Object.fromEntries(parts.map(({ values, paths }, index) => {
      const files = prepared.slice(offset, offset + paths.length);
      offset += paths.length;
      // This is the relay's answer text, not a label drawn by the window.
      if (files.length) values.push("Attached files:\n" + files.map(path => `- ${path}${readableTextNote(documents?.get(path))}`).join("\n"));
      return [this.questions[index]!.id, { answers: values }];
    }));
    return { answers };
  }
}
