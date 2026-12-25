import { runtimeCapabilityKinds, sharedRuntimeCapabilities } from "../../../../src/runtime-capabilities.mjs";
import { listed } from "../../format/names";
import { desktopTools } from "../../requests/window-tools";
import { harnessWords } from "../../sidebar/rows";
import type { Setting } from "../table";

// Access: what agents may do, and what they may use (SETTINGS-ACCESS-01).
const LEVELS = [
  { value: "supervised", name: "access.supervised", about: "settings.access.level.supervised" },
  { value: "edits", name: "access.edits", about: "settings.access.level.edits" },
  { value: "auto", name: "access.auto", about: "settings.access.level.auto" },
  { value: "full", name: "access.full", about: "settings.access.level.full" },
  { value: "read-only", name: "access.readOnly", about: "settings.access.level.readOnly" },
] as const;

/** The harnesses whose agents are given Trebell's own tools, by what each can do and never by its name. */
const givenTools = () => ({ harnesses: listed(runtimeCapabilityKinds.filter(kind => sharedRuntimeCapabilities(kind).dynamicTools === true).map(harnessWords)) });

export const ACCESS: readonly Setting[] = [
  {
    id: "access.level", name: "settings.access.level", about: "settings.access.level.about", place: "first", came: "supervised", takes: "settings.takes.thread", project: ["defaultPermissionMode"],
    control: { kind: "choice", options: LEVELS },
    read: ({ defaultPermissionMode: level }) => LEVELS.find(({ value }) => value === level)?.value ?? "supervised", change: value => ({ defaultPermissionMode: value }),
    words: "permissions approval ask allow trust safe sandbox supervised auto accept edits full read only",
  },
  {
    id: "access.browser", name: "settings.access.browser", about: "settings.access.browser.about", namedBy: givenTools, place: "first", came: true, takes: "settings.takes.message", project: ["agentBrowser"],
    control: { kind: "switch" }, shows: () => desktopTools().browser,
    read: ({ agentBrowser }) => agentBrowser !== false, change: value => ({ agentBrowser: value }),
    words: "web website page internet click screenshot",
  },
  {
    id: "access.computer", name: "settings.access.computer", about: "settings.access.computer.about", namedBy: givenTools, place: "first", came: true, takes: "settings.takes.message", project: ["agentComputer"],
    control: { kind: "switch" }, shows: () => desktopTools().computer,
    read: ({ agentComputer }) => agentComputer !== false, change: value => ({ agentComputer: value }),
    words: "computer use desktop control screenshot click type",
  },
  {
    id: "access.pictures", name: "settings.access.pictures", about: "settings.access.pictures.about", place: "more", control: { kind: "own", wide: true },
    words: "images web sites trust load block tracking",
  },
];
