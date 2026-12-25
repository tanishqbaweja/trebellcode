import type { ColourTheme, Mode, Tokens } from "../../appearance/colours";
import { themeColours } from "../../appearance/colours";
import type { StringId } from "../../strings/strings";

// The colours a theme can name (SETTINGS-LOOK-01), each by its token, with where a theme keeps it.

export interface ThemeColour {
  readonly role: string;
  readonly name: StringId;
  readonly read: (theme: ColourTheme) => string | undefined;
  /** The theme with the colour, or without one, so that it is worked out again. */
  readonly write: (theme: ColourTheme, colour: string | undefined) => ColourTheme;
}
const withColour = (colours: ColourTheme["colors"], key: string, colour: string | undefined): NonNullable<ColourTheme["colors"]> => {
  const { [key]: _, ...others } = colours ?? {};
  return colour === undefined ? others : { ...others, [key]: colour };
};
const among = (kept: "colors" | "roles", key: string) => (role: string, name: StringId): ThemeColour => ({ role, name, read: theme => theme[kept]?.[key], write: (theme, colour) => ({ ...theme, [kept]: withColour(theme[kept], key, colour) }) });
const named = (role: string, name: StringId): ThemeColour => among("roles", role)(role, name);

export const CANVAS: ThemeColour = { role: "canvas", name: "settings.look.edit.background", read: ({ canvas }) => canvas, write: (theme, colour) => ({ ...theme, canvas: colour ?? theme.canvas }) };
/** The two that make a theme. */
export const FIRST: readonly ThemeColour[] = [
  CANVAS,
  { role: "accent", name: "settings.look.edit.accent", read: ({ accent }) => accent, write: ({ accent: _, ...theme }, colour) => ({ ...theme, ...(colour === undefined ? {} : { accent: colour }) }) },
];
/** Those that are worked out unless they are named. */
export const MORE: readonly ThemeColour[] = [
  among("colors", "foreground")("text", "settings.look.edit.text"),
  named("text-2", "settings.look.edit.text2"),
  named("text-3", "settings.look.edit.text3"),
  named("sidebar", "settings.look.edit.sidebar"),
  named("card", "settings.look.edit.card"),
  named("raised", "settings.look.edit.raised"),
  named("code-bg", "settings.look.edit.codeBackground"),
  named("border", "settings.look.edit.border"),
  named("border-strong", "settings.look.edit.borderStrong"),
  among("colors", "warning")("needs", "settings.look.edit.needs"),
  among("colors", "error")("fail", "settings.look.edit.fail"),
  among("colors", "success")("add", "settings.look.edit.add"),
  named("del", "settings.look.edit.del"),
];
export const ALL: readonly ThemeColour[] = [...FIRST, ...MORE];

/** The colours a theme names that show as another one, so that they can be read, by their role. */
export function movedColours(theme: ColourTheme, mode: Mode, own: Tokens): Readonly<Record<string, string>> {
  const shown = themeColours(theme, mode, own);
  return Object.fromEntries(ALL.flatMap(({ role, read }) => (read(theme) !== undefined && read(theme)!.toLowerCase() !== shown[role]!.toLowerCase() ? [[role, shown[role]!]] : [])));
}

/** The field for what is seen in a token's colour: some tokens are made of another's. */
const FIELD_OF: Readonly<Record<string, string>> = { "user-bg": "raised", "primary-bg": "text", "primary-fg": "canvas", "accent-soft": "accent", "needs-soft": "needs", "focus-ring": "text-2" };
export const TOKENS: readonly string[] = [...ALL.map(({ role }) => role), ...Object.keys(FIELD_OF)];
export const fieldOf = (token: string): ThemeColour => ALL.find(({ role }) => role === (FIELD_OF[token] ?? token))!;
