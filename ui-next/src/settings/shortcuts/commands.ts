import { KEYBINDING_COMMANDS } from "../../../../ui/src/keybindings.js";
import type { StringId, StringValues } from "../../strings/strings";

// The commands of Trebell Code by their names and groups (SETTINGS-KEYS-01), in the order the list shows them. Their keys as they came, and
// where each works, are the table the classic UI keeps too.

export interface Group {
  readonly name: StringId;
  readonly commands: readonly Command[];
}
export interface Command {
  readonly id: string;
  readonly name: StringId;
  /** The number of one of nine, such as Open thread 3. */
  readonly number?: number;
}
const nine = (id: string, name: StringId): readonly Command[] => Array.from({ length: 9 }, (_, at) => ({ id: `${id}${String(at + 1)}`, name, number: at + 1 }));

export const GROUPS: readonly Group[] = [
  { name: "settings.shortcuts.group.threads", commands: [
    { id: "newChat", name: "settings.shortcuts.cmd.newChat" }, { id: "threadStop", name: "settings.shortcuts.cmd.threadStop" }, { id: "threadSettle", name: "settings.shortcuts.cmd.threadSettle" },
    { id: "threadPin", name: "settings.shortcuts.cmd.threadPin" }, { id: "threadPrevious", name: "settings.shortcuts.cmd.threadPrevious" }, { id: "threadNext", name: "settings.shortcuts.cmd.threadNext" },
    { id: "threadFind", name: "settings.shortcuts.cmd.threadFind" }, ...nine("threadJump", "settings.shortcuts.cmd.threadJump"), { id: "goal", name: "settings.shortcuts.cmd.goal" },
    { id: "undoThreadAction", name: "settings.shortcuts.cmd.undoThreadAction" }, { id: "copyReference", name: "settings.shortcuts.cmd.copyReference" }, { id: "copyPullRequestNumber", name: "settings.shortcuts.cmd.copyPullRequestNumber" },
  ] },
  { name: "settings.shortcuts.group.messages", commands: [
    { id: "composerFocus", name: "settings.shortcuts.cmd.composerFocus" }, { id: "modelPicker", name: "settings.shortcuts.cmd.modelPicker" }, ...nine("modelJump", "settings.shortcuts.cmd.modelJump"),
    { id: "steerQueued", name: "settings.shortcuts.cmd.steerQueued" }, { id: "stash", name: "settings.shortcuts.cmd.stash" },
  ] },
  { name: "settings.shortcuts.group.window", commands: [
    { id: "commandPalette", name: "settings.shortcuts.cmd.commandPalette" }, { id: "navigationBack", name: "settings.shortcuts.cmd.navigationBack" }, { id: "navigationForward", name: "settings.shortcuts.cmd.navigationForward" },
    { id: "sidebarToggle", name: "settings.shortcuts.cmd.sidebarToggle" }, { id: "projectSearch", name: "settings.shortcuts.cmd.projectSearch" }, { id: "projects", name: "settings.shortcuts.cmd.projects" },
    { id: "environments", name: "settings.shortcuts.cmd.environments" }, { id: "settings", name: "settings.shortcuts.cmd.settings" },
  ] },
  { name: "settings.shortcuts.group.panel", commands: [
    { id: "rightPanelToggle", name: "settings.shortcuts.cmd.rightPanelToggle" }, { id: "rightPanelMaximize", name: "settings.shortcuts.cmd.rightPanelMaximize" }, { id: "rightPanelClose", name: "settings.shortcuts.cmd.rightPanelClose" },
    { id: "files", name: "settings.shortcuts.cmd.files" }, { id: "source", name: "settings.shortcuts.cmd.source" }, { id: "diffToggle", name: "settings.shortcuts.cmd.diffToggle" },
  ] },
  { name: "settings.shortcuts.group.terminal", commands: [
    { id: "terminal", name: "settings.shortcuts.cmd.terminal" }, { id: "terminalFocus", name: "settings.shortcuts.cmd.terminalFocus" }, { id: "terminalNew", name: "settings.shortcuts.cmd.terminalNew" },
    { id: "terminalSplit", name: "settings.shortcuts.cmd.terminalSplit" }, { id: "terminalSplitVertical", name: "settings.shortcuts.cmd.terminalSplitVertical" }, { id: "terminalClose", name: "settings.shortcuts.cmd.terminalClose" },
  ] },
  { name: "settings.shortcuts.group.browser", commands: [
    { id: "previewToggle", name: "settings.shortcuts.cmd.previewToggle" }, { id: "previewRefresh", name: "settings.shortcuts.cmd.previewRefresh" }, { id: "previewFocusUrl", name: "settings.shortcuts.cmd.previewFocusUrl" },
    { id: "previewZoomIn", name: "settings.shortcuts.cmd.previewZoomIn" }, { id: "previewZoomOut", name: "settings.shortcuts.cmd.previewZoomOut" }, { id: "previewResetZoom", name: "settings.shortcuts.cmd.previewResetZoom" },
  ] },
  { name: "settings.shortcuts.group.look", commands: [{ id: "cycleAppearance", name: "settings.shortcuts.cmd.cycleAppearance" }, { id: "cycleTheme", name: "settings.shortcuts.cmd.cycleTheme" }] },
];
export const COMMANDS: readonly Command[] = GROUPS.flatMap(({ commands }) => commands);
/** What a command is called, and what its name holds, or null for one there is no such command. */
export function commandName(command: string): { readonly name: StringId; readonly named?: StringValues } | null {
  const its = COMMANDS.find(({ id }) => id === command);
  return its ? { name: its.name, ...(its.number === undefined ? {} : { named: { number: its.number } }) } : null;
}
/** A project's action as a command, and where it works unless its rule says otherwise. */
export const actionCommand = (action: string): string => `script.${action}.run`;
const ACTION_WHEN = "projectOpen && !modalOpen";

/** How a command came: its key and where it works. */
export function cameAs(command: string): { readonly key: string; readonly when: string } {
  const own = (KEYBINDING_COMMANDS as readonly { readonly id: string; readonly defaultKey: string; readonly defaultWhen: string }[]).find(({ id }) => id === command);
  return own ? { key: own.defaultKey, when: own.defaultWhen } : { key: "", when: ACTION_WHEN };
}
