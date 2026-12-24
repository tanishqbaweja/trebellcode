import { keyLabel, onMac } from "../../keys/commands";
import { rulesOf, type KeyRule } from "../../keys/rules";
import { t } from "../../strings/strings";
import type { Setting } from "../table";
import type { Settings } from "../values";
import { cameAs, COMMANDS } from "./commands";
import { shortcutPatch, type OwnRule } from "./save";

// Shortcuts (SETTINGS-KEYS-01): every command is a setting of its own for the search and for What you changed. They stand in one list
// (Shortcuts.tsx), whose rows are not the rows of other settings.

type Pair = readonly [key: string, when: string];
const asText = (rules: readonly Pick<KeyRule, "key" | "when">[]): string => JSON.stringify(rules.map(({ key, when }): Pair => [key, when]));
const kept = new WeakMap<Settings, readonly KeyRule[]>();
/** The rules of these settings, worked out once for each record of them. */
export function rulesNow(settings: Settings): readonly KeyRule[] {
  let rules = kept.get(settings);
  if (!rules) kept.set(settings, (rules = rulesOf(settings)));
  return rules;
}
const keysOf = (keys: readonly string[]): string => keys.filter(key => key !== "").map(key => keyLabel(key, onMac())).join(", ");

export const SHORTCUTS: readonly Setting[] = COMMANDS.map(({ id, name, number }): Setting => {
  const came = cameAs(id), own = (settings: Settings): readonly KeyRule[] => rulesNow(settings).filter(({ command }) => command === id), asCame = asText([came]);
  return {
    id: `shortcuts.${id}`, name, ...(number === undefined ? {} : { named: { number } }), place: "first", within: "list", alone: true, came: asCame,
    control: { kind: "part", say: value => keysOf((JSON.parse(String(value)) as readonly Pair[]).map(([key]) => key)) || t("settings.shortcuts.noKey") },
    read: settings => asText(own(settings)),
    change: value => settings => shortcutPatch(settings, id, value === asCame ? null : (JSON.parse(String(value)) as readonly Pair[]).map(([key, when]): OwnRule => ({ key, when: when === came.when ? null : when }))),
    words: "shortcut key keybinding hotkey", more: settings => keysOf(own(settings).map(({ key }) => key)),
  };
});
