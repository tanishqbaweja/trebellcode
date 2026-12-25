import { useSyncExternalStore } from "react";
import { conditionNames, evaluateWhen, KEYBINDING_CONTEXTS, shortcutMatches } from "../../../ui/src/keybindings.js";
import { rulesOf } from "./rules";

// Share the classic's parser and defaults, but only bind commands whose surfaces exist here (KEYS-TABLE-01). Preparing the rules once
// when the settings arrive keeps plain typing in a field away from the table, including the validation of a person's conditions.
const COMMANDS = ["newChat", "commandPalette", "projectSearch", "sidebarToggle", "threadStop", "steerQueued", "threadSettle", "threadPin", "threadPrevious", "threadNext", "rightPanelToggle",
  "rightPanelClose", "rightPanelMaximize", "settings", "undoThreadAction", "modelPicker", "cycleAppearance"] as const;
export type CommandId = (typeof COMMANDS)[number];
/** Whether the new UI has what a command does. */
export const hasCommand = (id: string): boolean => (COMMANDS as readonly string[]).includes(id);
export type KeyContext = Readonly<Record<string, boolean>>;

interface ParsedKey {
  readonly ctrl: boolean;
  readonly meta: boolean;
  readonly mod: boolean;
  readonly shift: boolean;
  readonly alt: boolean;
  readonly key: string;
}

/** A key in the classic's form, read: its modifiers and its key, or null for one that cannot be read. */
export function parseKey(value: string): ParsedKey | null {
  const parts = value.split("+").map(part => part.trim()).filter(Boolean);
  const key = parts.pop();
  if (!key) return null;
  const held = { ctrl: false, meta: false, mod: false, shift: false, alt: false };
  for (const part of parts) {
    const name = part.toLowerCase();
    if (name === "ctrl" || name === "control") held.ctrl = true;
    else if (name === "cmd" || name === "command" || name === "meta") held.meta = true;
    else if (name === "mod") held.mod = true;
    else if (name === "shift") held.shift = true;
    else if (name === "alt" || name === "option") held.alt = true;
    else return null;
  }
  return { ...held, key };
}

/** The part of a key event the match reads. */
export interface KeyPress {
  readonly key: string;
  readonly code?: string;
  readonly ctrlKey: boolean;
  readonly metaKey: boolean;
  readonly shiftKey: boolean;
  readonly altKey: boolean;
}

// Whether a press's modifiers are the key's exactly: no more and no fewer, and Mod is Ctrl or Cmd, one of the two and never both.
function modifiersMatch(parsed: ParsedKey, press: KeyPress): boolean {
  if (parsed.mod) {
    if (press.ctrlKey === press.metaKey) return false;
  } else if (press.ctrlKey !== parsed.ctrl || press.metaKey !== parsed.meta) return false;
  return press.shiftKey === parsed.shift && press.altKey === parsed.alt;
}

const LATIN_LETTER = /^[a-z]$/i;

// Whether a press is the key by the character it types, with the key's modifiers exactly.
function keyTyped(parsed: ParsedKey, press: KeyPress): boolean {
  if (!modifiersMatch(parsed, press)) return false;
  return shortcutMatches({ key: press.key }, parsed.key);
}

// Whether a press is the key by its place on the keyboard: a letter's key pressed on a layout that types no Latin letter there (Cyrillic,
// Greek), at the place a US keyboard has that letter, with the key's modifiers exactly.
function keyPlaced(parsed: ParsedKey, press: KeyPress): boolean {
  if (LATIN_LETTER.test(press.key) || !LATIN_LETTER.test(parsed.key)) return false;
  return modifiersMatch(parsed, press) && press.code === `Key${parsed.key.toUpperCase()}`;
}

/**
 * Whether a key press is the key: the same modifiers exactly and the same character, or, on a layout that types no Latin letter there,
 * the letter's place on the keyboard. A Latin letter typed is matched by itself alone, so Dvorak's Ctrl+X, on a US B's place, stays cut.
 */
export function keyMatches(value: string, press: KeyPress): boolean {
  const parsed = parseKey(value);
  return parsed !== null && (keyTyped(parsed, press) || keyPlaced(parsed, press));
}

interface Rule {
  readonly command: CommandId;
  readonly key: string;
  readonly parsed: ParsedKey;
  readonly when: string;
}

/** A shortcut that stops on a modifier, such as Ctrl+Shift, has no key. */
const MODIFIER = /^(?:mod|ctrl|control|cmd|command|meta|shift|alt|option)$/i;

/**
 * Whether the app can tell when a rule holds. One whose condition cannot be read, or that names what the app does not know, runs nothing, or
 * "!Always" would hold everywhere. What is wrong with it is Settings' to say, with words the first load goes without (PERF-BUDGET-01).
 */
