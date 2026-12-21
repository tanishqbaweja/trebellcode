// Start these GETs beside the state check (LEDGER-PERF-25). Keep each attempt's responses private until both core reads
// succeed. The usual readers then take their own response once, including any failure, without changing how they parse it.
let available: Map<string, { request: Promise<Response>; controller: AbortController }> | undefined;

export function prepareWorkspaceReads(signal: AbortSignal): () => void {
  const pending: NonNullable<typeof available> = new Map();
  for (const path of ["/api/projects", "/api/settings", "/api/models"]) {
    const controller = new AbortController();
    const request = fetch(path, { signal: AbortSignal.any([signal, controller.signal]), headers: { accept: "application/json" } });
    // A read can fail before its reader mounts, or be cancelled without ever having a reader.
    void request.catch(() => {});
    pending.set(path, { request, controller });
  }
  return () => { available = pending; };
}

/** A model request belongs to the harness that started it, even if no composer has consumed it yet. */
export function discardStartupModels(): void {
  available?.get("/api/models")?.controller.abort();
  available?.delete("/api/models");
}

export function workspaceFetch(url: string, init?: RequestInit): Promise<Response> {
  const first = !init?.method && available?.get(url);
  if (!first) return fetch(url, init);
  available?.delete(url);
  return first.request;
}
