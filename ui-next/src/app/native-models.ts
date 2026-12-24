import { useEffect } from "react";
import { create } from "zustand";
import { LOADING_MODELS, nativeModelsOf, type NativeModels } from "../composer/catalog";
import { discardStartupModels, NATIVE_MODELS, workspaceFetch } from "./startup-reads";

// Trebell Native's catalog, whichever harness the app has active. A ready one belongs to one provider. A failed read can be tried again
// when another composer opens.
// revision tells a read that began before a change that it brings nothing; resets, that a composer has to read the list.
export const useCatalog = create(() => ({
  models: LOADING_MODELS, revision: 0, resets: 0, reading: false, available: true, provider: null as string | null, mismatched: false,
}));

// Check the parsed provider, including the one named only in metadata. A list with no provider of its own uses the confirmed one.
function forProvider(models: NativeModels, provider: string | null): NativeModels | null {
  if (!provider || models.provider === provider) return models;
  return models.provider ? null : { ...models, provider };
}

/** Another provider, or a key that came or went. A read started before it must not replace the new list, even if it answers last. */
export function resetNativeModels(available: boolean, provider: string | null): void {
  discardStartupModels();
  const models = available ? LOADING_MODELS : nativeModelsOf(null, true);
  useCatalog.setState(state => ({ models, available, provider, revision: state.revision + 1, resets: state.resets + 1, reading: false, mismatched: false }));
}

/** The list of the provider picked in Settings, as the answer to a pick, a key or a test gives it. available: that provider has a key. */
export function takeNativeModels(models: NativeModels, provider: string, available = true): void {
  discardStartupModels();
  useCatalog.setState(state => ({ models, available, provider, revision: state.revision + 1, reading: false, mismatched: false }));
}

/** A thread's first list may beat bootstrap. Keep a matching read, and retry a rejected list once on the next refresh. */
export function confirmNativeProvider(provider: string | null): void {
  const state = useCatalog.getState();
  const models = forProvider(state.models, provider);
  if (state.mismatched || !models) resetNativeModels(state.available, provider);
  else if (state.provider !== provider) useCatalog.setState({ provider, models });
}

async function readNativeModels(): Promise<void> {
  const source = useCatalog.getState();
  if (source.reading || !source.available || source.models.state.state === "ready") return;
  useCatalog.setState({ reading: true });
  let models: NativeModels;
  try {
    const response = await workspaceFetch(NATIVE_MODELS, { headers: { accept: "application/json" } });
    models = nativeModelsOf(await response.json().catch(() => null), response.ok);
  } catch (error) {
    models = nativeModelsOf({ error: error instanceof Error ? error.message : null }, false);
  }
  const current = useCatalog.getState();
  if (source.revision !== current.revision) return;
  const scoped = forProvider(models, current.provider);
  useCatalog.setState({ models: scoped ?? nativeModelsOf(null, true), reading: false, mismatched: scoped === null });
}

/** The list for a composer. A new draft that goes to another harness reads none until the person picks Trebell Native for it. */
export function useNativeModels(key: string, wanted = true): NativeModels {
  const resets = useCatalog(state => state.resets);
  useEffect(() => { if (wanted) void readNativeModels(); }, [key, resets, wanted]);
  return useCatalog(state => state.models);
}
