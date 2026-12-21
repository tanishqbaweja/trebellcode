import { Attacher, type Uploader } from "../composer/attach";
import { DraftStore, type Draft } from "../composer/drafts";
import type { Question } from "./answers";

// Only a question that takes files needs the composer's uploader. Its private drafts hold chips and upload notes, never the
// person's typed answer: a late upload must not put an earlier answer back. They have no storage and live only for this sheet.
export function questionFiles(questions: readonly Question[], upload: Uploader, update: (id: string, patch: Pick<Draft, "files" | "note">) => void) {
  const drafts = new DraftStore(null);
  for (const { id } of questions) drafts.subscribe(id, () => {
    const { files, note } = drafts.get(id);
    update(id, { files, note });
  });
  return { drafts, attacher: new Attacher(drafts, upload) };
}
