import { folderName } from "../sidebar/rows";
import type { DraftTarget } from "./new-draft";
import { isFolder, projectAt, type Folder, type Project } from "./projects";

/** A location is all the browser keeps and the submit needs. Never send a project's settings or rely on a stored permission level. */
export const locationOf = (project: Folder | null): Folder | null => project && { path: project.path, environmentId: project.environmentId };

export function draftProject(projects: readonly Project[], folder: Folder | null | undefined): Project | null {
  if (folder === undefined) return projects[0] ?? null;
  if (folder === null) return null;
  // The thread may be the only remaining reference to its folder. Do not silently substitute a different project or broad permissions.
  return projectAt(projects, folder) ?? { ...folder, id: "", name: folderName(folder.path), effectiveSettings: { defaultPermissionMode: "supervised" } };
}

/** Restoring the start screen's unsent text and attachments must not point them at whatever other folder was opened last since. */
export function storedTarget(value: unknown): DraftTarget {
  if (value === null || isFolder(value)) return locationOf(value);
  if (value && typeof value === "object" && "openingThread" in value && typeof value.openingThread === "string" && value.openingThread) {
    return { openingThread: value.openingThread };
  }
  return "choose";
}
