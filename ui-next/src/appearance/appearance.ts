import { localStore, nextKey, readJson, writeNextJson, type StorageLike } from "../storage/next-storage";

// The appearance: the person's mode (system, light or dark) and the theme it resolves to, on the root element as data-theme (which
// the tokens' colours follow) and data-tb-theme (the tests' hook). The page's first script (ui-next/index.html) applies the same rule
// before the stylesheets load, so the first frame is already in it; this module keeps following the browser's preference while the
// mode is system. The mode is cached in the new UI's own key; the classic's key (trebell-appearance-v1) only seeds it, once, while the
// new UI has none, and is never written (WIRE-COEXIST-01). The settings' appearance, which wins once it answers (PRIN-LOOK-01), comes
// from the same read as the composer picks.

export type AppearanceMode = "system" | "light" | "dark";
export type ResolvedTheme = "light" | "dark";

export interface Appearance {
  readonly mode: AppearanceMode;
  /** The new UI's theme: "default" (direction A) until the person's themes come (M3). */
  readonly theme: "default";
}

export const CLASSIC_APPEARANCE_KEY = "trebell-appearance-v1";

const isMode = (value: unknown): value is AppearanceMode => value === "system" || value === "light" || value === "dark";
const asObject = (value: unknown): Record<string, unknown> | null =>
  value !== null && typeof value === "object" ? (value as Record<string, unknown>) : null;

/** The appearance cached in the new UI's own key, or null when it has none it can read. */
export function storedAppearance(storage: StorageLike | null): Appearance | null {
  const mode = asObject(readJson(storage, nextKey("appearance")))?.["mode"];
  return isMode(mode) ? { mode, theme: "default" } : null;
}

/**
 * The appearance to start with: the new UI's own, or on a first run the one seeded from the classic UI's key, which is then cached in
 * the new UI's own key (so the classic's is read no more). With neither, the browser's preference (system), and nothing is written.
 */
export function startingAppearance(storage: StorageLike | null): Appearance {
  const own = storedAppearance(storage);
  if (own) return own;
  const classic = asObject(readJson(storage, CLASSIC_APPEARANCE_KEY));
  if (classic === null) return { mode: "system", theme: "default" };
  const mode = classic["mode"] === "light" || classic["mode"] === "dark" ? classic["mode"] : "system";
  const seeded: Appearance = { mode, theme: "default" };
  writeNextJson(storage, "appearance", seeded);
  return seeded;
}

/** The theme a mode shows: system follows the browser, dark unless the browser says it does not prefer dark. */
export function resolveTheme(mode: AppearanceMode, prefersDark: boolean | null): ResolvedTheme {
  if (mode !== "system") return mode;
  return prefersDark === false ? "light" : "dark";
}

/** Puts a theme on the root element. A change swaps every colour in one frame, with no transition. */
export function applyTheme(root: HTMLElement, theme: ResolvedTheme): void {
  const switching = root.getAttribute("data-theme") !== theme;
  if (switching) root.setAttribute("data-theme-switching", "");
  root.setAttribute("data-theme", theme);
  root.setAttribute("data-tb-theme", theme);
  root.style.colorScheme = theme;
  if (switching) requestAnimationFrame(() => requestAnimationFrame(() => root.removeAttribute("data-theme-switching")));
}

let mode: AppearanceMode = "system";
let picked = false;
let saves = Promise.resolve();

function change(next: AppearanceMode): void {
  mode = next;
  writeNextJson(localStore(), "appearance", { mode, theme: "default" });
  applyTheme(document.documentElement, resolveTheme(mode, window.matchMedia("(prefers-color-scheme: dark)").matches));
}

/** A choice made before the read finished is newer than the answer. The first frame itself never waits on the server. */
export function applySettingsMode(next: unknown): void {
  if (!picked && isMode(next)) change(next);
}

/** Only the shared mode changes. Keep the person's theme, shortcuts and the rest of their settings intact. */
export function cycleAppearance(): void {
  picked = true;
  const appearanceMode = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
  change(appearanceMode);
  saves = saves.then(async () => {
    const response = await fetch("/api/settings", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ appearanceMode }) });
    if (!response.ok) throw new Error(String(response.status));
  }).catch((error: unknown) => console.warn("Could not save the appearance", error));
}

/** Applies the starting appearance and, while its mode is system, follows the browser's preference. Returns the way to stop. */
export function startAppearance(): () => void {
  const root = document.documentElement;
  mode = startingAppearance(localStore()).mode;
  const media = typeof window.matchMedia === "function" ? window.matchMedia("(prefers-color-scheme: dark)") : null;
  const apply = (): void => applyTheme(root, resolveTheme(mode, media ? media.matches : null));
  apply();
  if (!media) return () => {};
  media.addEventListener("change", apply);
  return () => media.removeEventListener("change", apply);
}
