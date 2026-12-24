import { useSyncExternalStore } from "react";
import type { ThreadFeedRecord } from "../protocol/wire";
import { folderName } from "../sidebar/rows";
import type { Fetch } from "./app-settings";
import { workspaceFetch } from "./startup-reads";

// A thread and a submit name a project by its folder and environment, not by its display name or just its folder (SIDEBAR-ROW-01).
export type Folder = NonNullable<ThreadFeedRecord["project"]>;
export type Settings = Readonly<Record<string, unknown>>;
export interface Project extends Folder {
  readonly id: string;
  readonly name: string;
  readonly effectiveSettings?: Settings;
}

const record = (value: unknown): value is Settings => value !== null && typeof value === "object" && !Array.isArray(value);
export function isFolder(value: unknown): value is Folder {
  return record(value) && typeof value["path"] === "string" && !!value["path"] && (value["environmentId"] === null || typeof value["environmentId"] === "string");
}

function projectOf(value: unknown): Project {
  if (!record(value)) throw new Error();
  const id = value["id"], name = value["name"], settings = value["effectiveSettings"];
  const folder = { path: value["path"], environmentId: value["environmentId"] ?? null };
  if (typeof id !== "string" || !id || !isFolder(folder)) throw new Error();
  return { id, ...folder, name: typeof name === "string" && name ? name : folderName(folder.path), effectiveSettings: record(settings) ? settings : undefined };
}

/** The list is newest first already. A broken answer is not an empty list. */
export function projectsOf(answer: unknown): readonly Project[] {
  if (!record(answer) || !Array.isArray(answer["projects"])) throw new Error();
  return answer["projects"].map(projectOf);
}

const pathKey = (path: string): string => /^[a-z]:[\\/]/i.test(path) ? path.replaceAll("\\", "/").replace(/\/$/, "").toLowerCase() : path;
export function projectAt(projects: readonly Project[], folder: Folder): Project | undefined {
  const key = pathKey(folder.path);
  return projects.find(item => item.environmentId === folder.environmentId && pathKey(item.path) === key);
}

async function request(url: string, get: Fetch, path?: string): Promise<Settings> {
  const response = await get(url, path === undefined ? { headers: { accept: "application/json" } } : { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ path }) });
  const body: unknown = await response.json();
  if (!record(body)) throw new Error();
  if (!response.ok) throw new Error(typeof body["error"] === "string" ? body["error"] : String(response.status));
  return body;
}

/** The list normally includes effectiveSettings. Only an entry without them needs a second read. */
export async function readProjectSettings(id: string, get: Fetch = fetch): Promise<Settings> {
  const answer = await request(`/api/scoped-settings?projectId=${encodeURIComponent(id)}`, get);
  const settings = answer["effective"];
  if (!record(settings)) throw new Error();
  return settings;
}

// Home and the rows share one list read per page, with an explicit retry. Opening a folder prepends the project the server returned.
export type ProjectList = { readonly state: "loading" | "failed"; readonly reason: string } | { readonly state: "ready"; readonly projects: readonly Project[] };
let current: ProjectList = { state: "loading", reason: "" };
let started = false;
const listeners = new Set<() => void>();
function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
function show(list: ProjectList): void {
  current = list;
  for (const listener of listeners) listener();
}

/** Each palette opening gets its own read. A failed or dismissed search must not disturb the draft's project. */
export async function fetchProjects(get: Fetch = fetch): Promise<ProjectList> {
  try {
    return { state: "ready", projects: projectsOf(await request("/api/projects", get)) };
  } catch (error) {
    return { state: "failed", reason: error instanceof Error ? error.message : "" };
  }
}

export async function readProjects(): Promise<void> {
  if (started && current.state !== "failed") return;
  started = true;
  show({ state: "loading", reason: "" });
  const answer = await fetchProjects(workspaceFetch);
  if (current.state === "loading") show(answer);
}

/** Reads the list again, once it was read: a setting that counts in projects changed. A read that fails leaves the list that shows. */
export async function refreshProjects(): Promise<void> {
  if (current.state !== "ready") return;
  const shown = current, answer = await fetchProjects();
  // A folder opened meanwhile is in no list that was asked for before.
  if (current === shown && answer.state === "ready") show(answer);
}

/** A project picked from a newer list brings that list's scoped settings to Home. */
export function adoptProjects(projects: readonly Project[]): void {
  show({ state: "ready", projects });
}

export const knownProjects = (): readonly Project[] => current.state === "ready" ? current.projects : [];
/** Where a new draft goes that names no project: the one used last, or General chat with none. Undefined until the list is read. */
export const lastUsedFolder = (): Folder | null | undefined => current.state === "ready" ? (current.projects[0] ?? null) : undefined;

export async function openFolder(path: string): Promise<Project> {
  return projectOf((await request("/api/projects", fetch, path))["project"]);
}

/** A folder response may outlive the draft that opened it. Only its still mounted picker can change the list and the selection. */
export function showOpenedFolder(project: Project): void {
  if (current.state === "ready") show({ state: "ready", projects: [project, ...current.projects.filter(item => item.id !== project.id)] });
}

const snapshot = (): ProjectList => current;
export const useProjects = (): ProjectList => useSyncExternalStore(subscribe, snapshot, snapshot);

/** Only a row whose label changed needs to draw its description again. */
export function useProjectName(folder: Folder | null): string | null {
  const read = (): string | null => folder && current.state === "ready" ? projectAt(current.projects, folder)?.name ?? null : null;
  return useSyncExternalStore(subscribe, read, read);
}
