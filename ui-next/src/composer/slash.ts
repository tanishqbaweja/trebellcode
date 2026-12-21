import type { TrebellStore } from "../store/store";
import type { DraftStore } from "./drafts";
import { composerCompacting } from "./turn-state";

/** Bind the same actions the page runs from its keyboard. Absent surfaces have no entry. */
export interface ComposerCommands {
  readonly newChat?: () => void;
  readonly commandPalette?: () => void;
}

export const commandDescriptions = {
  compact: "composer.slash.compact",
  plan: "composer.slash.plan",
  model: "composer.slash.model",
  palette: "composer.slash.palette",
  new: "composer.slash.new",
} as const;
export type SlashCommand = keyof typeof commandDescriptions;
const COMMANDS = Object.keys(commandDescriptions) as SlashCommand[];
export const commandToken = (command: SlashCommand) => `/${command}`;

export function commandAt(text: string) {
  if (!text.startsWith("/")) return null;
  const end = text.search(/\s/u);
  return { name: text.slice(1, end < 0 ? undefined : end).toLowerCase(), rest: end < 0 ? "" : text.slice(end).trimStart() };
}

export function commandOptions(prefix: string, compact: boolean, page: ComposerCommands): SlashCommand[] {
  return COMMANDS.filter(name => name.startsWith(prefix) && (name !== "compact" || compact) && (name !== "palette" || page.commandPalette) && (name !== "new" || page.newChat));
}

export function knownCommand(name: string): name is SlashCommand {
  return Object.hasOwn(commandDescriptions, name);
}

export function commandFailure(drafts: DraftStore, key: string, name: SlashCommand, reason?: string | null): void {
  drafts.update(key, draft => ({ ...draft, note: { kind: "command", lines: [{ id: "composer.slash.failed", values: { command: commandToken(name) }, ...(reason ? { reason } : {}) }] } }));
}

/** Compact writes its running record before it returns. Follow that record, not whichever thread happens to be open when it ends. */
export function runCompact(store: TrebellStore, drafts: DraftStore, key: string, threadId: string, compact: (id: string) => boolean, command: boolean): void {
  if (composerCompacting(store.getState(), threadId)) return;
  if (!compact(threadId)) {
    commandFailure(drafts, key, "compact");
    return;
  }
  if (!command) return;
  const records = () => store.getState().compactions.byThread[threadId];
  const started = records()?.find(record => record.state === "running" && record.submissionId === null);
  if (!started) return;
  drafts.update(key, draft => draft.note?.kind === "command" ? { ...draft, note: null } : draft);
  const original = drafts.get(key).text;
  // Editing the command takes it back. A later answer must not clear it, even if the same words were typed again.
  const stopDraft = drafts.subscribe(key, () => {
    if (drafts.get(key).text !== original) stop();
  });
  const stopStore = store.subscribe((state, previous) => {
    if (state.compactions === previous.compactions) return;
    const record = records()?.find(item => item.key === started.key);
    if (record?.state === "running") return;
    stop();
    if (record?.state === "done") drafts.setText(key, "");
    else commandFailure(drafts, key, "compact", record?.reason);
  });
  function stop(): void {
    stopStore();
    stopDraft();
  }
}
