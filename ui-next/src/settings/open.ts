import { createStore } from "zustand/vanilla";
import { NARROW_NARROW } from "../shell/sizes";
import { feedback } from "../sidebar/actions";
import { readJson, sessionStore, writeNextJson } from "../storage/next-storage";
import { SECTIONS, sectionOf } from "./sections";

// The ways into Settings (SETTINGS-WINDOW-01): a way can name the setting it is about, which then shows marked with the keyboard in it.
// Step 3 builds the sections one after the other. A way into one that is still the classic UI's leads there, as before.

const isSection = (id: unknown): id is string => SECTIONS.some(section => section.id === id);

export interface OpenSettings {
  /** The section that shows; null in a narrow window while the rail stands alone. */
  readonly section: string | null;
  /** The setting to bring into view and mark, with the keyboard in its control when focus is set. count tells two ways to one setting apart. */
  readonly go: { readonly setting: string; readonly focus: boolean; readonly count: number } | null;
}
export const settingsWindow = createStore<{ readonly open: OpenSettings | null }>(() => ({ open: null }));
let ways = 0;

/** The section open last in this window, else the first. */
export function lastSection(): string {
  const kept = readJson(sessionStore(), "trebell-next:settings") as { readonly section?: unknown } | null;
  return isSection(kept?.section) ? kept.section : SECTIONS[0]!.id;
}
export function showSection(section: string | null, go: { readonly setting: string; readonly focus: boolean } | null = null): void {
  if (section !== null) writeNextJson(sessionStore(), "settings", { section });
  settingsWindow.setState({ open: { section, go: go && { ...go, count: ++ways } } });
}

/** Opens the small dialog that leads to the classic UI. */
export const openClassic = (): void => feedback.setState({ dialog: { kind: "classic" } });

/** Opens Settings, at a setting when the way names one: else at the section open last, or in a narrow window, which has room for one of its two halves, at the rail. */
export function openSettings(setting?: string): void {
  if (setting === undefined) showSection(window.innerWidth <= NARROW_NARROW ? null : lastSection());
  else if (isSection(sectionOf(setting))) showSection(sectionOf(setting), { setting, focus: true });
  else openClassic();
}
export const closeSettings = (): void => settingsWindow.setState({ open: null });
