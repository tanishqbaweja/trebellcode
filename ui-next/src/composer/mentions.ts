import type { ThreadFeedRecord } from "../protocol/wire";

export type ComposerProject = NonNullable<ThreadFeedRecord["project"]>;
export interface ProjectFile {
  readonly path: string;
  readonly relativePath: string;
}

/** The path goes into the draft at pick time. The import owns that occurrence only, never a later word with the same spelling. */
export interface MentionPick {
  readonly file: ProjectFile;
  readonly start: number;
  readonly project: ComposerProject;
}

export function sameProject(a: ComposerProject | null, b: ComposerProject | null): boolean {
  return a?.path === b?.path && a?.environmentId === b?.environmentId;
}

export const displayPath = (path: string): string => path.replace(/\\/g, "/").replace(/\s+/gu, " ");

interface Word {
  readonly start: number;
  readonly query: string;
  readonly whole: string;
  readonly prefix: string | null;
}

const opening = /[\s([{<"'`“‘«‹]/u;
const closing = /[.,;:!?)}\]>"'`”’»›…。！？、，]/u;

/** Dots and brackets within a path belong to it. Only punctuation at its very end belongs to the surrounding sentence. */
export function mentionAt(text: string, caret: number, attached: readonly string[]): Word | null {
  if (caret <= 0) return null;
  const start = text.lastIndexOf("@", caret - 1);
  if (start < 0 || (start > 0 && !opening.test(text.charAt(start - 1)))) return null;
  const from = start + 1;
  let prefix: string | null = null;
  for (const path of attached) {
    const shown = displayPath(path);
    if (text.startsWith(shown, from) && shown.length > (prefix?.length ?? 0)) prefix = shown;
  }
  // A path already on the draft can run through spaces. The menu stays shut anywhere on that path, including just before glued text.
  let end = from + (prefix?.length ?? 0);
  if (prefix && caret <= end) return null;
  while (end < text.length && !/\s/u.test(text.charAt(end))) end++;
  while (end > from && closing.test(text.charAt(end - 1))) end--;
  if (caret > end) return null;
  return { start, query: text.slice(from, caret), whole: text.slice(from, end), prefix };
}

// The server ranks fuzzy hits. When typing narrows a search we may keep a hit only if the new query still names it, in order.
function matches(path: string, query: string): boolean {
  const needle = query.toLowerCase().replace(/[^a-z0-9]/g, "");
  const lower = path.toLowerCase();
  if (!needle) return lower.includes(query.toLowerCase().replace(/\\/g, "/"));
  let pos = -1;
  for (const letter of needle) {
    pos = lower.indexOf(letter, pos + 1);
    if (pos < 0) return false;
  }
  return true;
}

/** Keep the server's order within each group. On an extended path never let a match of the prefix eat the rest of a word. */
export function fileOptions(found: readonly ProjectFile[], word: Word): ProjectFile[] {
  const query = word.query.toLowerCase();
  const priority = (file: ProjectFile): number => {
    const name = file.relativePath.split(/[\\/]/).at(-1)?.toLowerCase();
    return name === query ? 0 : name?.startsWith(query) ? 1 : 2;
  };
  return found.filter(file => {
    const path = displayPath(file.relativePath);
    if (!matches(path, query)) return false;
    return !word.prefix || (path !== word.prefix && (word.query === path || matches(path, word.whole)));
  }).sort((a, b) => priority(a) - priority(b));
}

export function insertMention(text: string, word: Word, picked: ProjectFile, found: readonly ProjectFile[]) {
  const path = displayPath(picked.relativePath);
  const from = word.start + 1;
  let end = from + word.whole.length;
  if (text.startsWith(path, from) && (path.length > word.whole.length || !found.some(file => displayPath(file.relativePath).startsWith(word.whole)))) {
    end = from + path.length;
  }
  const tail = text.slice(end);
  const space = tail && (/\s/u.test(tail[0]!) || closing.test(tail[0]!)) ? "" : " ";
  const before = text.slice(0, from) + path + space;
  return { text: before + tail, caret: before.length };
}

/** Locate the edit in the old text once. The caret pins the unchanged suffix even when the inserted letter repeats the next one. */
export function movePicks(before: string, after: string, caret?: number) {
  const shift = after.length - before.length;
  let end = before.length;
  if (caret !== undefined && caret >= shift && caret <= after.length && before.slice(caret - shift) === after.slice(caret)) {
    end = caret - shift;
  } else {
    // A returned draft or an expanded command can put a new prefix before an intact word without a typing caret.
    while (end > 0 && end + shift > 0 && before[end - 1] === after[end + shift - 1]) end--;
  }
  const limit = Math.min(end, end + shift);
  let start = 0;
  while (start < limit && before[start] === after[start]) start++;
  return (pick: MentionPick): MentionPick[] => {
    if (end <= pick.start) return [{ ...pick, start: pick.start + shift }];
    if (start >= pick.start + 1 + displayPath(pick.file.relativePath).length) return [pick];
    return [];
  };
}

/** The workspace route returns absolute import paths and project-relative labels. A directory is not a file in M1. */
export async function searchProject(project: ComposerProject, query: string, signal: AbortSignal): Promise<ProjectFile[]> {
  // Omission means the server's active environment, which need not be this draft's local project.
  const params = new URLSearchParams({ path: project.path, q: query, environmentId: project.environmentId ?? "" });
  const response = await fetch(`/api/workspace/search?${params.toString()}`, { signal });
  const data: unknown = await response.json();
  if (!response.ok || !data || typeof data !== "object" || !("items" in data) || !Array.isArray(data.items)) {
    throw new Error(data && typeof data === "object" && "error" in data && typeof data.error === "string" ? data.error : response.statusText);
  }
  const files = new Map<string, ProjectFile>();
  for (const item of data.items) {
    if (!item || item.isDirectory || item.isFile === false || typeof item.path !== "string" || !item.path || typeof item.relativePath !== "string" || !item.relativePath) continue;
    files.set(item.path, { path: item.path, relativePath: item.relativePath });
  }
  return [...files.values()];
}
