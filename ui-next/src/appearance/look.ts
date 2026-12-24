import { themeOf } from "../../../src/theme-reading.mjs";
import { contrast, themeColours, withContrast, type ColourTheme, type Mode, type Tokens } from "./colours";
import type { KeptLook, KeptTheme } from "./appearance";

// The person's look (SETTINGS-LOOK-01, SETTINGS-TYPE-01): from what the settings say to the tokens that differ from the look's own. It loads
// once somebody has a look of their own, and what it works out is kept (appearance.ts), so the next start needs none of it.

export type Settings = Readonly<Record<string, unknown>>;
const record = (value: unknown): Settings => (value !== null && typeof value === "object" && !Array.isArray(value) ? (value as Settings) : {});

/** Trebell Code's own themes beside Trebell itself, whose colours are the tokens file's. In light mode the two are Cool grey and White. */
const OWN: Readonly<Record<string, Readonly<Record<Mode, { readonly canvas: string; readonly text?: string }>>>> = {
  midnight: { dark: { canvas: "#06070d", text: "#e9eaf0" }, light: { canvas: "#f3f5fa", text: "#16181f" } },
  black: { dark: { canvas: "#000000" }, light: { canvas: "#ffffff", text: "#0b0b0e" } },
};
export const OWN_THEMES = ["trebell", "midnight", "black"] as const;
const isOwn = (id: string): boolean => (OWN_THEMES as readonly string[]).includes(id);

/** One of the look's own themes as a theme like any other, or null for Trebell. */
export const ownTheme = (id: string, mode: Mode): ColourTheme | null => {
  const theme = OWN[id]?.[mode];
  return theme ? { id, name: id, appearance: mode, canvas: theme.canvas, colors: { foreground: theme.text } } : null;
};

/** The person's own pick for a mode, or null until there is one. */
export function ownPick(settings: Settings, mode: Mode): string | null {
  const picked = record(record(settings["nextUi"])["themes"])[mode];
  return typeof picked === "string" && picked !== "" ? picked : null;
}
/** The picks with one of them changed, or null for none left. */
export function withPick(settings: Settings, mode: Mode, pick: string | null): Settings | null {
  const { [mode]: _, ...others } = record(record(settings["nextUi"])["themes"]), picks = pick === null ? others : { ...others, [mode]: pick };
  return Object.keys(picks).length > 0 ? picks : null;
}
/** What the settings name for a mode: the person's pick here, else what the classic UI shows on this computer. */
export const pickOf = (settings: Settings, mode: Mode): string => ownPick(settings, mode) ?? classicPick(settings);
export function classicPick(settings: Settings): string {
  const followed = record(settings["environmentThemeSelections"])["local"];
  if (typeof followed === "string" && followed !== "") return `folder:${followed}`;
  const own = settings["appearance"];
  return typeof own !== "string" || own === "dark" || own === "system" || own === "" ? "trebell" : own;
}

/** The person's themes, as Trebell Code keeps them. One that names no background is none. */
export function themesOf(list: unknown): readonly ColourTheme[] {
  return (Array.isArray(list) ? list : []).flatMap(item => {
    try {
      return [themeOf(item, { id: String(record(item)["id"] ?? "") }) as ColourTheme];
    } catch {
      return [];
    }
  });
}
/** The theme a pick stands for: null for Trebell's own colours, undefined for one that is not there. folder: the themes folder's, once read. */
export function themeFor(pick: string, mode: Mode, own: readonly ColourTheme[], folder: readonly ColourTheme[]): ColourTheme | null | undefined {
  if (isOwn(pick)) return ownTheme(pick, mode);
  return pick.startsWith("folder:") ? folder.find(({ id }) => id === pick.slice("folder:".length)) : own.find(({ id }) => id === pick);
}

export const FONTS = {
  interface: { face: "font-ui", size: "fs-ui", came: 13.5, least: 11, most: 20 },
  conversation: { face: "font-conv", size: "fs-conv", came: 15, least: 12, most: 24 },
  code: { face: "font-mono", size: "fs-code", came: 13, least: 10, most: 22 },
} as const;
export type FontUse = keyof typeof FONTS;
export type FontPick = { readonly family?: string; readonly size?: number };
export function fontsOf(settings: Settings): Readonly<Record<FontUse, FontPick>> {
  const kept = record(record(settings["nextUi"])["fonts"]);
  const pick = (use: FontUse): FontPick => {
    const { family, size } = record(kept[use]), { least, most } = FONTS[use];
    return { ...(typeof family === "string" && family.trim() !== "" ? { family } : {}), ...(typeof size === "number" && Number.isFinite(size) ? { size: Math.max(least, Math.min(most, size)) } : {}) };
  };
  return { interface: pick("interface"), conversation: pick("conversation"), code: pick("code") };
}
/** The fonts and sizes that are not the look's, by where they show. */
export type FontPicks = Readonly<Partial<Record<FontUse, FontPick>>>;
export function fontPicks(settings: Settings): FontPicks {
  const picks = Object.entries(fontsOf(settings)).map(([use, { family, size }]) => [use, { ...(family === undefined ? {} : { family }), ...(size === undefined || size === FONTS[use as FontUse].came ? {} : { size }) }] as const);
  return Object.fromEntries(picks.filter(([, pick]) => Object.keys(pick).length > 0));
}
const half = (pixels: number): string => `${String(Math.round(pixels * 2) / 2)}px`;
export const WIDTHS = { reading: null, wide: "60rem", full: "100%" } as const;
export type Width = keyof typeof WIDTHS;
export const widthOf = (value: unknown): Width => (value === "wide" || value === "full" ? value : "reading");
/** How wide pages and charts in a reply are: as the text, or as the widths of the conversation. */
export const embedOf = (value: unknown): "text" | "wide" | "full" => (value === "wide" || value === "full" ? value : "text");
/** A page or a chart can stand wider than its text. Full is the main column's width, which the page's styles take the margins from. */
const EMBEDS = { text: null, wide: WIDTHS.wide, full: "100cqw" } as const;

