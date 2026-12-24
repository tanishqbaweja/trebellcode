// The colours a theme shows in (SETTINGS-LOOK-01): what it names, brought to where its mode can show it, and the rest worked out from its
// background and its text. Every text reads: a colour that falls short moves toward white in dark mode, or black in light mode, only as far as
// it takes. The look's own values, which stand in the tokens file alone, are handed in.

export type Mode = "dark" | "light";
/** The look's tokens by their names without the dashes before them. */
export type Tokens = Readonly<Record<string, string>>;
export interface ColourTheme {
  readonly id: string;
  readonly name: string;
  readonly appearance: Mode;
  readonly canvas: string;
  readonly accent?: string;
  readonly colors?: Readonly<Record<string, string | undefined>>;
  readonly roles?: Readonly<Record<string, string | undefined>>;
  readonly code?: Readonly<Record<string, string | undefined>>;
  readonly from?: { readonly library: string; readonly id: string; readonly version: string; readonly licence: string | null; /** The person changed it since it was added. */ readonly edited?: boolean };
}

const channels = (hex: string): readonly number[] => [1, 3, 5].map(at => parseInt(hex.slice(at, at + 2), 16));
/** So much of the second colour mixed into the first. */
export function mix(first: string, second: string, share: number): string {
  const other = channels(second);
  return "#" + channels(first).map((value, at) => Math.round(value * (1 - share) + other[at]! * share).toString(16).padStart(2, "0")).join("");
}
export function luminance(hex: string): number {
  const [red, green, blue] = channels(hex).map(value => {
    const share = value / 255;
    return share <= 0.03928 ? share / 12.92 : ((share + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * red! + 0.7152 * green! + 0.0722 * blue!;
}
export function contrast(first: string, second: string): number {
  const one = luminance(first) + 0.05, two = luminance(second) + 0.05;
  return one > two ? one / two : two / one;
}
/** Text on a fill the person picked: white, or black where white cannot be read on it. */
export const inkOn = (fill: string): string => (contrast("#ffffff", fill) >= 4.5 ? "#ffffff" : "#000000");

/** The smallest step toward a colour that passes. That colour itself has to. */
function toward(colour: string, target: string, passes: (colour: string) => boolean): string {
  if (passes(colour)) return colour;
  let short = 0, far = 1;
  for (let step = 0; step < 16; step++) {
    const middle = (short + far) / 2;
    if (passes(mix(colour, target, middle))) far = middle;
    else short = middle;
  }
  return mix(colour, target, far);
}
const readable = (colour: string, mode: Mode, on: readonly string[], least: number): string =>
  toward(colour, mode === "dark" ? "#ffffff" : "#000000", each => on.every(surface => contrast(each, surface) >= least));

/** How much of the text is mixed into the background for each colour a theme does not name. */
const SHARES: Readonly<Record<Mode, Readonly<Record<string, number>>>> = {
  dark: { "text-2": 0.75, "text-3": 0.55, sidebar: 0.02, card: 0.04, raised: 0.08, "code-bg": 0.06, border: 0.11, "border-strong": 0.18 },
  light: { "text-2": 0.79, "text-3": 0.66, sidebar: 0.03, card: 0, raised: 0.08, "code-bg": 0.04, border: 0.12, "border-strong": 0.22 },
};
/** What text stands on: the darkest a surface may be in light mode, and the lightest in dark mode, for black or white to reach 7:1 with room. */
const SURFACE = { dark: 0.08, light: 0.36 } as const;
/** How strong a soft colour is, as in the look. */
const SOFT = { dark: { accent: 0.14, needs: 0.12 }, light: { accent: 0.1, needs: 0.1 } } as const;
const soft = (hex: string, share: number): string => `rgba(${channels(hex).join(", ")}, ${String(share)})`;

/** Every colour of a theme in a mode, by its token. own: the look's own colours in that mode. */
export function themeColours(theme: ColourTheme, mode: Mode, own: Tokens): Tokens {
  const dark = mode === "dark", meant = theme.appearance === mode, roles = theme.roles ?? {}, colors = theme.colors ?? {};
  // A background made for the other mode becomes one of this mode.
  const canvas = dark ? toward(theme.canvas, "#000000", colour => luminance(colour) <= (meant ? 0.04 : 0.02)) : luminance(theme.canvas) < 0.45 ? mix(theme.canvas, "#ffffff", 0.9) : theme.canvas;
  const first = readable(colors["foreground"] ?? own["text"]!, mode, [canvas], 7);
  const worked = (role: string): string => mix(canvas, first, SHARES[mode][role]!);
  // Surfaces and lines are only taken from a theme made for this mode, and never so light or so dark that text could not be read on them.
  const surface = (role: string): string => {
    const named = meant ? roles[role] : undefined;
    if (named === undefined) return role === "card" && !dark ? "#ffffff" : worked(role);
    return dark ? toward(named, "#000000", colour => luminance(colour) <= SURFACE.dark) : toward(named, "#ffffff", colour => luminance(colour) >= SURFACE.light);
  };
  const line = (role: string): string => (meant ? roles[role] : undefined) ?? worked(role);
  const sidebar = surface("sidebar"), card = surface("card"), raised = surface("raised"), code = surface("code-bg"), on = [canvas, sidebar, card];
  const text = readable(first, mode, on, 7);
  const second = readable(roles["text-2"] ?? mix(canvas, text, SHARES[mode]["text-2"]!), mode, [...on, raised], 4.5);
  const state = (named: string | undefined, token: string): string => readable(named ?? own[token]!, mode, on, 4.5);
  const accent = state(theme.accent, "accent"), needs = state(colors["warning"], "needs"), fail = state(colors["error"], "fail");
  return {
    canvas, sidebar, card, raised, "code-bg": code, "user-bg": raised, border: line("border"), "border-strong": line("border-strong"),
    text, "text-2": second, "text-3": readable(roles["text-3"] ?? mix(canvas, text, SHARES[mode]["text-3"]!), mode, [...on, raised], 4.5), "focus-ring": second,
    "primary-bg": text, "primary-fg": canvas, accent, "accent-soft": soft(accent, SOFT[mode].accent), needs, "needs-soft": soft(needs, SOFT[mode].needs),
    fail, add: state(colors["success"], "add"), del: roles["del"] === undefined ? fail : state(roles["del"], "del"),
    ...Object.fromEntries(["term-blue", "term-magenta", "term-cyan"].map(name => [name, readable(own[name]!, mode, [code], 4.5)])),
  };
}

/** Lines, rows and the mark of the keyboard's place made softer or stronger, from 0 to 100, 50 being as they are. */
export function withContrast(colours: Tokens, strength: number, mode: Mode): Tokens {
  if (strength === 50) return colours;
  const canvas = colours["canvas"]!, text = colours["text"]!, on = [canvas, colours["sidebar"]!, colours["card"]!];
  const far = Math.abs(strength - 50) / 50, change = (colour: string): string => (strength > 50 ? mix(colour, text, 0.35 * far) : mix(colour, canvas, 0.6 * far));
  const rows = ["border", "border-strong", "raised", "user-bg"].map(name => [name, change(colours[name]!)] as const);
  const raised = Object.fromEntries(rows)["raised"]!;
  const more = ["text-2", "text-3"].map(name => [name, readable(colours[name]!, mode, [...on, raised], 4.5)] as const);
  return { ...colours, ...Object.fromEntries(rows), ...Object.fromEntries(more), "focus-ring": readable(change(colours["focus-ring"]!), mode, on, 3) };
}
