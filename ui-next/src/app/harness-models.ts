import { useEffect, useMemo } from "react";
import { create, useStore } from "zustand";
import { LOADING_MODELS, nativeModelsOf, type NativeModels } from "../composer/catalog";
import type { ComposerRuntime } from "../composer/saved-picks";
import { learnStatus, useStatus, type HarnessStatus } from "../harness/status";
import { setup } from "../socket/bootstrap";
import { trebellStore, useTrebell } from "../store/store";
import { joins } from "./own-models";

// The models, agents and commands of each harness profile the page has shown a composer for (COMPOSER-MODEL-01). A list belongs to one
// harness and one profile, whichever harness the app has active, so a switch in another window changes none of them. Reading one can start
// the harness's own tool, so it is read when a composer first needs it, kept for the page, and read again behind the person's back once it
// is old or the harness says it changed (Antigravity names its account's models once a session has started). A list that could not be read
// again leaves the one in use.
const KEEP_MS = 5 * 60_000;
interface Listed {
  readonly models: NativeModels;
  readonly readAtMs: number;
  /** How many times the harness had said its list changed when this read began. */
  readonly change: number;
}
const useLists = create<Readonly<Record<string, Listed>>>(() => ({}));
const reading = new Set<string>();
const keyOf = (harness: ComposerRuntime, profile: string | null | undefined): string => `${harness} ${profile ?? ""}`;

/** kept: the list the server has already, joined to the person's own models as they are now, which asks no harness. */
async function listOf(harness: ComposerRuntime, profile: string | null, kept = false): Promise<NativeModels> {
  const query = new URLSearchParams({ harness, ...(profile ? { profile } : {}), ...(kept ? { kept: "1" } : {}) });
  const response = await fetch(`/api/models?${query.toString()}`, { cache: "no-store", headers: { accept: "application/json" } });
  const answer = await response.json().catch(() => null) as { readonly status?: unknown } | null;
  return { ...nativeModelsOf(answer, response.ok, { runtime: harness, provider: null }), profile: learnStatus(answer?.status)?.id ?? null };
}
joins.add(() => {
  for (const [key, held] of Object.entries(useLists.getState())) {
    if (held.models.state.state !== "ready") continue;
    const [harness, profile] = key.split(" ") as [ComposerRuntime, string];
    listOf(harness, profile || null, true).then(models => {
      if (models.state.state === "ready" && useLists.getState()[key] === held) useLists.setState({ [key]: { ...held, models } });
    }, () => {});
  }
});

async function readHarnessModels(harness: ComposerRuntime, profile: string | null, change: number): Promise<void> {
  const key = keyOf(harness, profile);
  const held = useLists.getState()[key];
  const ready = held?.models.state.state === "ready";
  if (reading.has(key) || (ready && held.change === change && Date.now() - held.readAtMs < KEEP_MS)) return;
  reading.add(key);
  let models: NativeModels;
  try {
    models = await listOf(harness, profile);
  } catch (error) {
    models = nativeModelsOf({ error: error instanceof Error ? error.message : null }, false, { runtime: harness, provider: null });
  } finally {
    reading.delete(key);
  }
  // A draft in the harness's own profile becomes a thread that names it. What was read is that profile's list by its name too, so the
  // composer goes on with it, and a follow-up typed at once still has its model.
  const keys = profile === null && models.profile ? [key, keyOf(harness, models.profile)] : [key], readAtMs = Date.now();
  useLists.setState(lists => Object.fromEntries(keys.map(each => {
    const before = lists[each]?.models;
    return [each, { models: before?.state.state === "ready" && models.state.state !== "ready" ? { ...before, profile: models.profile ?? before.profile ?? null } : models, readAtMs, change }];
  })));
  // The list changed while it was read, as when two providers of OpenCode are connected one right after the other.
  const now = trebellStore.getState().modelChanges[harness] ?? 0;
  if (now !== change) void readHarnessModels(harness, profile, now);
}

/** What the window has of a harness's models, or null. It reads nothing. */
export const useHeldModels = (harness: ComposerRuntime, profile: string | null): NativeModels | null => useLists(state => state[keyOf(harness, profile)]?.models ?? null);
/** Reads a harness's models, unless a list of them is here that is fresh. */
export const readModelsOf = (harness: ComposerRuntime, profile: string | null): void => void readHarnessModels(harness, profile, trebellStore.getState().modelChanges[harness] ?? 0);
/** What takes a harness's models away: its account, its key or its program is not there. A harness that only does not answer now keeps the list it gave. */
const GONE: readonly HarnessStatus["state"][] = ["signed-out", "no-key", "not-installed", "wrong-version"];
const NO_LIST = { state: "failed", reason: null } as const;

/**
 * The list for a composer that shows this harness and profile. A failed one is tried again once the app has checked its setup again, or once
 * the harness is ready. One that was read counts for as long as the harness can use it (HARNESS-KEY-01 c).
 * profile: null for the harness's own, undefined while the thread's is not known yet, so no other profile is asked in its place.
 */
export function useHarnessModels(harness: ComposerRuntime, profile: string | null | undefined): NativeModels {
  const refresh = useStore(setup, state => state.refresh);
  // The settings keep each model's Thinking, Speed and options under Native's provider too, as the classic UI does.
  const provider = useStore(setup, state => state.provider);
  const change = useTrebell(state => state.modelChanges[harness] ?? 0);
  const wanted = harness !== "native" && profile !== undefined && refresh !== "checking";
  const models = useLists(state => state[keyOf(harness, profile)]?.models ?? LOADING_MODELS);
  const status = useStatus(models.profile), works = status?.state === "ready", gone = status !== null && !status.available && GONE.includes(status.state);
  useEffect(() => { if (wanted) void readHarnessModels(harness, profile, change); }, [wanted, harness, profile, refresh, change, works]);
  return useMemo(() => ({ ...models, ...(gone && models.state.state === "ready" ? { state: NO_LIST } : {}), provider }), [models, provider, gone]);
}
