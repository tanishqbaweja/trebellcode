import { createStore } from "zustand/vanilla";
import { confirmNativeProvider, resetNativeModels } from "../app/native-models";
import { discardStartupModels } from "../app/startup-reads";
import { trebellStore } from "../store/store";

interface Setup {
  harness: string | null;
  instanceId: string | null;
  environmentId: string | null | undefined;
  /** The classic model settings key includes the selected provider even for an external harness. */
  pickProvider: string | null;
  status: string;
  ready: boolean;
  starting: boolean;
  needsKey: boolean;
  provider: string | null;
  providerName: string | null;
  switching: boolean;
  switchError: string | null;
  refresh: "checking" | "current" | "failed";
}

export const setup = createStore<Setup>(() => ({
  harness: null, instanceId: null, environmentId: undefined, pickProvider: null, status: "", ready: false, starting: false, needsKey: false, provider: null, providerName: null, switching: false, switchError: null, refresh: "checking",
}));

/** Keep the last visible catalog during a reconnect, but never send on its authority. */
export function nativeSendBlock(state: Setup): "checking" | "unconfirmed" | "inactive" | null {
  if (state.refresh === "failed") return "unconfirmed";
  if (state.refresh === "checking") return "checking";
  return state.harness === "native" ? null : "inactive";
}

/** Recheck at dispatch too, in case selection changed between render and the press. */
export function canSendNative(provider: string | null): boolean {
  const state = setup.getState();
  return !state.switching && !nativeSendBlock(state) && state.ready && !state.needsKey && (!state.provider || state.provider === provider);
}
let generation = 0;
let refreshPending = false;

const record = (value: unknown): Record<string, unknown> => value && typeof value === "object" ? value as Record<string, unknown> : {};
const text = (value: unknown): string | null => typeof value === "string" && value.trim() ? value : null;

async function get(url: string, signal?: AbortSignal): Promise<Record<string, unknown>> {
  const response = await fetch(url, { signal, headers: { accept: "application/json" } });
  if (!response.ok) throw new Error();
  return record(await response.json());
}

/** Provider definitions supply the display name, not a second opinion about the active harness or its readiness. */
async function readProviderName(provider: string | null, requested: number): Promise<void> {
  try {
    const { selected, providers } = await get("/api/providers");
    if (requested !== generation || !Array.isArray(providers)) return;
    const id = provider ?? text(selected);
    const match = providers.find(item => record(item).id === id);
    setup.setState({ providerName: text(record(match).name) ?? id });
  } catch {
    // Keep the provider id if the list cannot be read. A later bootstrap will try again.
  }
}

function applyBootstrap(data: Record<string, unknown>, catalog?: unknown): void {
  const { agentRuntimeStatus: detail } = data;
  keepVersion(data.version);
  const harness = text(data.agentRuntime);
  if (!harness) return;
  const status = text(detail) ?? text(record(detail).message) ?? "";
  const starting = record(detail).serverStarting === true;
  const ready = data.agentRuntimeReady === true;
  const needsKey = harness === "native" && data.providerReady === false;
  const provider = harness === "native" ? text(data.provider) : null;
  const previous = setup.getState();
  const providerName = provider && provider === previous.provider ? previous.providerName : null;
  const changed = previous.harness !== harness || previous.provider !== provider || previous.ready !== ready || previous.needsKey !== needsKey;
  const unavailable = harness === "native" && (!ready || needsKey);
  // A thread may already be reading the first catalog. Only a change of scope or unusable setup invalidates that read.
  if (catalog || (changed && (previous.harness !== null || unavailable))) resetNativeModels(!unavailable, catalog, provider);
  else confirmNativeProvider(provider);
  const environmentId = data.activeEnvironment === null ? null : text(record(data.activeEnvironment).id) ?? undefined;
  setup.setState({ harness, instanceId: text(data.agentRuntimeInstanceId), environmentId, pickProvider: text(data.provider),
    status, ready, starting, needsKey, provider, providerName, refresh: "current", switchError: changed ? null : previous.switchError });
  if (provider && !providerName) void readProviderName(provider, generation);
}

async function fetchBootstrap(signal?: AbortSignal) {
  try {
    const data = await get("/api/bootstrap", signal);
    return text(data.agentRuntime) ? data : null;
  } catch {
    // An unavailable server is not evidence of a missing provider key.
    return null;
  }
}

function keepVersion(version: unknown): void {
  if (typeof version === "string" && trebellStore.getState().connection.serverVersion === null) trebellStore.getState().patchConnection({ serverVersion: version });
}

