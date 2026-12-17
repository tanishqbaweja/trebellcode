// The window's commands that the M1 surfaces built so far run, with the classic's default keys (KEYS-TABLE-01, ui/src/keybindings.js:2-6,
// :43): New thread (newChat, Ctrl+N), the sidebar's Hide and show (sidebarToggle, Ctrl+B) and the composer's model picker (modelPicker,
// Mod+Shift+M). A key press runs a command when its modifiers are the key's exactly, no more and no fewer (KEYS-MATCH-01); a held key runs
// it once, and no key runs one while an input method composes. Every key has Ctrl or Cmd, so they run with the keyboard in a text field
// too, as in the classic, and a key typed with no Ctrl, Cmd or Alt is never compared with the table (PRIN-KEYS-01, PERF-P3). A key is the
// character typed, as the classic matches it (shortcutMatches, ui/src/keybindings.js:160-186), so a layout that puts its letters elsewhere
// (Dvorak, Colemak, AZERTY) runs the command of the letter it types; only a layout that types no Latin letter (Cyrillic, Greek) is matched
// by the key's place on the keyboard. A command whose surface the window does not run passes its key on, as if it had no rule. The
// person's own rules (keybindingRules, read as the classic reads them) and the rest of the table come with the keyboard's own item; until
// then each command has its default.

export type CommandId = "newChat" | "sidebarToggle" | "modelPicker";

/** Each command's key, in the classic's form ("Ctrl+N"; "Mod" is Ctrl, and Cmd on macOS). */
export const COMMAND_KEYS: Readonly<Record<CommandId, string>> = Object.freeze({ newChat: "Ctrl+N", sidebarToggle: "Ctrl+B", modelPicker: "Mod+Shift+M" });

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
  return modifiersMatch(parsed, press) && press.key.toLowerCase() === parsed.key.toLowerCase();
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

// The table's keys, read once.
const PARSED_KEYS: readonly (readonly [CommandId, ParsedKey])[] = (Object.keys(COMMAND_KEYS) as CommandId[]).flatMap(command => {
  const parsed = parseKey(COMMAND_KEYS[command]);
  return parsed ? [[command, parsed] as const] : [];
});

/**
 * The command a key press runs, or null: the first whose key is the character typed, and only when none is, the first whose letter has
 * the pressed key's place on a layout that types no Latin letter there.
 */
export function commandOf(press: KeyPress): CommandId | null {
  for (const [command, parsed] of PARSED_KEYS) if (keyTyped(parsed, press)) return command;
  for (const [command, parsed] of PARSED_KEYS) if (keyPlaced(parsed, press)) return command;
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
export const commandKey = (command: CommandId): string | null => {
  const key = COMMAND_KEYS[command];
  return key ? keyLabel(key, onMac()) : null;
};

/**
 * Runs the window's commands from the keyboard: a press of a command's key runs it, once however long the key is held, and the browser's
 * own use of the key is stopped (KEYS-MATCH-01). A press while an input method composes runs nothing, and a key typed with no Ctrl, Cmd
 * or Alt goes on to the page without a look at the table, every key of which holds one of them. run: what each command the window runs
 * does; the key of a command it does not run goes on to the page. Returns the way to stop.
 */
export function startCommands(run: Readonly<Partial<Record<CommandId, () => void>>>, target: Pick<Window, "addEventListener" | "removeEventListener"> = window): () => void {
  const pressed = (event: KeyboardEvent): void => {
    if (event.isComposing || event.defaultPrevented) return;
    if (!event.ctrlKey && !event.metaKey && !event.altKey) return;
    const command = commandOf(event);
    const runs = command === null ? undefined : run[command];
    if (runs === undefined) return;
    event.preventDefault();
    if (!event.repeat) runs();
  };
  target.addEventListener("keydown", pressed);
  return () => target.removeEventListener("keydown", pressed);
}
