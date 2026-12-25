import type { TrebellStore } from "../store/store";
import type { StringId } from "../strings/strings";
import type { HarnessEntry } from "./catalog";
import type { DraftStore } from "./drafts";
import { composerCompacting } from "./turn-state";

/** Bind the same actions the page runs from its keyboard. Absent surfaces have no entry. */
export interface ComposerCommands {
  readonly newChat?: () => void;
  readonly commandPalette?: () => void;
  readonly usage?: () => void;
  /** Sends the harness's maker the thread and its logs with the person's words. Only Codex has a way for it. */
  readonly feedback?: (reason: string) => Promise<void>;
}

export const commandDescriptions = {
  compact: "composer.slash.compact",
  plan: "composer.slash.plan",
  model: "composer.slash.model",
  palette: "composer.slash.palette",
  new: "composer.slash.new",
  usage: "composer.slash.usage",
  feedback: "composer.slash.feedback",
} as const;
export type SlashCommand = keyof typeof commandDescriptions;
const COMMANDS = Object.keys(commandDescriptions) as SlashCommand[];
export const commandToken = (command: SlashCommand) => `/${command}`;

export function commandAt(text: string) {
  if (!text.startsWith("/")) return null;
  const end = text.search(/\s/u);
  return { name: text.slice(1, end < 0 ? undefined : end).toLowerCase(), rest: end < 0 ? "" : text.slice(end).trimStart() };
}

/** Another harness than Trebell Native, as far as its commands go: what it lists, and whether /plan can turn on a Plan mode of its own. */
export interface HarnessCommands {
  readonly plans: boolean;
  readonly listed: readonly HarnessEntry[];
}

/**
 * The command of the agent's own that a message starts with, or null: one its harness lists, unless Trebell has one of the same name. It
 * runs as a turn of its own, never as words inside another turn (COMPOSER-FOLLOW-01).
 */
export function agentCommandIn(text: string, harness: HarnessCommands | undefined): string | null {
  const command = commandAt(text);
  if (!command?.name || knownCommand(command.name)) return null;
  return harness?.listed.find(entry => entry.name.toLowerCase() === command.name)?.name ?? null;
}

/** Trebell's own commands that can run here. */
export function commandOptions(prefix: string, compact: boolean, page: ComposerCommands): SlashCommand[] {
  return COMMANDS.filter(name => name.startsWith(prefix) && (name !== "compact" || compact) && (name !== "palette" || page.commandPalette) && (name !== "new" || page.newChat) && (name !== "usage" || page.usage) && (name !== "feedback" || page.feedback));
}

/** The harness's commands beside them. Where both have one of the same name, Trebell's runs, as it does everywhere in the app. */
export function harnessOptions(prefix: string, ours: readonly SlashCommand[], harness: HarnessCommands | undefined): HarnessEntry[] {
  return (harness?.listed ?? []).filter(entry => {
    const name = entry.name.toLowerCase();
    return name.startsWith(prefix) && !(ours as readonly string[]).includes(name);
  });
}

/** What a command of Trebell's does here. On another harness /model opens its model list and /plan its Plan mode. */
export function commandWords(name: SlashCommand, harness: HarnessCommands | undefined): StringId {
  if (harness && name === "model") return "composer.slash.pickModel";
  return harness?.plans && name === "plan" ? "composer.slash.planMode" : commandDescriptions[name];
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
    // One that gave way to its harness's own turn has begun as asked. One the person stopped is no failure.
    if (!record || record.state === "done") drafts.setText(key, "");
    else if (record.state === "failed") commandFailure(drafts, key, "compact", record.reason);
  });
  function stop(): void {
    stopStore();
    stopDraft();
  }
}
