import { shortcutSignature } from "../../../../ui/src/keybindings.js";
import { onMac, parseKey } from "../../keys/commands";
import type { KeyRule } from "../../keys/rules";
import type { Problem } from "../shortcuts/problems";
import { rulesNow } from "../shortcuts/table";
import type { Settings } from "../values";

// The key that takes a picture in any program is the system's (SETTINGS-DESKTOP-01), so it is stored as the desktop app writes one,
// "CommandOrControl+Shift+S". Everywhere else it reads as the app's own shortcuts do.

const ARROWS: Readonly<Record<string, string>> = { ArrowUp: "Up", ArrowDown: "Down", ArrowLeft: "Left", ArrowRight: "Right" };
const HELD: Readonly<Record<string, string>> = { Mod: "CommandOrControl", Ctrl: "Control" };
const BACK: Readonly<Record<string, string>> = {
  ...Object.fromEntries(Object.entries(ARROWS).map(([ours, theirs]) => [theirs.toLowerCase(), ours])),
  commandorcontrol: "Mod", cmdorctrl: "Mod", control: "Ctrl", super: "Cmd", command: "Cmd", meta: "Cmd", option: "Alt", return: "Enter", esc: "Escape",
};
/** A shortcut as the desktop app writes it, from the way the app does. */
export const acceleratorOf = (key: string, mac = onMac()): string =>
  key.split("+").map(part => HELD[part] ?? ARROWS[part] ?? (part === "Cmd" ? (mac ? "Command" : "Super") : part)).join("+");
/** And back. */
export const keyOf = (accelerator: string): string => accelerator.split("+").map(part => BACK[part.toLowerCase()] ?? part).join("+");

/** It is taken in every program, so it must not be a key that types or works there. */
export function pictureKeyProblem(key: string): Problem | null {
  const parsed = parseKey(key);
  const held = parsed !== null && (parsed.ctrl || parsed.meta || parsed.mod || parsed.alt), alone = parsed !== null && /^(?:f(?:[1-9]|1\d|2[0-4])|printscreen)$/i.test(parsed.key);
  return held || alone ? null : { id: "settings.desktop.pictureKey.needsHeld" };
}

/** The commands of Trebell Code that have this key too: it is the picture that takes it. */
export const sameKey = (settings: Settings, accelerator: string): readonly KeyRule[] => {
  const signature = shortcutSignature(keyOf(accelerator)) as string;
  return rulesNow(settings).filter(({ key }) => key !== "" && shortcutSignature(key) === signature);
};
