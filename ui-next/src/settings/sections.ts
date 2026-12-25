import { inDesktop } from "../shell/desktop";
import type { StringId } from "../strings/strings";
import { LABS } from "./labs/table";

// The sections of Settings (SETTINGS-WINDOW-01). Step 3 builds them one after the other: one that is not here yet is still the classic UI's.

export interface SectionPlace {
  readonly id: string;
  /** What the ids of its settings begin with, where that is not its own id. */
  readonly settings?: string;
  /** The small heading it stands under in the rail, or null for one that stands apart at its end. */
  readonly heading: StringId | null;
  readonly name: StringId;
  readonly about: StringId;
  /** Whether only the desktop app has it. */
  readonly desktop?: true;
}
/** Every section there is so far, in the rail's order. */
export const EVERY_SECTION: readonly SectionPlace[] = [
  { id: "harnesses", heading: "settings.heading.agents", name: "settings.section.harnesses", about: "settings.section.harnesses.about" },
  { id: "models", heading: "settings.heading.agents", name: "settings.section.models", about: "settings.section.models.about" },
  { id: "connections", heading: "settings.heading.agents", name: "settings.section.connections", about: "settings.section.connections.about" },
  { id: "git", heading: "settings.heading.agents", name: "settings.section.git", about: "settings.section.git.about" },
  { id: "access", heading: "settings.heading.agents", name: "settings.section.access", about: "settings.section.access.about" },
  { id: "general", heading: "settings.heading.app", name: "settings.section.general", about: "settings.section.general.about" },
  { id: "appearance", settings: "look", heading: "settings.heading.app", name: "settings.section.appearance", about: "settings.section.appearance.about" },
  { id: "notifications", settings: "alerts", heading: "settings.heading.app", name: "settings.section.notifications", about: "settings.section.notifications.about", desktop: true },
  { id: "shortcuts", heading: "settings.heading.app", name: "settings.section.shortcuts", about: "settings.section.shortcuts.about" },
  { id: "desktop", heading: "settings.heading.app", name: "settings.section.desktop", about: "settings.section.desktop.about", desktop: true },
  { id: "projects", heading: "settings.heading.work", name: "settings.section.projects", about: "settings.section.projects.about" },
  { id: "storage", heading: "settings.heading.work", name: "settings.section.storage", about: "settings.section.storage.about" },
  { id: "labs", heading: null, name: "settings.section.labs", about: "settings.section.labs.about" },
  { id: "about", heading: null, name: "settings.section.about", about: "settings.section.about.about" },
];
/** Those a window has: some only in the desktop app, and Labs only while something is being tested. */
export const sectionsWith = (labs: readonly unknown[]): readonly SectionPlace[] => EVERY_SECTION.filter(({ id, desktop }) => (!desktop || inDesktop()) && (id !== "labs" || labs.length > 0));
export const SECTIONS = sectionsWith(LABS);
/** What Settings shows the first time. */
export const FIRST_SECTION = "harnesses";
/** The list of what is not as it came, which the rail's foot opens in a section's place (SETTINGS-CHANGED-01). */
export const CHANGED = { id: "changed", name: "settings.changed", about: "settings.changed.about" } as const satisfies Omit<SectionPlace, "heading">;
/** The section a setting stands in. */
export function sectionOf(setting: string): string {
  const first = setting.slice(0, setting.indexOf("."));
  return EVERY_SECTION.find(({ id, settings }) => (settings ?? id) === first)?.id ?? first;
}
