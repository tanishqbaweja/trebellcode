import { createStore } from "zustand";
import { refreshProjects } from "../app/projects";
import { askSettings, createValues, type Fetch, type Patch, type Settings, type SettingsSource } from "./values";

// The places that can have values of their own (SETTINGS-SOURCE-01): a project, and a WSL system or linked computer, whose values are the
// defaults of its projects. What a place has for itself is read for all of them at once and saved like any setting (values.ts), so a value
// taken away in one part of Settings is gone from every other at once.

export interface Place {
  readonly kind: "project" | "system";
  readonly id: string;
  readonly name: string;
  /** The system a project is on, or null for this computer. */
  readonly on: string | null;
}
export type PlaceKey = `${Place["kind"]} ${string}`;
export const placeKey = ({ kind, id }: Pick<Place, "kind" | "id">): PlaceKey => `${kind} ${id}`;

export interface PlaceValues {
  readonly place: Place;
  /** What it has for itself. One taken away and not yet saved so is undefined. */
  readonly own: Settings;
}
export interface Places {
  /** Until the first answer nothing says which place has what. A later read that fails leaves what is known. */
  readonly state: "unread" | "failed" | "ready";
  readonly reason: string;
  /** Every WSL system and linked computer in use, with values of its own or not. */
  readonly systems: readonly Place[];
  readonly own: Readonly<Record<PlaceKey, PlaceValues>>;
}

const isRecord = (value: unknown): value is Settings => typeof value === "object" && value !== null && !Array.isArray(value);
const listOf = (answer: unknown, name: string): readonly Settings[] => (isRecord(answer) && Array.isArray(answer[name]) ? answer[name].filter(isRecord) : []);
/** The places an answer of the server names, with what each has for itself. */
function placesOf(answer: unknown): readonly PlaceValues[] {
  const of = (kind: Place["kind"], values: readonly Settings[]): readonly PlaceValues[] => values.flatMap(value =>
    typeof value["id"] === "string" && isRecord(value["overrides"])
      ? [{ place: { kind, id: value["id"], name: String(value["name"] ?? ""), on: typeof value["environmentId"] === "string" ? value["environmentId"] : null }, own: value["overrides"] }]
      : []);
  return [...of("system", listOf(answer, "environments")), ...of("project", listOf(answer, "projects"))];
}

/** Whether a place has a value of its own under one of these keys. */
export const hasOwn = (own: Settings | undefined, keys: readonly string[]): boolean => own !== undefined && keys.some(key => own[key] !== undefined);

/** onSaved: called once a change of a place is saved. */
export function createPlaces(fetchPlaces: Fetch, onSaved: () => void = () => {}) {
  const store = createStore<Places>(() => ({ state: "unread", reason: "", systems: [], own: {} }));
  const sources = new Map<PlaceKey, SettingsSource>();
  let reading: Promise<void> | null = null;

  /** What a place has for itself, and how it is saved. */
  const valuesOf = (place: Place): SettingsSource => {
    const key = placeKey(place), known = sources.get(key);
    if (known) return known;
    const name = place.kind === "project" ? "projectId" : "environmentId";
    // Changes of one place go one after the other: each answer holds everything the place has for itself.
    let last: Promise<unknown> = Promise.resolve();
    const values = createValues({
      write: (patch: Patch) => {
        const entries = Object.entries(patch), taken = entries.filter(([, value]) => value === undefined).map(([setting]) => setting);
        const sent = last.then(async () => {
          const answer = await askSettings(fetchPlaces, "/api/scoped-settings", { [name]: place.id, patch: Object.fromEntries(entries.filter(([, value]) => value !== undefined)), resetKeys: taken });
          onSaved();
          // Of a system the answer says what counts there, not what is its own.
          return place.kind === "project" && isRecord(answer) ? answer["overrides"] : null;
        });
        last = sent.catch(() => null);
        return sent;
      },
    }, Date.now, key);
    values.reading()({});
    values.store.subscribe(({ shown }, before) => {
      if (shown !== before.shown) store.setState(({ own }) => ({ own: { ...own, [key]: { place, own: shown ?? {} } } }));
    });
    sources.set(key, values);
    return values;
  };

  return {
    store,
    valuesOf,
    /** Reads what every place has for itself. What asks at the same time shares the read. */
    read(): Promise<void> {
      reading ??= (async () => {
        const landings = new Map([...sources].map(([key, values]) => [key, values.reading()] as const));
        try {
          const answer = await askSettings(fetchPlaces, "/api/settings/sources");
          const told = placesOf(answer);
          for (const { place, own } of told) {
            const values = valuesOf(place);
            (landings.get(placeKey(place)) ?? values.reading())(own);
            landings.delete(placeKey(place));
          }
          for (const landed of landings.values()) landed({});
          const systems = listOf(answer, "systems").filter(({ id }) => typeof id === "string").map(({ id, name }): Place => ({ kind: "system", id: String(id), name: String(name ?? ""), on: null }));
          store.setState({ state: "ready", reason: "", systems });
        } catch (error) {
          store.setState(({ state }) => ({ state: state === "ready" ? state : "failed", reason: error instanceof Error ? error.message : String(error) }));
        } finally {
          reading = null;
        }
      })();
      return reading;
    },
  };
}

/** The app's places. A project's settings the start screen goes by are read again once one of them is saved. */
export const places = createPlaces((url, init) => fetch(url, init), () => void refreshProjects());
