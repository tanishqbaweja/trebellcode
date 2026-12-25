import { createStore } from "zustand/vanilla";
import { readJson, sessionStore, writeNextJson } from "../storage/next-storage";
import { FIRST_SECTION, SECTIONS } from "./sections";

// What the window of Settings shows (SETTINGS-WINDOW-01), and what is half filled in it. The ways into it are open.ts's.

export const isSection = (id: unknown): id is string => SECTIONS.some(section => section.id === id);

export interface OpenSettings {
  /** The section that shows; null in a narrow window while the rail stands alone. */
  readonly section: string | null;
  /** The setting to bring into view and mark. count tells two ways to one setting apart. */
  readonly go: (Way & { readonly count: number }) | null;
  /** While a theme is made Settings steps aside (SETTINGS-THEMES-01): what Escape does then. */
  readonly aside?: () => void;
}
/** A way to a setting: with the keyboard in its control when focus is set, in Projects at the place whose key is given, and among the keys at the provider named. */
export interface Way {
  readonly setting: string;
  readonly focus: boolean;
  readonly place?: string | null;
  readonly provider?: string | null;
}
export const settingsWindow = createStore<{
  readonly open: OpenSettings | null;
  /** Settings is asked to close while a form in it is half filled: what goes on once the person leaves it. */
  readonly leaving: (() => void) | null;
}>(() => ({ open: null, leaving: null }));
/** The forms with a Save button that are half filled, each with the way back to it. */
export const halfFilled = new Map<string, () => Way>();
let ways = 0;

/** The section open last in this window, else the one Settings begins with. */
export function lastSection(): string {
  const kept = readJson(sessionStore(), "trebell-next:settings") as { readonly section?: unknown } | null;
  return isSection(kept?.section) ? kept.section : FIRST_SECTION;
}
export function showSection(section: string | null, go: Way | null = null): void {
  if (isSection(section)) writeNextJson(sessionStore(), "settings", { section });
  settingsWindow.setState({ open: { section, go: go && { ...go, count: ++ways } }, leaving: null });
}
/** Settings becomes a card at the window's edge, and the view behind it shows. escape: what Escape does there. */
export const stepAside = (escape: () => void): void => settingsWindow.setState(({ open }) => ({ open: open && { ...open, aside: escape } }));
/** Closes Settings and goes on with next. With a form half filled it asks before. */
export function closeSettings(next: () => void = () => {}): void {
  if (halfFilled.size > 0) return settingsWindow.setState({ leaving: next });
  settingsWindow.setState({ open: null, leaving: null });
  next();
}
