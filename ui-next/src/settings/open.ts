import { createStore } from "zustand/vanilla";
import { NARROW_NARROW } from "../shell/sizes";
import { feedback } from "../sidebar/actions";
import { readJson, sessionStore, writeNextJson } from "../storage/next-storage";
import { FIRST_SECTION, SECTIONS, sectionOf } from "./sections";

// The ways into Settings (SETTINGS-WINDOW-01): a way can name the setting it is about, which then shows marked with the keyboard in it.
// Step 3 builds the sections one after the other. A way into one that is still the classic UI's leads there, as before.

const isSection = (id: unknown): id is string => SECTIONS.some(section => section.id === id);

export interface OpenSettings {
  /** The section that shows; null in a narrow window while the rail stands alone. */
  readonly section: string | null;
  /** The setting to bring into view and mark. count tells two ways to one setting apart. */
  readonly go: (Way & { readonly count: number }) | null;
}
/** A way to a setting: with the keyboard in its control when focus is set, and in Projects at the place whose key is given. */
export interface Way {
  readonly setting: string;
  readonly focus: boolean;
  readonly place?: string | null;
}
export const settingsWindow = createStore<{ readonly open: OpenSettings | null }>(() => ({ open: null }));
let ways = 0;

/** The section open last in this window, else the one Settings begins with. */
export function lastSection(): string {
  const kept = readJson(sessionStore(), "trebell-next:settings") as { readonly section?: unknown } | null;
  return isSection(kept?.section) ? kept.section : FIRST_SECTION;
}
export function showSection(section: string | null, go: Way | null = null): void {
  if (isSection(section)) writeNextJson(sessionStore(), "settings", { section });
  settingsWindow.setState({ open: { section, go: go && { ...go, count: ++ways } } });
}

/** Opens the small dialog that leads to the classic UI. */
export const openClassic = (): void => feedback.setState({ dialog: { kind: "classic" } });

/** Opens Settings, at a setting when the way names one: else at the section open last, or in a narrow window, which has room for one of its two halves, at the rail. */
export function openSettings(setting?: string, place: string | null = null): void {
  if (setting === undefined) showSection(window.innerWidth <= NARROW_NARROW ? null : lastSection());
  else if (place !== null) showSection("projects", { setting, focus: true, place });
  else if (isSection(sectionOf(setting))) showSection(sectionOf(setting), { setting, focus: true });
  else openClassic();
}
export const closeSettings = (): void => settingsWindow.setState({ open: null });
