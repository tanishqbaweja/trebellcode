import type { Mode } from "../../appearance/colours";
import { embedOf, fontPicks, ownPick, strengthOf, widthOf, withPick } from "../../appearance/look";
import { t, type StringId } from "../../strings/strings";
import type { Setting } from "../table";
import { nextUiOf } from "../values";
import { THEME_OF, themeWords } from "./themes";

// Appearance: the look of the window (SETTINGS-LOOK-01, SETTINGS-TYPE-01, SETTINGS-MOTION-01). What the settings come to on screen is worked
// out in ui-next/src/appearance/.

const theme = (mode: Mode, about: StringId, words: string): Setting => ({
  // Until the person picks one, what the classic UI shows on this computer counts, and its name is what Put back says.
  id: `look.${mode}`, name: THEME_OF[mode], about, place: "first", came: null, words,
  control: { kind: "part", say: (value, settings) => themeWords(value === null ? null : String(value), mode, settings) },
  read: settings => ownPick(settings, mode), change: value => settings => ({ nextUi: { themes: withPick(settings, mode, value === null ? null : String(value)) } }),
});
const MIDDLE = 50;
const WIDTHS = [{ value: "wide", name: "layout.width.wide" }, { value: "full", name: "layout.width.full" }] as const;

export const LOOK: readonly Setting[] = [
  {
    id: "look.mode", name: "settings.look.mode", about: "settings.look.mode.about", place: "first", came: "dark",
    control: { kind: "choice", options: [{ value: "dark", name: "settings.look.mode.dark" }, { value: "light", name: "settings.look.mode.light" }, { value: "system", name: "settings.look.mode.system" }] },
    read: ({ appearanceMode: mode }) => (mode === "light" || mode === "system" ? mode : "dark"), change: value => ({ appearanceMode: value }),
    words: "dark mode light mode night day system appearance",
  },
  theme("dark", "settings.look.dark.about", "theme colours palette midnight black"),
  theme("light", "settings.look.light.about", "theme colours palette white cool grey"),
  {
    id: "look.own", name: "settings.look.group.yours", about: "settings.look.own.about", place: "first", control: { kind: "own", wide: true },
    words: "custom theme VS Code import export background accent",
  },
  { id: "look.library", within: "look.own", name: "settings.look.library", place: "first", control: { kind: "own" }, words: "library download Open VSX" },
  {
    id: "look.fonts", name: "settings.look.fonts", about: "settings.look.fonts.about", place: "first", came: {}, control: { kind: "part", wide: true, say: () => t("settings.value.custom") },
    read: fontPicks, change: value => ({ nextUi: { fonts: Object.keys(value as object).length > 0 ? value : null } }),
    words: "font typeface text size larger smaller zoom",
  },
  {
    id: "look.width", name: "settings.look.width", about: "settings.look.width.about", place: "first", came: "reading", control: { kind: "choice", options: [{ value: "reading", name: "layout.width.reading" }, ...WIDTHS] },
    read: settings => widthOf(nextUiOf(settings)["conversationWidth"]), change: value => ({ nextUi: { conversationWidth: value === "reading" ? null : value } }),
    words: "column lane narrow wide tables",
  },
  {
    id: "look.spacing", name: "settings.look.spacing", about: "settings.look.spacing.about", place: "first", came: "comfortable",
    control: { kind: "choice", options: [{ value: "comfortable", name: "settings.look.spacing.comfortable" }, { value: "compact", name: "settings.look.spacing.compact" }] },
    read: settings => (nextUiOf(settings)["density"] === "compact" ? "compact" : "comfortable"), change: value => ({ nextUi: { density: value === "compact" ? value : null } }),
    words: "density compact dense rows",
  },
  {
    id: "look.contrast", name: "settings.look.contrast", about: "settings.look.contrast.about", place: "first", came: MIDDLE,
    control: { kind: "slider", min: 0, max: 100, step: 10, ends: ["settings.look.contrast.softer", "settings.look.contrast.stronger"],
      say: value => (value === MIDDLE ? { id: "settings.look.contrast.middle" } : { id: value < MIDDLE ? "settings.look.contrast.softerBy" : "settings.look.contrast.strongerBy", values: { percent: `${String(Math.abs(value - MIDDLE) * 2)}%` } }) },
    read: strengthOf, change: value => ({ nextUi: { contrast: value === MIDDLE ? null : value } }),
    words: "lines borders focus readable",
  },
  {
    id: "look.embeds", name: "settings.look.embeds", about: "settings.look.embeds.about", place: "more", came: "text", control: { kind: "choice", options: [{ value: "text", name: "settings.look.embeds.text" }, ...WIDTHS] },
    read: settings => embedOf(nextUiOf(settings)["embedWidth"]), change: value => ({ nextUi: { embedWidth: value === "text" ? null : value } }),
    words: "chart graph page picture",
  },
  {
    id: "look.panels", name: "settings.look.panels", about: "settings.look.panels.about", place: "more", came: 0,
    control: { kind: "slider", min: 0, max: 400, step: 25, say: value => (value === 0 ? { id: "settings.look.panels.atOnce" } : { id: "settings.look.panels.ms", values: { ms: value } }) },
    read: ({ panelAnimationMs: ms }) => Math.max(0, Math.min(400, Number(ms) || 0)), change: value => ({ panelAnimationMs: value }),
    words: "animation motion slide speed",
  },
  { id: "look.folder", name: "settings.look.folder", about: "settings.look.folder.about", place: "more", control: { kind: "own", wide: true }, words: "theme files JSON published themes" },
];
