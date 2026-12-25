import type { Setting } from "../table";

// About: the version, and updates (SETTINGS-ABOUT-01).
export const ABOUT: readonly Setting[] = [
  { id: "about.version", name: "settings.about.version", place: "first", control: { kind: "own" }, words: "release number about" },
  { id: "about.update", name: "settings.about.update", place: "first", control: { kind: "own" }, words: "upgrade new version check download install restart what is new" },
  { id: "about.report", name: "settings.about.report", about: "settings.about.report.about", place: "first", control: { kind: "own" }, words: "bug support help error problem" },
  { id: "about.classic", name: "settings.about.classic", about: "settings.about.classic.about", place: "first", control: { kind: "own" }, words: "old classic switch back" },
  { id: "about.health", name: "settings.about.health", place: "more", control: { kind: "own" }, words: "diagnostics log error status health" },
  { id: "about.licences", name: "settings.about.licences", about: "settings.about.licences.about", place: "more", control: { kind: "own" }, words: "license licence open source packages third party notices credits" },
];
