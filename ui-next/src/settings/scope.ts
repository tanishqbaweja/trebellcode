import { createContext, useContext, useMemo } from "react";
import { useStore } from "zustand";
import { placeKey, places, type Place, type PlaceKey } from "./places";
import { settingsValues, type Settings, type SettingsSource } from "./values";

// Whose settings a row shows and saves: this computer's, or in Projects those of one place (SETTINGS-SOURCE-01). What counts in a project is
// its own value, else its system's, else this computer's.

export interface Scope {
  /** The project or the system whose values the rows are about, or null for this computer's. */
  readonly place: Place | null;
  readonly values: SettingsSource;
}
const COMPUTER: Scope = { place: null, values: settingsValues };
export const ScopeContext = createContext<Scope>(COMPUTER);
export const useScope = (): Scope => useContext(ScopeContext);
export const useScopeOf = (place: Place): Scope => {
  const key = placeKey(place);
  // eslint-disable-next-line react-hooks/exhaustive-deps -- A place is one by its key: a list read again makes a new object of it.
  return useMemo(() => ({ place, values: places.valuesOf(place) }), [key]);
};

const NONE: Settings = {};
const given = (own: Settings): Settings => Object.fromEntries(Object.entries(own).filter(([, value]) => value !== undefined));
/** What a place has for itself, as this window shows it. */
export const useOwn = (key: PlaceKey | null): Settings => useStore(places.store, state => (key === null ? NONE : (state.own[key]?.own ?? NONE)));

/** The settings as they count in the scope, or null while they are not read. */
export function useShown(): Settings | null {
  const { place } = useScope();
  const general = useStore(settingsValues.store, state => state.shown);
  const known = useStore(places.store, state => state.state === "ready");
  const own = useOwn(place && placeKey(place));
  const system = useOwn(place?.on ? placeKey({ kind: "system", id: place.on }) : null);
  return useMemo(() => {
    if (place === null || general === null) return general;
    return known ? { ...general, ...given(system), ...given(own) } : null;
  }, [place, general, known, own, system]);
}
