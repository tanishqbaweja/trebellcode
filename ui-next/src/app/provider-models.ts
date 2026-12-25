import { useEffect, useMemo } from "react";
import { create, useStore } from "zustand";
import { LOADING_MODELS, nativeModelsOf, type NativeModels } from "../composer/catalog";
import { setup } from "../socket/bootstrap";
import { takeNativeModels, useCatalog, useNativeModels } from "./native-models";
import { joins } from "./own-models";

// The models of every provider Trebell Native can call (PROVIDER-MODELS-01). The list of the one picked in Settings is native-models.ts's.
// Beside it a window keeps one for each other provider while the page is open, reads it only when a composer runs on it or the person
// opens it, and never shows one provider's for another's. A read that fails leaves the list before in place.

export interface ListedModels {
  readonly models: NativeModels;
  /** When the list was read, where that is known. */
  readonly readAtMs: number | null;
  readonly reading: boolean;
  /** Why the last read of it failed, while the list before stands; null once one worked. */
  readonly failed: string | null;
}
const UNREAD: ListedModels = Object.freeze({ models: LOADING_MODELS, readAtMs: null, reading: false, failed: null });
const useLists = create<Readonly<Record<string, ListedModels>>>(() => ({}));
// Counts what was taken or dropped of each provider, so a read that began before it brings nothing.
const turns = new Map<string, number>();
const turned = (provider: string): void => void turns.set(provider, (turns.get(provider) ?? 0) + 1);
const change = (provider: string, list: Partial<ListedModels>): void => useLists.setState(lists => ({ [provider]: { ...UNREAD, ...lists[provider], ...list } }));

/** A list that came with a pick, a saved key or a test, or that the window had already. */
export function keepList(provider: string, models: NativeModels): void {
  turned(provider);
  change(provider, { models, readAtMs: Date.now(), reading: false, failed: null });
}
/** A replaced or removed key takes its list along. */
export function dropList(provider: string): void {
  turned(provider);
  useLists.setState(({ [provider]: _dropped, ...rest }) => rest, true);
}

/** Reads a provider's models, once at a time. again: also where there is a list already. */
export async function readProviderModels(provider: string, again = false): Promise<void> {
  const held = useLists.getState()[provider];
  if (held?.reading || (!again && held?.models.state.state === "ready")) return;
  const turn = turns.get(provider) ?? 0;
  change(provider, { reading: true });
  let models: NativeModels;
  try {
    const response = await fetch(`/api/models?harness=native&provider=${encodeURIComponent(provider)}`, { cache: "no-store", headers: { accept: "application/json" } });
    const answer = await response.json().catch(() => null) as { readonly ready?: unknown } | null;
    models = nativeModelsOf(answer, response.ok);
    // The answer says whether there is a key, which another window may have saved or removed since.
    if (response.ok && answer) setup.setState(({ providers }) => ({ providers: providers?.map(row => (row.id === provider && row.hasKey !== (answer.ready === true) ? { ...row, hasKey: !row.hasKey } : row)) ?? null }));
  } catch (error) {
    models = nativeModelsOf({ error: error instanceof Error ? error.message : null }, false);
  }
  if (turn !== (turns.get(provider) ?? 0)) return;
  const own = models.provider !== null && models.provider !== provider ? nativeModelsOf(null, false) : { ...models, provider };
  const picked = setup.getState().provider === provider, before = picked ? useCatalog.getState().models : useLists.getState()[provider]?.models;
  const failed = own.state.state === "failed" ? (own.state.reason ?? "") : null;
  if (failed !== null && before?.state.state === "ready") return change(provider, { reading: false, failed });
  change(provider, { models: own, readAtMs: Date.now(), reading: false, failed });
  if (picked) takeNativeModels(own, provider);
}

joins.add(() => {
  const picked = setup.getState().provider, native = useCatalog.getState().models;
  const held = new Map(Object.entries(useLists.getState()).filter(([, { models }]) => models.state.state === "ready").map(([id]) => [id, turns.get(id) ?? 0]));
  if (picked !== null && native.state.state === "ready") held.set(picked, turns.get(picked) ?? 0);
  for (const [provider, turn] of held) {
    fetch(`/api/models?harness=native&provider=${encodeURIComponent(provider)}&kept=1`, { cache: "no-store", headers: { accept: "application/json" } }).then(async response => {
      const models = { ...nativeModelsOf(await response.json().catch(() => null), response.ok), provider };
      if (models.state.state !== "ready" || turn !== (turns.get(provider) ?? 0)) return;
      if (useLists.getState()[provider]) change(provider, { models });
      if (provider === setup.getState().provider && useCatalog.getState().models === native) takeNativeModels(models, provider);
    }).catch(() => {});
  }
});

/** What the window has of a provider's models. It reads nothing. */
export function useListOf(provider: string): ListedModels {
  const picked = useStore(setup, state => state.provider === provider);
  const native = useCatalog();
  const listed = useLists(state => state[provider]) ?? UNREAD;
  return picked ? { ...listed, models: native.models, reading: listed.reading || native.reading } : listed;
}

/** The other providers with a key, each with what the window has of its models: what a picker offers under the ones of the provider in use. */
export function useOtherLists(rows: readonly { readonly id: string; readonly hasKey: boolean }[], inUse: string | null): readonly { readonly id: string; readonly models: NativeModels }[] {
  const picked = useStore(setup, state => state.provider);
  const native = useCatalog(state => state.models);
  const lists = useLists();
  return useMemo(() => rows.filter(({ id, hasKey }) => hasKey && id !== inUse).map(({ id }) => ({ id, models: id === picked ? native : (lists[id]?.models ?? LOADING_MODELS) })), [rows, inUse, picked, native, lists]);
}

/**
 * The models of the provider a composer runs on: null for the one picked in Settings. key: the composer's, so another one that opens tries
 * a list that failed again.
 */
export function useProviderModels(provider: string | null, key: string, wanted = true): NativeModels {
  const picked = useStore(setup, state => state.provider);
  const other = provider !== null && picked !== null && provider !== picked ? provider : null;
  const own = useNativeModels(key, wanted && other === null);
  useEffect(() => { if (wanted && other !== null) void readProviderModels(other); }, [wanted, other, key]);
  const listed = useLists(state => (other === null ? null : (state[other]?.models ?? LOADING_MODELS)));
  // Until the window knows which one is picked, its list can be another provider's than the thread's.
  return listed ?? (provider !== null && own.provider !== null && own.provider !== provider ? LOADING_MODELS : own);
}
