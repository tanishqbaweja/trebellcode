import { useEffect } from "react";
import { create } from "zustand";
import { HARNESS_SENDERS } from "../../../src/relay-thread-view.mjs";
import type { StartIn } from "../composer/picks";
import type { ComposerRuntime } from "../composer/saved-picks";

// Where a new thread can run (COMPOSER-HARNESS-02): Trebell Native first, then each harness the server takes messages for, with its
// profiles that are turned on. The server reads them from the settings and starts no harness for it. A profile added in Settings shows
// the next time the list opens.

export interface HarnessChoice {
  readonly harness: ComposerRuntime;
  /** continues: the other profiles that can go on with a thread of this one. */
  readonly profiles: readonly { readonly id: string; readonly name: string; readonly continues?: readonly string[] }[];
}
const everyHarness = HARNESS_SENDERS as readonly ComposerRuntime[];
const useChoices = create<{ choices: readonly HarnessChoice[]; read: boolean }>(() => ({ choices: everyHarness.map(harness => ({ harness, profiles: [] })), read: false }));
const sends = (harness: unknown): harness is ComposerRuntime => (everyHarness as readonly unknown[]).includes(harness);

export async function readHarnessChoices(): Promise<void> {
  try {
    const response = await fetch("/api/harnesses", { cache: "no-store", headers: { accept: "application/json" } });
    const answer = await response.json() as { harnesses?: HarnessChoice[] };
    const choices = response.ok && Array.isArray(answer.harnesses) ? answer.harnesses.filter(item => sends(item?.harness) && Array.isArray(item.profiles)) : [];
    if (choices.length > 0) useChoices.setState({ choices, read: true });
  } catch {
    // The names alone are enough to start in a harness's own profile. The next opening of the list reads again.
  }
}

export function useHarnessChoices(): readonly HarnessChoice[] {
  useEffect(() => { void readHarnessChoices(); }, []);
  return useChoices(state => state.choices);
}
/** Whether the server has said which profiles there are. */
export const useChoicesRead = (): boolean => useChoices(state => state.read);

/**
 * Where a new draft's thread runs: the person's pick, else the harness last picked in this browser, else the app's default harness, else
 * Trebell Native. A remembered harness or profile that is gone since is not used, and nothing changes the app's default. known: whether the
 * profiles have been read. Until then a remembered one stands, since reading another account's models would start its harness for nothing.
 */
export function startOf(choices: readonly HarnessChoice[], picked: StartIn | undefined, last: StartIn | null, active: string | null, known = true): StartIn {
  for (const start of [picked, last, sends(active) ? { harness: active, profile: null } : null]) {
    const choice = start && choices.find(item => item.harness === start.harness);
    if (choice) return { harness: choice.harness, profile: !known || choice.profiles.some(item => item.id === start.profile) ? start.profile : null };
  }
  return { harness: "native", profile: null };
}
