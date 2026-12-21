import { useEffect } from "react";
import { create } from "zustand";
import { LOADING_MODELS, nativeModelsOf, type NativeModels } from "../composer/catalog";
import { discardStartupModels, workspaceFetch } from "./startup-reads";

// A ready catalog belongs to one harness and provider. A failed read can be tried again when another composer opens.
const useCatalog = create(() => ({
  models: LOADING_MODELS, revision: 0, reading: false, available: true, provider: null as string | null, mismatched: false,
}));

// Check the parsed provider, including the one named only in metadata. A list with no provider of its own uses the confirmed one.
function forProvider(models: NativeModels, provider: string | null): NativeModels | null {
  if (!provider || models.provider === provider) return models;
  return models.provider ? null : { ...models, provider };
}

/** A selection carries its own catalog. A read started before it must not replace it, even if it answers last. */
export function resetNativeModels(available: boolean, catalog?: unknown, provider: string | null = null): void {
  discardStartupModels();
  const inline = available && catalog ? forProvider(nativeModelsOf(catalog, true), provider) : null;
  const models = available ? inline ?? LOADING_MODELS : nativeModelsOf(null, true);
  useCatalog.setState(state => ({ models, available, provider, revision: state.revision + 1, reading: false, mismatched: false }));
}

/** A thread's first list may beat bootstrap. Keep a matching read, and retry a rejected list once on the next refresh. */
export function confirmNativeProvider(provider: string | null): void {
  const state = useCatalog.getState();
  const models = forProvider(state.models, provider);
  if (state.mismatched || !models) resetNativeModels(state.available, undefined, provider);
  else if (state.provider !== provider) useCatalog.setState({ provider, models });
}

async function readNativeModels(): Promise<void> {
  const source = useCatalog.getState();
  if (source.reading || !source.available || source.models.state.state === "ready") return;
  useCatalog.setState({ reading: true });
  let models: NativeModels;
  try {
    const response = await workspaceFetch("/api/models", { headers: { accept: "application/json" } });
    models = nativeModelsOf(await response.json().catch(() => null), response.ok);
  } catch (error) {
    models = nativeModelsOf({ error: error instanceof Error ? error.message : null }, false);
  }
  const current = useCatalog.getState();
  if (source.revision !== current.revision) return;
  const scoped = forProvider(models, current.provider);
  useCatalog.setState({ models: scoped ?? nativeModelsOf(null, true), reading: false, mismatched: scoped === null });
}

/** The palette can follow a composer's pending catalog without starting a read of its own. */
export function useModelsReady(): boolean {
  return useCatalog(state => state.models.state.state === "ready");
}

export function useNativeModels(threadId: string): NativeModels {
  const revision = useCatalog(state => state.revision);
  useEffect(() => { void readNativeModels(); }, [threadId, revision]);
  return useCatalog(state => state.models);
}
