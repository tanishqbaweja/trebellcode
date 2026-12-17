import { savedKey } from "../composer/choices";
import { LOADING_PICKS, savedPicksOf, withSaved, type SavedPicks, type SavedPicksSource } from "../composer/saved-picks";

// The settings the app's composers read and write (WIRE-COEXIST-02, COMPOSER-EFFORT-01): GET /api/settings, read once for the page as the
// first thread's composer draws, and, for a Thinking level or a Speed picked, POST /api/settings with the whole of the one key the pick
// changes, modelReasoningEfforts or modelServiceTiers, in the shape the classic writes and reads: a patch replaces each key it names whole.
// A pick shows at once and stays the person's: neither the read nor a save answered after it takes it back (COMPOSER-PICKS-01). Saves go
// one at a time, each after the read, so a save never writes over the levels saved for other models, which the page had not read; when
// the settings cannot be read, a pick still goes with this page's sends, and is not saved.

type Kind = "efforts" | "tiers";
const KEYS: Readonly<Record<Kind, string>> = { efforts: "modelReasoningEfforts", tiers: "modelServiceTiers" };

/** How the source reaches the server: the page's fetch, or a test's. */
export type Fetch = (url: string, init?: { readonly method?: string; readonly headers?: Record<string, string>; readonly body?: string }) => Promise<Pick<Response, "ok" | "status" | "json">>;

/** The settings source with its read: read() reads the settings, unless they were read or a read is on its way. */
export interface SettingsSource extends SavedPicksSource {
  read(): Promise<void>;
}

/** What a map reads with the picks not yet saved over it. */
function withPending(map: Readonly<Record<string, string>>, picks: ReadonlyMap<string, string | null>): Readonly<Record<string, string>> {
  let next = map;
  for (const [key, value] of picks) next = withSaved(next, key, value);
  return next;
}

export function createSettingsSource(fetchSettings: Fetch): SettingsSource {
  let read: SavedPicks = LOADING_PICKS;
  // The picks not yet saved, or whose save has not answered: each model's key with its value, null for Default or Standard.
  const pending: Record<Kind, Map<string, string | null>> = { efforts: new Map(), tiers: new Map() };
  let shown: SavedPicks = LOADING_PICKS;
  let reading: Promise<void> | null = null;
  let saves: Promise<void> = Promise.resolve();
  const listeners = new Set<() => void>();

  const update = (): void => {
    shown = { ...read, efforts: withPending(read.efforts, pending.efforts), tiers: withPending(read.tiers, pending.tiers) };
    for (const listener of [...listeners]) listener();
  };
  // The settings the server answered with: a pick they hold is saved, and one they do not hold yet still shows.
  const adopt = (settings: unknown): void => {
    read = savedPicksOf(settings);
    for (const kind of ["efforts", "tiers"] as const) {
      for (const [key, value] of [...pending[kind]]) if ((read[kind][key] ?? null) === value) pending[kind].delete(key);
    }
    update();
  };
  const readSettings = (): Promise<void> => {
    if (read.state === "ready") return Promise.resolve();
    reading ??= (async () => {
      try {
        const response = await fetchSettings("/api/settings", { headers: { accept: "application/json" } });
        if (!response.ok) throw new Error(`GET /api/settings answered ${String(response.status)}`);
        adopt(await response.json());
      } catch {
        // The settings could not be read: nothing reads as saved, and a send does not wait for them. A later pick reads them again.
        read = { ...LOADING_PICKS, state: "failed" };
        update();
      } finally {
        reading = null;
      }
    })();
    return reading;
  };
  // A pick shows at once, and is saved after the saves before it, once the settings are read.
  const keep = (kind: Kind, provider: string | null, model: string, value: string | null): void => {
    pending[kind].set(savedKey(provider, model), value);
    update();
    saves = saves.then(async () => {
      await readSettings();
      if (read.state !== "ready" || pending[kind].size === 0) return;
      try {
        const body = JSON.stringify({ [KEYS[kind]]: withPending(read[kind], pending[kind]) });
        const response = await fetchSettings("/api/settings", { method: "POST", headers: { "content-type": "application/json" }, body });
        if (!response.ok) return;
        const answer: unknown = await response.json();
        // An answer that holds the key the save named is the settings as saved; any other leaves the picks to show as they are.
        if (answer !== null && typeof answer === "object" && KEYS[kind] in answer) adopt(answer);
      } catch {
        // A save that fails leaves the pick to this page's sends; the next pick saves it with its own.
      }
    });
  };

  return {
    read: readSettings,
    get: () => shown,
    subscribe: listener => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    saveThinking: (provider, model, level) => keep("efforts", provider, model, level),
    saveSpeed: (provider, model, tier) => keep("tiers", provider, model, tier),
  };
}

/** The app's saved picks, read and written through the server's settings. */
export const appSavedPicks: SettingsSource = createSettingsSource((url, init) => fetch(url, init));

/** Reads the app's settings, as the first thread's composer draws. */
export const readAppSettings = (): Promise<void> => appSavedPicks.read();
