import { refreshProjects } from "./projects";
import { workspaceFetch } from "./startup-reads";
import { followLook } from "../appearance/appearance";
import { isClock, refreshTimes, setClock, setRegion, type Region } from "../format/times";
import { setCommandRules } from "../keys/commands";
import { nextUiOf, savedListeners, settingsValues, type Settings } from "../settings/values";
import { coverPrivate } from "../private/switch";
import { desktopPart } from "../shell/desktop";
import { soundsOf } from "../shell/sounds";
import { LOADING_PICKS, savedKey, savedMap, savedPicksOf, withSaved, type ComposerRuntime, type SavedPicks, type SavedPicksSource } from "../composer/saved-picks";

// Thinking and Speed saves still post one map in the classic shape (WIRE-COEXIST-02). Only the model keys in the header
// are edits. This lets the server apply them to its latest map, including a reset whose entry is absent from the body.
// Within a page, saves wait for the initial read and go one at a time. Pending picks always win over a late answer.

type Kind = "efforts" | "tiers";
type Change = { readonly value: string | null; submitted: boolean };
const KEYS: Readonly<Record<Kind, string>> = { efforts: "modelReasoningEfforts", tiers: "modelServiceTiers" };

/** How the source reaches the server: the page's fetch, or a test's. */
export type Fetch = (url: string, init?: { readonly method?: string; readonly headers?: Record<string, string>; readonly body?: string }) => Promise<Pick<Response, "ok" | "status" | "json">>;

/** The settings source with its read: read() reads the settings, unless they were read or a read is on its way. */
export interface SettingsSource extends SavedPicksSource {
  read(): Promise<void>;
  /** Takes what the settings say now of what a send goes with, but for the picks this source keeps itself. */
  follow(settings: unknown): void;
  /** Takes the picks as a pick of another provider for Trebell Native moved them: the other harnesses' stand under its name from then on. */
  moved(settings: unknown): void;
  saveOption(model: string, option: string, value: string | null): void;
}

/** What a map reads with the picks not yet saved over it. */
function withPending(map: Readonly<Record<string, string>>, picks: ReadonlyMap<string, Change>): Readonly<Record<string, string>> {
  let next = map;
  for (const [key, pick] of picks) next = withSaved(next, key, pick.value);
  return next;
}

// Keep the header small even after many picks offline. Each pick has queued a save, so the next takes the remaining keys.
// A lost reply does not mean the server missed the edit. Never replay it over another window's later choice.
function takeBatch(pending: ReadonlyMap<string, Change>): Map<string, Change> {
  const sent = new Map<string, Change>();
  let size = 0;
  for (const [key, pick] of pending) {
    if (pick.submitted || key.length > 500) continue;
    size += encodeURIComponent(JSON.stringify(key)).length + 3;
    if (size > 6000) break;
    pick.submitted = true;
    sent.set(key, pick);
  }
  return sent;
}

