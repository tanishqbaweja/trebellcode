import { nextUiOf, settingsValues, type Settings } from "../settings/values";
import { localStore, nextKey, readJson, writeNextJson, type StorageLike } from "../storage/next-storage";
import type { Tokens } from "./colours";

// The person's look (SETTINGS-LOOK-01, SETTINGS-TYPE-01) on the root element: the mode (system, light or dark) as data-theme, which the tokens'
// colours follow, and over them the colours, faces and sizes that differ from the look's own, as tokens of the element itself. They are worked
// out once somebody picks something of their own (look.ts, loaded then) and kept in the new UI's own key, so that the page's first script
// (ui-next/index.html) has the first frame in the person's look before the stylesheets load. The classic's key (trebell-appearance-v1) only
// seeds the mode, once, while the new UI has none, and is never written (WIRE-COEXIST-01).

export type AppearanceMode = "system" | "light" | "dark";
export type ResolvedTheme = "light" | "dark";
export interface KeptTheme {
  /** The pick it stands for. */
  readonly theme: string;
  readonly tokens: Tokens;
  readonly name?: string;
  /** The name of the picked theme while that is not there, and Trebell shows. */
  readonly gone?: string;
}
/** The look as it is kept: what each mode shows over the look's own colours, and the faces, sizes and widths of both. */
export interface KeptLook {
  readonly mode: AppearanceMode;
  /** What of the settings it was worked out from. */
  readonly of?: string;
  readonly dark?: KeptTheme;
  readonly light?: KeptTheme;
  readonly type?: Tokens;
  readonly density?: "comfortable" | "compact";
  readonly width?: "reading" | "wide" | "full";
}

export const CLASSIC_APPEARANCE_KEY = "trebell-appearance-v1";

const isMode = (value: unknown): value is AppearanceMode => value === "system" || value === "light" || value === "dark";
const asObject = (value: unknown): Record<string, unknown> | null =>
  value !== null && typeof value === "object" ? (value as Record<string, unknown>) : null;

/** The look kept in the new UI's own key, or null when it has none it can read. */
export function storedAppearance(storage: StorageLike | null): KeptLook | null {
  const kept = asObject(readJson(storage, nextKey("appearance")));
  return isMode(kept?.["mode"]) ? (kept as unknown as KeptLook) : null;
}

/**
 * The look to start with: the new UI's own, or on a first run the mode seeded from the classic UI's key, which is then kept in the new UI's
 * own key (so the classic's is read no more). With neither, the browser's preference (system), and nothing is written.
 */
export function startingAppearance(storage: StorageLike | null): KeptLook {
  const own = storedAppearance(storage);
  if (own) return own;
  const classic = asObject(readJson(storage, CLASSIC_APPEARANCE_KEY));
  if (classic === null) return { mode: "system" };
  const seeded: KeptLook = { mode: classic["mode"] === "light" || classic["mode"] === "dark" ? classic["mode"] : "system" };
  writeNextJson(storage, "appearance", seeded);
  return seeded;
}

/** The theme a mode shows: system follows the browser, dark unless the browser says it does not prefer dark. */
export function resolveTheme(mode: AppearanceMode, prefersDark: boolean | null): ResolvedTheme {
  if (mode !== "system") return mode;
  return prefersDark === false ? "light" : "dark";
}

let look: KeptLook = { mode: "system" };
/** What is tried on before it is saved, while a theme is made: its colours in the mode it is made for. */
let tried: { readonly mode: ResolvedTheme; readonly tokens: Tokens } | null = null;
let set: readonly string[] = [];
let drawn = "";
const watchers = new Set<() => void>();
const prefersDark = (): boolean | null => (typeof window.matchMedia === "function" ? window.matchMedia("(prefers-color-scheme: dark)").matches : null);
/** The mode that shows now. */
export const shownMode = (): ResolvedTheme => tried?.mode ?? resolveTheme(look.mode, prefersDark());
export const shownLook = (): KeptLook => look;
/** How wide the conversation's text is. */
export const shownWidth = (): NonNullable<KeptLook["width"]> => look.width ?? "reading";
/** Tells of every change of the look, until the function it gives is called. */
export function watchLook(changed: () => void): () => void {
  watchers.add(changed);
  return () => void watchers.delete(changed);
}

