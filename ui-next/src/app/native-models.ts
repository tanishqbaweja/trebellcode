import { useEffect, useSyncExternalStore } from "react";
import { LOADING_MODELS, nativeModelsOf, type NativeModels } from "../composer/catalog";

// Trebell Native's models for the app's composers (COMPOSER-SEND-01, COMPOSER-MODEL-01): the list the server answers GET /api/models
// with, read once for the page as the first thread's composer draws. A list that failed to load, or gave none to use, is read again the
// next time a thread opens, so a key or a harness set meanwhile is taken without a reload. Until the first answer the composer reads the
// models as loading.

let current: NativeModels = LOADING_MODELS;
let reading = false;
const listeners = new Set<() => void>();

function set(next: NativeModels): void {
  current = next;
  for (const listener of [...listeners]) listener();
}

/** Reads the list, unless one is on its way or the list read last is ready. */
export function readNativeModels(): void {
  if (reading || current.state.state === "ready") return;
  reading = true;
  void (async () => {
    try {
      const response = await fetch("/api/models", { headers: { accept: "application/json" } });
      const body: unknown = await response.json().catch(() => null);
      set(nativeModelsOf(body, response.ok));
    } catch (error) {
      set({ state: { state: "failed", reason: error instanceof Error && error.message ? error.message : null }, provider: null, models: [], defaultModel: null });
    } finally {
      reading = false;
    }
  })();
}

const subscribe = (listener: () => void): (() => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};
const read = (): NativeModels => current;

/**
 * Trebell Native's models as last read, for the composer of the thread open: read as it draws, and read again as each other thread opens
 * in it while the list read last is not ready (the screen stays drawn as a row or Back and Forward open another thread).
 */
export function useNativeModels(threadId: string): NativeModels {
  useEffect(() => readNativeModels(), [threadId]);
  return useSyncExternalStore(subscribe, read, read);
}
