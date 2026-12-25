import { useEffect, useMemo } from "react";
import { create } from "zustand";
import { HARNESS_SENDERS } from "../../../src/relay-thread-view.mjs";
import type { StartIn } from "../composer/picks";
import type { ComposerRuntime, NamedStart } from "../composer/saved-picks";
import { useKnown } from "../harness/status";
import type { Folder } from "./projects";

// Where a new thread can run (COMPOSER-HARNESS-02): Trebell Native first, then each harness the server takes messages for that is switched on
// (HARNESS-USE-01), with its profiles that are turned on. A project can have switches of its own, so each has a list of its own, and what has
// no project shares one. The server reads them from the settings and starts no harness for it, and tells the window when they changed.

export interface HarnessChoice {
  readonly harness: ComposerRuntime;
  /** continues: the other profiles that can go on with a thread of this one. */
  readonly profiles: readonly { readonly id: string; readonly name: string; readonly continues?: readonly string[] }[];
}
/** The project a new thread is for; null without one. */
type Place = Folder | null;
const keyOf = (place: Place): string => (place ? JSON.stringify([place.environmentId, place.path]) : "");
const everyHarness = HARNESS_SENDERS as readonly ComposerRuntime[];
const EVERY: readonly HarnessChoice[] = everyHarness.map(harness => ({ harness, profiles: [] }));
/** The lists read so far, by the project they are of. */
const useChoices = create<Readonly<Record<string, readonly HarnessChoice[]>>>(() => ({}));
/** Every profile there is, offered for new threads or not, for what names one by its id. */
interface Profile {
  readonly id: string;
  readonly harness: string;
  readonly name: string;
}
const useProfiles = create<{ readonly known: readonly Profile[] }>(() => ({ known: [] }));
const sends = (harness: unknown): harness is ComposerRuntime => (everyHarness as readonly unknown[]).includes(harness);

export async function readHarnessChoices(place: Place = null): Promise<void> {
  const query = place ? `?${new URLSearchParams({ path: place.path, ...(place.environmentId === null ? {} : { environmentId: place.environmentId }) }).toString()}` : "";
  try {
    const response = await fetch(`/api/harnesses${query}`, { cache: "no-store", headers: { accept: "application/json" } });
    const answer = await response.json() as { harnesses?: HarnessChoice[]; known?: Profile[] };
    const choices = response.ok && Array.isArray(answer.harnesses) ? answer.harnesses.filter(item => sends(item?.harness) && Array.isArray(item.profiles)) : [];
    if (choices.length > 0) useChoices.setState({ [keyOf(place)]: choices });
    if (Array.isArray(answer.known)) useProfiles.setState({ known: answer.known });
  } catch {
    // The names alone are enough to start in a harness's own profile. The next opening of the list reads again.
  }
}

/** The list for a project, read again each time it changed. Until it is there every harness stands in it, with the profiles last heard of. */
export function useHarnessChoices(place: Place = null): readonly HarnessChoice[] {
  const key = keyOf(place), path = place?.path, environmentId = place?.environmentId ?? null;
  const lists = useKnown(state => state.lists);
  useEffect(() => { void readHarnessChoices(path === undefined ? null : { path, environmentId }); }, [path, environmentId, lists]);
  const known = useChoices(state => state[key]);
  const others = useChoices(state => state[""]);
  return useMemo(() => known ?? EVERY.map(choice => others?.find(({ harness }) => harness === choice.harness) ?? choice), [known, others]);
}
/** Every profile there is, once the server has said. wanted: there is one to name. */
export function useKnownProfiles(wanted: boolean): readonly Profile[] {
  const lists = useKnown(state => state.lists);
  useEffect(() => { if (wanted) void readHarnessChoices(); }, [wanted, lists]);
  return useProfiles(state => state.known);
}
/** Whether the server has said which harnesses and profiles there are for it. */
export const useChoicesRead = (place: Place = null): boolean => useChoices(state => state[keyOf(place)] !== undefined);

/** Why what Settings names cannot be started in now: its harness is switched off there, or its profile is gone. null while it can. */
export function outOf(choices: readonly HarnessChoice[], named: Pick<NamedStart, "harness" | "profile">, known = true): "off" | "gone" | null {
  const choice = choices.find(item => item.harness === named.harness);
  if (!choice) return "off";
  return named.profile === null || !known || choice.profiles.some(item => item.id === named.profile) ? null : "gone";
}
/**
 * Where a new draft's thread runs (PROVIDER-START-01): the person's pick, else what Settings names for new threads, else the harness last picked
 * in this browser, else the app's default harness, else Trebell Native. What Settings names counts whole or not at all. A remembered harness or
 * profile that is gone since is not used, and nothing changes the app's default. known: whether the profiles have been read. Until then one
 * that is named or remembered stands, since reading another account's models would start its harness for nothing.
 */
export function startOf(choices: readonly HarnessChoice[], picked: StartIn | undefined, named: NamedStart | null, last: StartIn | null, active: string | null, known = true): StartIn {
  for (const start of [picked, named !== null && outOf(choices, named, known) === null ? named : null, last, sends(active) ? { harness: active, profile: null } : null]) {
    const choice = start && choices.find(item => item.harness === start.harness);
    if (choice) return { harness: choice.harness, profile: !known || choice.profiles.some(item => item.id === start.profile) ? start.profile : null };
  }
  return { harness: "native", profile: null };
}
