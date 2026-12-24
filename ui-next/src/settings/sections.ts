import type { StringId } from "../strings/strings";

// The sections of Settings (SETTINGS-WINDOW-01). Step 3 builds them one after the other: one that is not here yet is still the classic UI's.

export interface SectionPlace {
  readonly id: string;
  readonly heading: StringId;
  readonly name: StringId;
  readonly about: StringId;
}
/** The sections Settings has so far, in the rail's order. */
export const SECTIONS: readonly SectionPlace[] = [
  { id: "general", heading: "settings.heading.app", name: "settings.section.general", about: "settings.section.general.about" },
];
export const sectionOf = (setting: string): string => setting.slice(0, setting.indexOf("."));
