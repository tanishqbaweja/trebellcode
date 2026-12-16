import { LONG_PASTE_CHARS, MAX_DRAFT_CHARS } from "./limits";

// Where a paste goes (COMPOSER-PASTE-01). Pasted files and images attach as files (COMPOSER-ATTACH-01). Pasted text goes into the draft
// where the caret is, unless it is 32,768 characters or more, or would take the draft past 200,000: then it attaches as a text file of
// its own. A copy from an office suite (cells of a spreadsheet, a part of a document) gives its text, its HTML and a picture of what was
// copied: it pastes as its text, as the person copied words, and the picture is not attached.

/** What a paste holds: how many files, its plain text and its HTML. */
export interface Clip {
  readonly files: number;
  readonly plain: string;
  readonly html: string;
}

/** Into the draft at the caret (the browser's own paste), attached as a text file, or its files attached. */
export type PasteRoute = "insert" | "attach" | "files";

// The marks an office suite's HTML carries: Microsoft Office's namespaces and program id, and LibreOffice's and OpenOffice's generator.
const OFFICE_HTML = /urn:schemas-microsoft-com:office|<meta[^>]*\bname=["']?ProgId\b|<meta[^>]*\bname=["']?generator["']?[^>]*\b(?:LibreOffice|OpenOffice)/i;

/** Whether a paste's HTML comes from an office suite. */
export const officeHtml = (html: string): boolean => OFFICE_HTML.test(html);

/** Where a paste goes, given the draft's length and the length of the selection the paste replaces. */
export function pasteRoute(clip: Clip, draftLength: number, selectionLength: number): PasteRoute {
  if (clip.files > 0 && !(clip.plain !== "" && officeHtml(clip.html))) return "files";
  const text = clip.plain;
  if (text !== "" && (text.length >= LONG_PASTE_CHARS || draftLength - selectionLength + text.length > MAX_DRAFT_CHARS)) return "attach";
  return "insert";
}
