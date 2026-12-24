import { conditionNames, evaluateWhen, KEY_NAME_FIXES, KEYBINDING_CONTEXTS, knownKey, MODIFIER_NAMES, nearestContext } from "../../../../ui/src/keybindings.js";
import type { StringId, StringValues } from "../../strings/strings";
import { keyLabel, onMac, type KeyPress } from "../../keys/commands";

// Why a shortcut or a condition cannot be used (SETTINGS-KEYS-01), and what would put it right. The matching itself is the classic's
// (ui/src/keybindings.js), so what is refused here is what runs nothing there.

export interface Problem {
  readonly id: StringId;
  readonly values?: StringValues;
}
/** What is wrong with a shortcut written as text, or null when it can work. */
export function keyProblem(value: string, mac = onMac()): Problem | null {
  const text = value.trim();
  if (text === "") return null;
  const parts = text.split("+").map(part => part.trim()), last = parts.pop()!, held = parts.filter(Boolean);
  const unknown = held.find(part => !MODIFIER_NAMES.has(part.toLowerCase()));
  if (unknown !== undefined) return { id: "settings.shortcuts.bad.held", values: { name: unknown } };
  if (last !== "" && !MODIFIER_NAMES.has(last.toLowerCase())) {
    const name = last.toLowerCase(), right = (KEY_NAME_FIXES as Readonly<Record<string, string>>)[name];
    if (knownKey(name)) return null;
    return right ? { id: "settings.shortcuts.bad.nameUse", values: { name: last, right } } : { id: "settings.shortcuts.bad.name", values: { name: last } };
  }
  const all = last === "" ? held : [...held, last];
  // "Ctrl++" ends on the sign that joins the keys, which no shortcut can hold.
  return text.endsWith("++") || text === "+" ? { id: "settings.shortcuts.bad.plus" } : { id: "settings.shortcuts.bad.unfinished", values: { keys: keyLabel(all.join("+"), mac) } };
}

const SIGNS = { and: "&&", or: "||", not: "!" } as const;
/** What is wrong with a condition, or null when it can be read and names only what there is. An empty one holds everywhere. */
export function whenProblem(expression: string): Problem | null {
  try {
    evaluateWhen(expression, {});
  } catch (error) {
    const { code, token, previous } = error as { readonly code?: string; readonly token?: string; readonly previous?: string };
    switch (code) {
      case "character": return { id: "settings.shortcuts.bad.sign", values: { sign: token!, ...SIGNS } };
      case "close": return { id: "settings.shortcuts.bad.close" };
      case "name": return token ? { id: "settings.shortcuts.bad.nameBefore", values: { sign: token } } : { id: "settings.shortcuts.bad.nameAfter", values: { sign: previous! } };
      default: return token === ")" ? { id: "settings.shortcuts.bad.extraBracket" } : { id: "settings.shortcuts.bad.place", values: { name: token ?? "", and: SIGNS.and, or: SIGNS.or } };
    }
  }
  const unknown = (conditionNames(expression) as readonly string[]).find(name => !KEYBINDING_CONTEXTS.includes(name));
  if (unknown === undefined) return null;
  if (unknown.toLowerCase() === "always") return { id: "settings.shortcuts.bad.always" };
  const right = nearestContext(unknown) as string | null;
  return right ? { id: "settings.shortcuts.bad.whenUse", values: { name: unknown, right } } : { id: "settings.shortcuts.bad.when", values: { name: unknown } };
}

const HELD = new Set(["Control", "Shift", "Alt", "Meta", "AltGraph", "CapsLock", "NumLock", "Fn", "FnLock", "Hyper", "Super", "OS"]);
const LATIN = /^[a-z]$/i;
export interface Pressed extends KeyPress {
  readonly getModifierState?: (name: string) => boolean;
}
/** What is held now, as the platform names it, for the chip while a key is recorded. */
export function heldKeys({ ctrlKey, metaKey, altKey, shiftKey }: KeyPress, mac = onMac()): string {
  return [ctrlKey && "Ctrl", metaKey && (mac ? "⌘" : "Meta"), altKey && "Alt", shiftKey && "Shift"].filter(Boolean).join("+");
}
/**
 * The shortcut a press stands for, as it is stored: Ctrl, or Command on macOS, as Mod, and a letter as itself, or by its place on a
 * keyboard that types no Latin letter there. Null while only held keys are down, and a problem for a press that can be no shortcut.
 */
export function shortcutOf(press: Pressed, mac = onMac()): string | Problem | null {
  const { key, code = "", ctrlKey, metaKey, altKey, shiftKey } = press;
  if (HELD.has(key) || key === "Dead" || key === "Process" || key === "Unidentified" || key === "") return null;
  if (press.getModifierState?.("AltGraph") === true && [...key].length === 1) return { id: "settings.shortcuts.bad.types", values: { sign: key } };
  if (key === "+") return { id: "settings.shortcuts.bad.plus" };
  const placed = [...key].length === 1 && !LATIN.test(key) && /^Key[A-Z]$/.test(code) ? code.slice(3) : null;
  const name = placed ?? (key === " " ? "Space" : LATIN.test(key) ? key.toUpperCase() : key), both = ctrlKey && metaKey;
  const mod = mac ? metaKey : ctrlKey, other = mac ? ctrlKey : metaKey;
  return [...(both ? ["Ctrl", "Cmd"] : [mod && "Mod", other && (mac ? "Ctrl" : "Cmd")]), altKey && "Alt", shiftKey && "Shift", name].filter(Boolean).join("+");
}
