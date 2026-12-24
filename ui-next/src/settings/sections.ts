import type { StringId } from "../strings/strings";

// The sections of Settings (SETTINGS-WINDOW-01). Step 3 builds them one after the other: one that is not here yet is still the classic UI's.

export interface SectionPlace {
  readonly id: string;
  /** What the ids of its settings begin with, where that is not its own id. */
  readonly settings?: string;
  readonly heading: StringId;
  readonly name: StringId;
  readonly about: StringId;
}
/** The sections Settings has so far, in the rail's order. */
export const SECTIONS: readonly SectionPlace[] = [
  { id: "harnesses", heading: "settings.heading.agents", name: "settings.section.harnesses", about: "settings.section.harnesses.about" },
  { id: "models", heading: "settings.heading.agents", name: "settings.section.models", about: "settings.section.models.about" },
  { id: "git", heading: "settings.heading.agents", name: "settings.section.git", about: "settings.section.git.about" },
  { id: "access", heading: "settings.heading.agents", name: "settings.section.access", about: "settings.section.access.about" },
  { id: "general", heading: "settings.heading.app", name: "settings.section.general", about: "settings.section.general.about" },
  { id: "appearance", settings: "look", heading: "settings.heading.app", name: "settings.section.appearance", about: "settings.section.appearance.about" },
  { id: "shortcuts", heading: "settings.heading.app", name: "settings.section.shortcuts", about: "settings.section.shortcuts.about" },
  { id: "projects", heading: "settings.heading.work", name: "settings.section.projects", about: "settings.section.projects.about" },
  { id: "storage", heading: "settings.heading.work", name: "settings.section.storage", about: "settings.section.storage.about" },
];
/** What Settings shows the first time. */
export const FIRST_SECTION = "harnesses";
/** The list of what is not as it came, which the rail's foot opens in a section's place (SETTINGS-CHANGED-01). */
export const CHANGED = { id: "changed", name: "settings.changed", about: "settings.changed.about" } as const satisfies Omit<SectionPlace, "heading">;
/** The section a setting stands in. */
export function sectionOf(setting: string): string {
  const first = setting.slice(0, setting.indexOf("."));
  return SECTIONS.find(({ id, settings }) => (settings ?? id) === first)?.id ?? first;
}