function readable(when: string): boolean {
  try {
    evaluateWhen(when, {});
  } catch {
    return false;
  }
  return conditionNames(when).every((name: string | undefined) => name !== undefined && KEYBINDING_CONTEXTS.includes(name));
}

function prepare(settings: object): Rule[] {
  const rules: Rule[] = [];
  for (const rule of rulesOf(settings as Readonly<Record<string, unknown>>)) {
    const command = COMMANDS.find(id => id === rule.command);
    const parsed = parseKey(rule.key);
    if (command && parsed && !MODIFIER.test(parsed.key) && readable(rule.when)) rules.push({ ...rule, command, parsed });
  }
  return rules.reverse();
}

let rules = prepare({});
let hasPlain = false;
const listeners = new Set<() => void>();
const watch = (changed: () => void) => {
  listeners.add(changed);
  return () => { listeners.delete(changed); };
};

export function setCommandRules(settings: object): void {
  rules = prepare(settings);
  hasPlain = rules.some(({ parsed: p }) => !p.ctrl && !p.meta && !p.mod && !p.alt);
  for (const changed of listeners) changed();
}

/** The last applicable rule wins. Match a Latin letter by what the key typed, using its place only on non-Latin layouts. */
export function commandOf(press: KeyPress, context: KeyContext = {}, enabled: (id: CommandId) => boolean = () => true): CommandId | null {
  for (const matches of [keyTyped, keyPlaced]) {
    for (const rule of rules) {
      if (matches(rule.parsed, press) && enabled(rule.command) && evaluateWhen(rule.when, context)) return rule.command;
    }
  }
  return null;
}

/** A key as the platform names it (KEYS-TABLE-01): Ctrl, Shift, Alt, and ⌘ for Mod and Cmd on macOS. */
export function keyLabel(value: string, mac: boolean): string {
  const parsed = parseKey(value);
  if (!parsed) return value;
  const names: string[] = [];
  if (parsed.ctrl) names.push("Ctrl");
  if (parsed.mod) names.push(mac ? "⌘" : "Ctrl");
  if (parsed.meta) names.push(mac ? "⌘" : "Meta");
  if (parsed.alt) names.push("Alt");
  if (parsed.shift) names.push("Shift");
  names.push(parsed.key.length === 1 ? parsed.key.toUpperCase() : parsed.key);
  return names.join("+");
}

/** Whether the page runs on macOS, where Mod reads ⌘. */
export const onMac = (): boolean => typeof navigator !== "undefined" && /Mac|iPhone|iPad/i.test(navigator.platform || navigator.userAgent || "");

/** The key that runs a command now, as the platform names it; null for a command with no key. */
export function useCommandKey(command: CommandId): string | null {
  const key = useSyncExternalStore(watch, () => rules.find(rule => rule.command === command)?.key, () => rules.find(rule => rule.command === command)?.key);
  return key ? keyLabel(key, onMac()) : null;
}

export function startCommands(
  run: Readonly<Partial<Record<CommandId, () => void>>>,
  target: Pick<Window, "addEventListener" | "removeEventListener"> = window,
  contextOf: (skipInField: boolean) => KeyContext | null = () => ({}),
): () => void {
  // Opening a thread focuses its composer. Only repeats of the same navigation key can follow it into that field.
  let held: { command: "threadPrevious" | "threadNext"; key: string } | null = null;
  const release = (): void => { held = null; };
  const pressed = (event: KeyboardEvent): void => {
    if (event.isComposing || event.defaultPrevented || event.keyCode === 229) return;
    const plain = !event.ctrlKey && !event.metaKey && !event.altKey;
    if (plain && !hasPlain) return;
    const navigating = event.repeat && held && held.key === (event.code || event.key);
    const context = contextOf(plain && !navigating);
    if (!context || (context.modalOpen && !context.paletteOpen)) return;
    if (!context.paletteOpen && navigating) {
      const command = commandOf(event, { ...context, textInputFocus: false }, id => id === held?.command);
      if (command) {
        event.preventDefault();
        run[command]?.();
      }
      return;
    }
    if (plain && context.textInputFocus) return;
    const command = commandOf(event, context, id => run[id] !== undefined && (!context.paletteOpen || id === "commandPalette"));
    if (command === null) return;
    if (command === "threadPrevious" || command === "threadNext") {
      if (context.textInputFocus || event.repeat) return;
      held = { command, key: event.code || event.key };
    }
    event.preventDefault();
    if (!event.repeat) run[command]?.();
  };
  target.addEventListener("keydown", pressed);
  target.addEventListener("keyup", release);
  target.addEventListener("blur", release);
  return () => {
    target.removeEventListener("keydown", pressed);
    target.removeEventListener("keyup", release);
    target.removeEventListener("blur", release);
  };
}
