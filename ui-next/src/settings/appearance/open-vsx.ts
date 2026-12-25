import { createStore } from "zustand/vanilla";
import type { ColourTheme } from "../../appearance/colours";
import { themesOf } from "../../appearance/look";
import { t } from "../../strings/strings";
import { freeName, keepTheme, newThemeId, ownThemes } from "./own";

// Themes others made (SETTINGS-LIBRARY-01). The library is asked only while its search is open, through Trebell Code's server, which takes
// nothing out of a package but the colours of its themes.

export interface LibraryItem {
  readonly id: string;
  readonly name: string;
  readonly by: string;
  readonly about: string;
  readonly downloads: number;
  readonly licence: string | null;
  readonly version: string;
}
interface Page {
  readonly themes: readonly LibraryItem[];
  readonly next: number | null;
}
export interface Found extends Page {
  /** The words these are for. */
  readonly words: string;
}
/** What came of a package: it holds several themes, one of which may be wanted; one of them was changed since it was added; or it could not be had. */
export type Doing =
  | { readonly kind: "adding" }
  | { readonly kind: "several"; readonly themes: readonly ColourTheme[] }
  | { readonly kind: "asks"; readonly fetched: readonly ColourTheme[]; readonly edited: readonly ColourTheme[] }
  | { readonly kind: "failed"; readonly reason: string };
export const librarySearch = createStore<{
  readonly found: Found | null;
  readonly reading: "first" | "more" | null;
  readonly failed: string | null;
  readonly doing: Readonly<Record<string, Doing>>;
}>(() => ({ found: null, reading: null, failed: null, doing: {} }));

const MOST_THEMES = 30;
async function ask(url: string, body?: unknown): Promise<unknown> {
  const response = await fetch(url, body === undefined ? undefined : { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  const answer = (await response.json().catch(() => null)) as { readonly error?: string; readonly code?: string } | null;
  if (!response.ok) throw new Error(answer?.code === "too-many" ? t("settings.look.library.tooMany", { count: MOST_THEMES }) : (answer?.error ?? String(response.status)));
  return answer;
}
const reasonOf = (error: unknown): string => (error instanceof Error ? error.message : String(error));

let asked = 0;
/** Reads what the library has for some words, or its most popular themes for none. more: the page after the last. */
export async function searchLibrary(words: string, more = false): Promise<void> {
  const turn = ++asked, { found } = librarySearch.getState(), from = more ? (found?.next ?? 0) : 0;
  librarySearch.setState({ reading: more ? "more" : "first", failed: null });
  try {
    const page = (await ask(`/api/themes/library?q=${encodeURIComponent(words)}&from=${String(from)}`)) as Page;
    if (turn !== asked) return;
    const before = more && found ? found.themes : [], had = new Set(before.map(({ id }) => id));
    librarySearch.setState({ reading: null, found: { words, next: page.next, themes: [...before, ...page.themes.filter(({ id }) => !had.has(id))] } });
  } catch (error) {
    if (turn === asked) librarySearch.setState({ reading: null, failed: reasonOf(error) });
  }
}
/** Forgets the search, as it is left. */
export function leaveLibrary(): void {
  asked += 1;
  librarySearch.setState({ found: null, reading: null, failed: null, doing: {} }, true);
}

/** The themes here that came with a package. */
export const fromLibrary = (id: string, themes: readonly ColourTheme[]): readonly ColourTheme[] => themes.filter(({ from }) => from?.library === "open-vsx" && from.id === id);
const doing = (id: string, next: Doing | null): void => librarySearch.setState(({ doing: { [id]: _, ...others } }) => ({ doing: next ? { ...others, [id]: next } : others }));
const fetched = async (id: string): Promise<readonly ColourTheme[]> => themesOf(((await ask("/api/themes/library", { id })) as { readonly themes: unknown }).themes);

/** Keeps themes of a package beside the person's own. */
export function addThemes(id: string, themes: readonly ColourTheme[]): void {
  for (const theme of themes) keepTheme({ ...theme, id: newThemeId(), name: freeName(theme.name, ownThemes()) });
  doing(id, null);
}
/** Fetches a package. A single theme of it is kept at once; of several the person says which. */
export async function addFrom(id: string): Promise<void> {
  doing(id, { kind: "adding" });
  try {
    const themes = await fetched(id);
    if (themes.length > 1) doing(id, { kind: "several", themes });
    else addThemes(id, themes);
  } catch (error) {
    doing(id, { kind: "failed", reason: reasonOf(error) });
  }
}
/** Puts what the library has now in the place of the themes that came from it. Each keeps its id, so it stays picked where it was. */
export async function renewFrom(id: string): Promise<void> {
  doing(id, { kind: "adding" });
  try {
    const all = await fetched(id), edited = fromLibrary(id, ownThemes()).filter(({ from, name }) => from?.edited && all.some(theme => theme.name === name));
    if (edited.length > 0) doing(id, { kind: "asks", fetched: all, edited });
    else renewAll(id, all, false);
  } catch (error) {
    doing(id, { kind: "failed", reason: reasonOf(error) });
  }
}
/** both: one the person changed stays as it is, and the newer one stands beside it. */
export function renewAll(id: string, all: readonly ColourTheme[], both: boolean): void {
  for (const there of fromLibrary(id, ownThemes())) {
    const theme = all.find(({ name }) => name === there.name);
    if (!theme) continue;
    if (both && there.from?.edited) {
      // It is the person's own from now on. A field left out would stay as it is saved.
      keepTheme({ ...there, from: null } as unknown as ColourTheme);
      keepTheme({ ...theme, id: newThemeId(), name: freeName(theme.name, ownThemes()) });
    } else keepTheme({ ...theme, id: there.id });
  }
  doing(id, null);
}
