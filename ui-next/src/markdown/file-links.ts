import { createContext } from "react";

// The files the model's text links to (CONV-FILE-01). A link to a file is no address the browser could open: the conversation shows the
// file in its place, where there is a folder to read it from.

/** A file a link names, and the line it points at. */
export interface FileReference {
  readonly path: string;
  readonly line: number | null;
}

const LINE = /(?::(\d+)(?:[-:]\d+)?|#L(\d+)(?:C\d+)?(?:-L?\d+(?:C\d+)?)?)$/;
const WHOLE = /^(?:[a-z]:[\\/]|[\\/](?![\\/]))/i;
const NAMED = /(?:^|[\\/])[^\\/:*?"<>|]*\.[a-z0-9_-]{1,12}$/i;

/** The file a link's target names, from the project's folder or whole, or null for a target that is none. */
export function fileReference(href: string | null | undefined): FileReference | null {
  let target = String(href ?? "").trim();
  if (/^file:\/\//i.test(target)) target = target.replace(/^file:\/\/(?:localhost)?/i, "").replace(/^\/(?=[a-z]:)/i, "");
  try {
    target = decodeURIComponent(target);
  } catch {
    // A name with a percent sign of its own.
  }
  const line = LINE.exec(target);
  const path = line ? target.slice(0, line.index) : target;
  if (!path || path.startsWith("#") || path.includes("?") || /[\r\n]/.test(path)) return null;
  if (!WHOLE.test(path) && (/^[a-z][a-z0-9+.-]*:/i.test(path) || path.startsWith("//") || !NAMED.test(path))) return null;
  return { path, line: line ? Number(line[1] ?? line[2]) || null : null };
}

/** A file as it is named to the person: its path, and the line where there is one. */
export const fileLabel = ({ path, line }: FileReference): string => (line === null ? path : `${path}:${String(line)}`);

/** A path as the server is asked for it, which is whole: one from the thread's folder with that folder before it. */
export const wholePath = (path: string, folder: string | null): string => (/^(?:[a-z]:)?[\\/]/i.test(path) || !folder ? path : `${folder.replace(/[\\/]+$/, "")}/${path}`);

/** Opens a file the text names, or null where nothing can. */
export const FileLinks = createContext<((file: FileReference) => void) | null>(null);