/** Puts the look on the root element. A change swaps every colour in one frame, with no transition. */
function draw(): void {
  const root = document.documentElement, mode = shownMode(), kept = look[mode];
  const tokens: Tokens = { ...look.type, ...(tried ?? kept)?.tokens }, next = JSON.stringify([mode, tokens]);
  if (drawn !== "" && next !== drawn) {
    root.setAttribute("data-theme-switching", "");
    requestAnimationFrame(() => requestAnimationFrame(() => root.removeAttribute("data-theme-switching")));
  }
  drawn = next;
  root.setAttribute("data-theme", mode);
  root.setAttribute("data-tb-theme", mode);
  root.setAttribute("data-tb-theme-id", kept?.gone === undefined ? (kept?.theme ?? "trebell") : "trebell");
  root.setAttribute("data-tb-density", look.density ?? "comfortable");
  root.style.colorScheme = mode;
  for (const name of set) if (!(name in tokens)) root.style.removeProperty(`--${name}`);
  for (const [name, value] of Object.entries(tokens)) root.style.setProperty(`--${name}`, value);
  set = Object.keys(tokens);
  for (const changed of [...watchers]) changed();
}
/** Shows a look and keeps it for the next start. */
export function keepLook(next: KeptLook): void {
  look = next;
  writeNextJson(localStore(), "appearance", next);
  draw();
}
/** Shows colours without keeping them, or with null the kept look again. */
export function tryOn(next: typeof tried): void {
  tried = next;
  draw();
}

/** What of the settings the look is worked out from, as one text. */
function asked(settings: Settings): string {
  const { themes, fonts, density, conversationWidth, embedWidth, contrast } = nextUiOf(settings), followed = asObject(settings["environmentThemeSelections"])?.["local"] ?? null;
  const classic = settings["appearance"] ?? "dark", picks = [classic, ...Object.values(asObject(themes) ?? {})], own = settings["customThemes"];
  return JSON.stringify([themes, fonts, density, conversationWidth, embedWidth, contrast, followed, classic === "system" ? "dark" : classic, settings["panelAnimationMs"] || 0, Array.isArray(own) ? own.filter(theme => picks.includes(asObject(theme)?.["id"])) : []]);
}
const PLAIN = asked({});

/** Follows what the settings say of the look. Until somebody has one of their own, no code but this is needed for it. */
export function followLook(settings: Settings): void {
  const next = settings["appearanceMode"], of = asked(settings);
  if (isMode(next) && next !== look.mode) keepLook({ ...look, mode: next });
  if (of === (look.of ?? PLAIN)) return;
  if (of === PLAIN) keepLook({ mode: look.mode });
  else void import("./follow").then(({ workOutLook }) => workOutLook(settings, of), (error: unknown) => console.error("The look could not be worked out", error));
}

/** Switches between dark and light, and saves the mode as Settings does, so a save that fails is said and put back there. */
export function cycleAppearance(): void {
  const mode = shownMode() === "dark" ? "light" : "dark";
  keepLook({ ...look, mode });
  settingsValues.save("look.mode", { appearanceMode: mode }, "settings.look.mode");
}

/** Applies the look to start with and, while its mode is system, follows the browser's preference. Returns the way to stop. */
export function startAppearance(): () => void {
  look = startingAppearance(localStore());
  // The page's first script has set these already.
  set = Object.keys({ ...look.type, ...look[shownMode()]?.tokens });
  draw();
  const media = typeof window.matchMedia === "function" ? window.matchMedia("(prefers-color-scheme: dark)") : null;
  if (!media) return () => {};
  media.addEventListener("change", draw);
  return () => media.removeEventListener("change", draw);
}