export function createSettingsSource(fetchSettings: Fetch, onSettings?: (settings: Record<string, unknown>, initial: boolean) => void): SettingsSource {
  let read: SavedPicks = LOADING_PICKS;
  // The picks not yet saved, or whose save has not answered: each model's key with its value, null for Default or Standard.
  const pending: Record<Kind, Map<string, Change>> = { efforts: new Map(), tiers: new Map() };
  const options = new Map<string, Map<string, Change>>();
  let shown: SavedPicks = LOADING_PICKS;
  let reading: Promise<void> | null = null;
  let saves: Promise<void> = Promise.resolve();
  const listeners = new Set<() => void>();

  const update = (): void => {
    shown = { ...read, efforts: withPending(read.efforts, pending.efforts), tiers: withPending(read.tiers, pending.tiers) };
    if (options.size) {
      const current = { ...read.options };
      for (const [key, fields] of options) current[key] = withPending(current[key] ?? {}, fields);
      shown = { ...shown, options: current };
    }
    for (const listener of [...listeners]) listener();
  };
  const readSettings = (): Promise<void> => {
    if (read.state === "ready") return Promise.resolve();
    reading ??= (async () => {
      try {
        const response = await fetchSettings("/api/settings", { headers: { accept: "application/json" } });
        if (!response.ok) throw new Error(`GET /api/settings answered ${String(response.status)}`);
        const data: unknown = await response.json();
        read = savedPicksOf(data);
        if (data && typeof data === "object") onSettings?.(data as Record<string, unknown>, true);
        update();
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
  const keep = (kind: Kind, provider: string | null, model: string, value: string | null, runtime?: ComposerRuntime): void => {
    pending[kind].set(savedKey(provider, model, runtime), { value, submitted: false });
    update();
    saves = saves.then(async () => {
      await readSettings();
      if (read.state !== "ready" || pending[kind].size === 0) return;
      try {
        const sent = takeBatch(pending[kind]);
        if (!sent.size) return;
        const body = JSON.stringify({ [KEYS[kind]]: withPending(read[kind], sent) });
        const headers = { "content-type": "application/json", "x-trebell-model-picks": encodeURIComponent(JSON.stringify([...sent.keys()])) };
        const response = await fetchSettings("/api/settings", { method: "POST", headers, body });
        if (!response.ok) return;
        const answer: unknown = await response.json();
        const map = answer && typeof answer === "object" ? (answer as Record<string, unknown>)[KEYS[kind]] : null;
        if (!map || typeof map !== "object" || Array.isArray(map)) return;
        // This answer is not a new read of the default access level or the other picker. Even picking the same value
        // again while this save travels is a separate edit that another window might not yet have seen.
        const saved = savedMap(map);
        read = { ...read, [kind]: saved };
        for (const [key, pick] of sent) {
          if (pending[kind].get(key) === pick && (saved[key] ?? null) === pick.value) pending[kind].delete(key);
        }
        onSettings?.(answer as Record<string, unknown>, false);
        update();
      } catch {
        // The pick still applies to this page's sends. Only a new selection can submit it again.
      }
    });
  };

  return {
    read: readSettings,
    follow: settings => {
      if (read.state !== "ready") return;
      const { efforts, tiers, options: held } = read;
      read = { ...savedPicksOf(settings), efforts, tiers, ...(held ? { options: held } : {}) };
      update();
    },
    moved: settings => {
      if (read.state !== "ready" || !settings || typeof settings !== "object") return;
      const now = savedPicksOf({ ...settings });
      read = { ...read, ...("modelReasoningEfforts" in settings ? { efforts: now.efforts } : {}), ...("modelServiceTiers" in settings ? { tiers: now.tiers } : {}), ...(now.options ? { options: now.options } : {}) };
      update();
    },
    get: () => shown,
    subscribe: listener => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    saveThinking: (provider, model, level, runtime) => keep("efforts", provider, model, level, runtime),
    saveSpeed: (provider, model, tier, runtime) => keep("tiers", provider, model, tier, runtime),
    saveOption: (model, option, value) => {
      // A sibling option can be newer in another window. Post just the field the person edited.
      const fields = options.get(model) ?? new Map<string, Change>();
      const edit = { value, submitted: false };
      fields.set(option, edit);
      options.set(model, fields);
      update();
      saves = saves.then(async () => {
        await readSettings();
        if (read.state !== "ready" || fields.get(option) !== edit) return;
        try {
          const headers = { "content-type": "application/json", "x-trebell-model-picks": encodeURIComponent(JSON.stringify([{ model, option }])) };
          const body = JSON.stringify({ modelOptionValues: value === null ? {} : { [model]: { [option]: value } } });
          const response = await fetchSettings("/api/settings", { method: "POST", headers, body });
          if (!response.ok) return;
          const saved = savedPicksOf(await response.json()).options;
          if (!saved) return;
          read = { ...read, options: saved };
          if (fields.get(option) === edit && (saved[model]?.[option] ?? null) === value) fields.delete(option);
          if (!fields.size) options.delete(model);
          update();
        } catch {
          // Never replay a lost acknowledgement on the next edit. The local choice still goes with this draft.
        }
      });
    },
  };
}

/** What calls the person while they are elsewhere (SETTINGS-ALERTS-01). Nothing does until the settings say that they have not switched it off. */
export let alertSettings = { alerts: false, sounds: false, finished: true, picked: soundsOf({}) };
let alertsBy: Settings = {};
/** Takes what these settings say of it. What an answer leaves out stays: a save elsewhere cannot undo a choice to mute. */
function followAlerts(settings: Settings): void {
  alertsBy = { ...alertsBy, ...Object.fromEntries(Object.entries(settings).filter(([key]) => ["notifications", "notificationSound", "nextUi"].includes(key))) };
  alertSettings = { alerts: alertsBy["notifications"] !== false, sounds: alertsBy["notificationSound"] === true, finished: nextUiOf(alertsBy)["alertFinished"] !== false, picked: soundsOf(alertsBy) };
}

// The read the app starts with goes out before anything can be changed here.
const firstRead = settingsValues.reading();

/** The app's saved picks, read and written through the server's settings. */
export const appSavedPicks: SettingsSource = createSettingsSource(workspaceFetch, (settings, initial) => {
  if (initial) firstRead(settings);
  // A pick save answers with the shared settings too.
  followAlerts(settings);
  if (!initial) return;
  coverPrivate(nextUiOf(settingsValues.store.getState().shown ?? settings)["coverPrivate"] === true);
  // A mode switched while the settings were read counts over what they say.
  followLook(settingsValues.store.getState().shown ?? settings);
  setCommandRules(settings);
  followPanels(settings);
});

/** The composer's move to the dock uses the panel timing from the same settings read, at once by default. */
export let panelAnimationMs = 0;
function followPanels({ panelAnimationMs: duration }: Readonly<Record<string, unknown>>): void {
  if (typeof duration === "number") panelAnimationMs = Math.max(0, Math.min(400, duration));
}

// What a new draft goes by of the settings. A project that has none of its own takes them from here, so what counts in each is read again as one changes.
const DRAFTS = ["newThread", "defaultPermissionMode"];
savedListeners.add(patch => { if (DRAFTS.some(key => key in patch)) void refreshProjects(); });

/**
 * Follows the settings for as long as the shell shows: what a change of them alters outside Settings, and a change another window made, which
 * is read as the window gets the focus. Returns the way to stop.
 */
export function watchSettings(): () => void {
  let held = settingsValues.store.getState().shown;
  const follow = (): void => {
    const settings = settingsValues.store.getState().shown;
    if (settings === held || settings === null) return;
    held = settings;
    appSavedPicks.follow(settings);
    followLook(settings);
    followPanels(settings);
    followAlerts(settings);
    setCommandRules(settings);
    const { clock, coverPrivate: covers } = nextUiOf(settings);
    coverPrivate(covers === true);
    setClock(isClock(clock) ? clock : "computer");
  };
  const stop = settingsValues.store.subscribe(follow);
  const focused = (): void => {
    refreshTimes();
    const drafts = (): string => JSON.stringify(DRAFTS.map(key => settingsValues.store.getState().shown?.[key] ?? null)), before = drafts();
    void settingsValues.refresh().then(() => { if (drafts() !== before) void refreshProjects(); });
  };
  window.addEventListener("focus", focused);
  // The desktop app reads the region of the computer itself, and tells of a change while the window stays in front.
  const region = desktopPart<{ get(): Promise<Region>; onChanged(changed: (region: Region) => void): () => void }>("region");
  void region?.get().then(setRegion, () => {});
  const stopRegion = region?.onChanged(setRegion);
  return () => {
    stopRegion?.();
    stop();
    window.removeEventListener("focus", focused);
  };
}

/** Reads the app's settings, as the shell opens. */
export const readAppSettings = (): Promise<void> => appSavedPicks.read();
