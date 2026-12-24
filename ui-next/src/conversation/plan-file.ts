// Where a proposed plan goes as a file (CONV-PROPOSAL-01): to the person's own folder, or into the thread's project.

const FOLDER = "plans";
const MOST_NAMES = 50;
const ended = (text: string): string => (text.endsWith("\n") ? text : `${text}\n`);

/** Gives the plan to the browser as a file to keep, wherever the person keeps such files. */
export function saveAsFile(file: string, text: string): void {
  const url = URL.createObjectURL(new Blob([ended(text)], { type: "text/markdown;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = file;
  link.click();
  // The browser reads the address after the press, so it is not taken back in the same moment.
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

interface Place {
  readonly root: string;
  readonly environmentId: string | null;
}
// The server takes a file of the project by its whole path.
const whole = (path: string, root: string): string => `${root.replace(/[\\/]+$/, "")}/${path}`;

/** What the project's file at path holds, or null when it cannot be read as text. */
async function heldAt(path: string, { root, environmentId }: Place): Promise<string | null> {
  const query = new URLSearchParams({ root, path: whole(path, root), ...(environmentId === null ? {} : { environmentId }) });
  const response = await fetch(`/api/workspace/file?${query.toString()}`, { headers: { accept: "application/json" } });
  if (!response.ok) return null;
  const { content } = (await response.json()) as { readonly content?: unknown };
  return typeof content === "string" ? content : null;
}

/**
 * Writes the plan into the project's plans folder and gives the path it has there. A file that is there already is never written over: the
 * same plan again keeps the one it has, and another plan of that name gets a number.
 */
export async function addToProject({ file, text, ...place }: Place & { readonly file: string; readonly text: string }): Promise<string> {
  const content = ended(text);
  let refused = "";
  for (let number = 1; number <= MOST_NAMES; number++) {
    const path = `${FOLDER}/${number === 1 ? file : file.replace(/\.md$/, `-${String(number)}.md`)}`;
    const response = await fetch("/api/workspace/file", { method: "PUT", headers: { "content-type": "application/json", accept: "application/json" }, body: JSON.stringify({ ...place, path: whole(path, place.root), content, version: null }) });
    if (response.ok) return path;
    const { error } = (await response.json().catch(() => ({}))) as { readonly error?: unknown };
    refused = typeof error === "string" ? error : String(response.status);
    if (response.status !== 409) break;
    if ((await heldAt(path, place)) === content) return path;
  }
  throw new Error(refused);
}
