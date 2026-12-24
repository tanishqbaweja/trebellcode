import type { Setting } from "../table";

// Projects: which project or system the section is about (SETTINGS-PROJECTS-01). What it does its own way stands under it (Projects.tsx).
export const PROJECTS: readonly Setting[] = [
  { id: "projects.pick", name: "settings.projects.pick", place: "first", control: { kind: "own" }, words: "folder repository per project override defaults workspace" },
];
