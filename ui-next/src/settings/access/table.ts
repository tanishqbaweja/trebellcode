import type { Setting } from "../table";

// Access: what agents may do, and what they may use (SETTINGS-ACCESS-01).
const LEVELS = [
  { value: "supervised", name: "access.supervised", about: "settings.access.level.supervised" },
  { value: "edits", name: "access.edits", about: "settings.access.level.edits" },
  { value: "auto", name: "access.auto", about: "settings.access.level.auto" },
  { value: "full", name: "access.full", about: "settings.access.level.full" },
  { value: "read-only", name: "access.readOnly", about: "settings.access.level.readOnly" },
] as const;

export const ACCESS: readonly Setting[] = [
  {
    id: "access.level", name: "settings.access.level", about: "settings.access.level.about", place: "first", came: "supervised", takes: "settings.takes.thread", project: ["defaultPermissionMode"],
    control: { kind: "choice", options: LEVELS },
    read: ({ defaultPermissionMode: level }) => LEVELS.find(({ value }) => value === level)?.value ?? "supervised", change: value => ({ defaultPermissionMode: value }),
    words: "permissions approval ask allow trust safe sandbox supervised auto accept edits full read only",
  },
];
