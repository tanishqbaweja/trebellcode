import { KEYBINDING_COMMANDS } from "../../../ui/src/keybindings.js";

// The person's shortcuts as rules (KEYS-TABLE-01, SETTINGS-KEYS-01). The classic UI reads one rule for each command; here a command runs on
// every key its rules give, all of them at the command's place in the table, so which of two commands wins a key is as it is there.

export interface KeyRule {
  readonly command: string;
  readonly key: string;
  readonly when: string;
}
interface Saved {
  readonly command?: unknown;
  readonly key?: unknown;
  readonly when?: unknown;
}
const ACTION = /^script\.[a-z0-9][a-z0-9-]{0,63}\.run$/i;
export const savedRules = (settings: Readonly<Record<string, unknown>>): readonly Saved[] => (Array.isArray(settings["keybindingRules"]) ? (settings["keybindingRules"] as readonly unknown[]).filter((rule): rule is Saved => typeof rule === "object" && rule !== null) : []);

export function rulesOf(settings: Readonly<Record<string, unknown>>): readonly KeyRule[] {
  const own = new Map<string, Saved[]>(), older = (settings["keyboardShortcuts"] ?? {}) as Readonly<Record<string, unknown>>;
  for (const rule of savedRules(settings)) own.set(String(rule.command ?? ""), [...(own.get(String(rule.command ?? "")) ?? []), rule]);
  const text = (value: unknown): string => String(value).trim();
  const known = (KEYBINDING_COMMANDS as readonly { readonly id: string; readonly defaultKey: string; readonly defaultWhen: string }[]).flatMap(({ id, defaultKey, defaultWhen }) =>
    (own.get(id) ?? [{}]).map(rule => ({ command: id, key: text(rule.key ?? older[id === "commandPalette" ? "search" : id] ?? defaultKey), when: text(rule.when ?? defaultWhen) })));
  const actions = [...own].filter(([command]) => ACTION.test(command)).flatMap(([command, rules]) => rules.map(rule => ({ command, key: text(rule.key ?? ""), when: text(rule.when || "projectOpen && !modalOpen") })));
  return [...known, ...actions];
}
