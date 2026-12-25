import { withShortcuts } from "../../../../src/shortcuts.mjs";
import { savedRules, type KeyRule } from "../../keys/rules";
import type { StringId, StringValues } from "../../strings/strings";
import { askSettings, savers, settingsValues, type Patch, type Settings } from "../values";
import { cameAs } from "./commands";

// How the keys of one command are saved (SETTINGS-KEYS-01, S3-14): through a route that changes that command and nothing else, so no window
// ever drops a rule it does not know.

/** A key of a command with its condition, null for the command's own. */
export interface OwnRule {
  readonly key: string;
  readonly when: string | null;
}
savers["shortcutPatch"] = async change => { await askSettings((url, init) => fetch(url, init), "/api/shortcuts", change); };

/** A command's rules as they are posted: a condition that is the command's own is not named. */
export const ownRules = (command: string, rules: readonly Pick<KeyRule, "key" | "when">[]): readonly OwnRule[] => rules.map(({ key, when }) => ({ key, when: when === cameAs(command).when ? null : when }));
/** The change of a command's keys. rules null brings back how it came. */
export function shortcutPatch(settings: Settings, command: string, rules: readonly OwnRule[] | null): Patch {
  const change = { command, rules };
  return { ...withShortcuts({ keybindingRules: savedRules(settings), keyboardShortcuts: settings["keyboardShortcuts"] }, change), shortcutPatch: change };
}
export const saveShortcuts = (command: string, rules: readonly OwnRule[] | null, name: StringId, named?: StringValues): void =>
  settingsValues.saveAll([{ id: `shortcuts.${command}`, name, named, alone: true, patch: settings => shortcutPatch(settings, command, rules) }]);
