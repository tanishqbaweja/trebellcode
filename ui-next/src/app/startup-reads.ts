// Start these GETs beside the state check (LEDGER-PERF-25). Keep each attempt's responses private until both core reads
// succeed. The usual readers then take their own response once, including any failure, without changing how they parse it.
export const NATIVE_MODELS = "/api/models?harness=native";
let available: Map<string, { request: Promise<Response>; controller: AbortController }> | undefined;

export function prepareWorkspaceReads(signal: AbortSignal, native: boolean): () => void {
  const pending: NonNullable<typeof available> = new Map();
  for (const path of ["/api/projects", "/api/settings", ...(native ? [NATIVE_MODELS] : [])]) {
    const controller = new AbortController();
    const request = fetch(path, { signal: AbortSignal.any([signal, controller.signal]), headers: { accept: "application/json" } });
    // A read can fail before its reader mounts, or be cancelled without ever having a reader.
    void request.catch(() => {});
    pending.set(path, { request, controller });
  }
  return () => { available = pending; };
}

/** A model list belongs to the provider it was read for, even if no composer has consumed it yet. */
export function discardStartupModels(): void {
  available?.get(NATIVE_MODELS)?.controller.abort();
  available?.delete(NATIVE_MODELS);
}

export function workspaceFetch(url: string, init?: RequestInit): Promise<Response> {
  const first = !init?.method && available?.get(url);
  if (!first) return fetch(url, init);
  available?.delete(url);
  return first.request;
}