/** The tokens for faces, sizes and widths that differ from the look's. face: a font's own fallbacks, from the tokens file. */
export function typeTokens(settings: Settings, own: Tokens): Tokens {
  const fonts = fontsOf(settings), next = record(settings["nextUi"]), tokens: Record<string, string> = {}, tight = next["density"] === "compact";
  for (const use of Object.keys(FONTS) as FontUse[]) {
    const { family, size } = fonts[use], { face, size: token, came } = FONTS[use];
    if (family !== undefined) tokens[face] = `${JSON.stringify(family)}, ${own[face]!}`;
    if (size !== undefined && size !== came) tokens[token] = half(size);
  }
  const ui = fonts.interface.size ?? FONTS.interface.came;
  if (ui !== FONTS.interface.came) {
    // The look's other sizes go along, and a row is never lower than its line of text.
    for (const [token, came] of [["fs-small", 12], ["fs-brand", 15], ["fs-title", 22]] as const) tokens[token] = half((came * ui) / FONTS.interface.came);
    const line = Math.ceil(ui * 1.45);
    if (line > (tight ? 28 : 32)) tokens["row-h"] = `${String(line)}px`;
    if (line > (tight ? 24 : 28)) tokens["sidebar-heading-h"] = `${String(line)}px`;
  }
  const code = fonts.code.size ?? FONTS.code.came, prose = fonts.conversation.size ?? FONTS.conversation.came;
  if (tokens["fs-code"] !== undefined || tokens["fs-conv"] !== undefined) tokens["code-scale"] = String(Math.round((code / prose) * 1000) / 1000);
  const width = WIDTHS[widthOf(next["conversationWidth"])], embed = EMBEDS[embedOf(next["embedWidth"])];
  if (width !== null) tokens["conv-w"] = width;
  const opens = Number(settings["panelAnimationMs"]);
  if (opens > 0) tokens["panel-animation-ms"] = `${String(Math.min(400, Math.round(opens)))}ms`;
  if (embed !== null) tokens["embed-w"] = embed;
  return tokens;
}
export function strengthOf(settings: Settings): number {
  const kept = record(settings["nextUi"])["contrast"];
  return typeof kept === "number" && Number.isFinite(kept) ? Math.max(0, Math.min(100, kept)) : 50;
}

const differing = (tokens: Tokens, own: Tokens): Tokens => Object.fromEntries(Object.entries(tokens).filter(([name, value]) => value.toLowerCase() !== own[name]?.toLowerCase()));

/** The tokens of a theme in a mode that differ from the look's own. */
export function tokensOf(theme: ColourTheme | null, mode: Mode, own: Tokens, strength = 50): Tokens {
  return differing(withContrast(theme ? themeColours(theme, mode, own) : own, strength, mode), own);
}

/** The whole look the settings ask for. own: the tokens file's values in each mode. before: the look kept so far, which knows the name of a theme that is gone. */
export function workOut(settings: Settings, folder: readonly ColourTheme[] | null, own: Readonly<Record<Mode, Tokens>>, before: KeptLook): Omit<KeptLook, "mode"> {
  const mine = themesOf(settings["customThemes"]), strength = strengthOf(settings);
  const theme = (mode: Mode): KeptTheme => {
    const pick = pickOf(settings, mode), found = themeFor(pick, mode, mine, folder ?? []), kept = before[mode];
    // The folder is read once Appearance opens. Until then a theme of it shows as it was worked out last.
    if (found === undefined && pick.startsWith("folder:") && folder === null && kept?.theme === pick) return kept;
    return { theme: pick, tokens: tokensOf(found ?? null, mode, own[mode], strength), ...(found === undefined ? { gone: kept?.theme === pick ? (kept.gone ?? kept.name ?? pick) : pick } : isOwn(pick) ? {} : { name: found!.name }) };
  };
  return { dark: theme("dark"), light: theme("light"), type: typeTokens(settings, own.dark), density: record(settings["nextUi"])["density"] === "compact" ? "compact" : "comfortable", width: widthOf(record(settings["nextUi"])["conversationWidth"]) };
}

/** Which text of a look falls under its number, for the contrast check: none does. */
export function unreadable(colours: Tokens): readonly string[] {
  const on = ["canvas", "sidebar", "card"], under = (names: readonly string[], least: number): readonly string[] =>
    names.flatMap(name => on.filter(surface => contrast(colours[name]!, colours[surface]!) < least - 0.005).map(surface => `${name} on ${surface}`));
  return [...under(["text"], 7), ...under(["text-2", "text-3", "accent", "needs", "fail", "add", "del"], 4.5), ...under(["focus-ring"], 3)];
}
