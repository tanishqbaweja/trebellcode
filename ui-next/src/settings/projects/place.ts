import { useEffect } from "react";
import { create, useStore } from "zustand";
import { projectAt, useProjects, type Project } from "../../app/projects";
import { useRoute } from "../../router/router";
import { useTrebell } from "../../store/store";
import { placeKey, places, type Place, type PlaceKey } from "../places";

// Which place Projects is about (SETTINGS-PROJECTS-01): the one picked in it, else the project of the shown thread, else the one opened last.

export const usePicked = create<{ readonly key: PlaceKey | null }>(() => ({ key: null }));
/** The section begins with the shown thread's project again the next time it opens. */
export function useOwnPick(): void {
  useEffect(() => () => usePicked.setState({ key: null }), []);
}

export const placeOf = ({ id, name, environmentId }: Project): Place => ({ kind: "project", id, name, on: environmentId });
const NONE: readonly Project[] = [];

/** The projects, the one opened last first, the systems, and which of them the section is about, or null with none. */
export function usePlaces(): { readonly projects: readonly Project[]; readonly systems: readonly Place[]; readonly place: Place | null } {
  const list = useProjects();
  const route = useRoute();
  const folder = useTrebell(state => (route.name === "thread" ? (state.feed.records[route.threadId]?.project ?? null) : null));
  const key = usePicked(state => state.key);
  const systems = useStore(places.store, state => state.systems);
  const projects = list.state === "ready" ? list.projects : NONE;
  const picked = key === null ? undefined : (systems.find(each => placeKey(each) === key) ?? projects.map(placeOf).find(each => placeKey(each) === key));
  const first = (folder ? projectAt(projects, folder) : undefined) ?? projects[0];
  return { projects, systems, place: picked ?? (first ? placeOf(first) : null) };
}