/** Returning from the classic UI or reconnecting can bring a new key or a newly available harness. Keep the last answer during a drop. */
export async function readBootstrap(): Promise<void> {
  if (setup.getState().switching) {
    refreshPending = true;
    return;
  }
  await refreshBootstrap();
}

async function refreshBootstrap(): Promise<void> {
  const requested = ++generation;
  setup.setState({ refresh: "checking" });
  const data = await fetchBootstrap(AbortSignal.timeout(60_000));
  if (generation !== requested) return;
  if (data) applyBootstrap(data);
  else setup.setState({ refresh: "failed" });
}

export type StartupFailure = { kind: "state"; reason: string } | { kind: "no-server" };
const noServer: StartupFailure = { kind: "no-server" };

// Check the snapshot and discard it. The feed, projects and settings each have their own source. Only the server's public
// message for an unreadable file belongs on the screen, never the rest of an error response or a parser's exception.
async function checkState(signal: AbortSignal): Promise<StartupFailure | null> {
  const response = await fetch("/api/state", { signal, cache: "no-store", headers: { accept: "application/json" } });
  if (response.status !== 503 && !response.ok) return noServer;
  const body = await response.json() as Record<string, unknown>;
  if (response.status === 503 && body?.["code"] === "STATE_FILE_UNREADABLE") {
    return { kind: "state", reason: typeof body["error"] === "string" ? body["error"] : "" };
  }
  const settings = body?.["settings"];
  return response.ok && Array.isArray(body?.["projects"]) && settings && typeof settings === "object" && !Array.isArray(settings) ? null : noServer;
}

/** A missing state or a file error blocks startup. Once the state answers, a slow catalog alone is not an outage. */
export async function checkStartup(cancel?: AbortSignal, onSlow?: (signal: AbortSignal) => Promise<boolean>): Promise<StartupFailure | null> {
  const controller = new AbortController();
  const signal = cancel ? AbortSignal.any([controller.signal, cancel]) : controller.signal;
  let timer: number | undefined;
  const deadline = new Promise<StartupFailure>(resolve => {
    timer = window.setTimeout(() => resolve(noServer), 8_000);
  });
  try {
    const bootstrap = fetchBootstrap(signal).then(data => {
      // The gallery's error report can draw before the state answers. Only the public version is independent of that check.
      if (data && !signal.aborted) keepVersion(data.version);
      return data;
    });
    const failure = await Promise.race([checkState(signal), deadline]);
    if (failure) return failure;
    const first = await Promise.race([bootstrap, deadline]);
    if (first === noServer && onSlow) {
      // The original answer can still win while the page checks whether the server is reachable.
      const reachable = await Promise.race([bootstrap, onSlow(signal)]);
      if (!reachable) return noServer;
    }
    const data = await bootstrap;
    if (!data || signal.aborted) return noServer;
    applyBootstrap(data);
    return null;
  } catch {
    return noServer;
  } finally {
    window.clearTimeout(timer);
    controller.abort();
  }
}

/** Only the Home button selects a harness. Keep the previous one until the server confirms the change, even across a focus read. */
export async function switchToNative(): Promise<void> {
  const { harness, switching } = setup.getState();
  if (!harness || harness === "native" || switching) return;
  ++generation;
  // A thread can open while the selection is still awaiting its catalog. It must read from the new scope, not the startup one.
  discardStartupModels();
  setup.setState({ switching: true, switchError: null });
  try {
    const response = await fetch("/api/agent-runtimes", {
      method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action: "select", runtime: "native" }),
    });
    const answer = record(await response.json());
    const error = text(answer.error);
    const selected = record(answer.selected);
    const inline = record(answer.bootstrap);
    const refused = [answer.selectedRuntime, selected.runtime, inline.agentRuntime].some(id => id && id !== "native");
    if (!response.ok || error || answer.ok === false || answer.selected === false || refused) {
      throw new Error(error ?? text(record(selected.status).message) ?? "");
    }
    // The GUI server includes both reads in its reply. A selection alone is not a bootstrap.
    const bootstrap = inline.agentRuntime ? inline : await get("/api/bootstrap");
    if (bootstrap.agentRuntime !== "native") throw new Error();
    const catalog = record(answer.catalog);
    applyBootstrap(bootstrap, catalog.agentRuntime === "native" ? catalog : undefined);
  } catch (error) {
    // A failed selection must not strand a refresh it superseded or accept its old provider as confirmed.
    if (setup.getState().refresh === "checking") refreshPending = true;
    setup.setState({ switchError: error instanceof Error ? error.message : "" });
  } finally {
    // A focus or reconnect can be newer than the selection snapshot. Coalesce those reads before either composer can send.
    while (refreshPending) {
      refreshPending = false;
      await refreshBootstrap();
    }
    setup.setState({ switching: false });
  }
}
