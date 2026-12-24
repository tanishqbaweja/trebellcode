import { createStore } from "zustand/vanilla";
import { confirmNativeProvider, resetNativeModels } from "../app/native-models";
import type { ProviderRow } from "../app/providers";
import { learnStatus, type HarnessStatus } from "../harness/status";
import { trebellStore } from "../store/store";

interface Setup {
  /** The app's default harness, which the classic UI runs. Here it is only where a first new thread starts. */
  harness: string | null;
  /** Its profile, by which the window knows its state (harness/status.ts); null while the server says nothing of one. */
  profile: string | null;
  firstRunDone: boolean;
  environmentId: string | null | undefined;
  status: string;
  ready: boolean;
  starting: boolean;
  /** The provider Trebell Native calls and whether it lacks its key, whichever harness is the default. Every harness's saved model choices are kept under that provider. */
  provider: string | null;
  providerName: string | null;
  needsKey: boolean;
  /** Every provider with the state of its key, as last read; null before that. */
  providers: readonly ProviderRow[] | null;
  refresh: "checking" | "current" | "failed";
}

export const setup = createStore<Setup>(() => ({
  harness: null, profile: null, firstRunDone: false, environmentId: undefined, status: "", ready: false, starting: false, provider: null, providerName: null, needsKey: false, providers: null, refresh: "checking",
}));

/**
 * The app's default harness where it says something about the person. Every fresh install names Codex without anyone having chosen it, so
 * Codex counts once the first run is done. Any other default was picked.
 */
export const defaultStart = (state: Pick<Setup, "harness" | "firstRunDone">): string | null => (state.harness === "codex" && !state.firstRunDone ? null : state.harness);

/** Keep the last visible catalog during a reconnect, but never send on its authority. */
export function nativeSendBlock(state: Setup): "checking" | "unconfirmed" | null {
  if (state.refresh === "failed") return "unconfirmed";
  return state.refresh === "checking" ? "checking" : null;
}

/** Trebell Native runs in the app itself. Only its own check, made while it is the default harness, or a missing key can hold it up. */
const nativeUsable = (state: Pick<Setup, "needsKey" | "harness" | "ready">): boolean => !state.needsKey && (state.harness !== "native" || state.ready);

/** Recheck at dispatch too, in case the provider changed between render and the press. */
export function canSendNative(provider: string | null): boolean {
  const state = setup.getState();
  if (nativeSendBlock(state)) return false;
  // A thread or a draft on another provider than the one picked goes by that one's own key.
  return provider === null || state.provider === null || provider === state.provider ? nativeUsable(state) : state.providers?.find(row => row.id === provider)?.hasKey !== false;
}
let generation = 0;

const record = (value: unknown): Record<string, unknown> => value && typeof value === "object" ? value as Record<string, unknown> : {};
const text = (value: unknown): string | null => typeof value === "string" && value.trim() ? value : null;

async function get(url: string, signal?: AbortSignal): Promise<Record<string, unknown>> {
  const response = await fetch(url, { signal, headers: { accept: "application/json" } });
  if (!response.ok) throw new Error();
  return record(await response.json());
}

/** Provider definitions supply the display name, not a second opinion about the active harness or its readiness. */
async function readProviderName(provider: string | null, requested: number): Promise<void> {
  const known = setup.getState().providers;
  try {
    const { selected, providers } = await get("/api/providers");
    // What this window learned meanwhile, from a key it saved or a pick, is newer.
    if (requested !== generation || !Array.isArray(providers) || setup.getState().providers !== known) return;
    const id = provider ?? text(selected);
    const match = providers.find(item => record(item).id === id);
    setup.setState({ providerName: text(record(match).name) ?? id, providers: providers as ProviderRow[] });
  } catch {
    // Keep the provider id if the list cannot be read. A later bootstrap will try again.
  }
}

/** Which providers have a key now, as the server knows it, whichever window saved or removed one. No provider is asked. */
export const readKeys = (): Promise<void> => readProviderName(setup.getState().provider, generation);

function applyBootstrap(data: Record<string, unknown>): void {
  const { agentRuntimeStatus: detail } = data;
  keepVersion(data.version);
  const harness = text(data.agentRuntime);
  if (!harness) return;
  const status = text(detail) ?? text(record(detail).message) ?? "";
  const starting = record(detail).serverStarting === true;
  const ready = data.agentRuntimeReady === true;
  const provider = text(data.provider);
  const needsKey = data.providerReady === false;
  const previous = setup.getState();
  const providerName = provider && provider === previous.provider ? previous.providerName : null;
  const environmentId = data.activeEnvironment === null ? null : text(record(data.activeEnvironment).id) ?? undefined;
  const next: Partial<Setup> & Pick<Setup, "needsKey" | "harness" | "ready"> = { harness, profile: learnStatus(data.harnessStatus)?.id ?? null, firstRunDone: data.onboardingComplete === true, environmentId, status, ready, starting, provider, providerName, needsKey, refresh: "current" };
  const usable = nativeUsable(next);
  // A thread may already be reading the first catalog. Only another provider or an unusable setup invalidates that read.
  if (previous.harness === null ? !usable : previous.provider !== provider || nativeUsable(previous) !== usable) resetNativeModels(usable, provider);
  else confirmNativeProvider(provider);
  setup.setState(next);
  if (provider && (!providerName || previous.needsKey !== needsKey)) void readProviderName(provider, generation);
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

// This window's own requests for another provider or key of Trebell Native. What they answer is taken as it is, so what the server tells of it
// meanwhile is no news here.
export const nativeAsks = new Set<unknown>();
/** Trebell Native's status, as the server tells it: another window picked another provider, or its key came or went (WIRE-HARNESS-01). */
export function followNative({ provider, state }: HarnessStatus): void {
  const shown = setup.getState();
  if (nativeAsks.size === 0 && (provider !== shown.provider || (state === "no-key") !== shown.needsKey)) void readBootstrap();
}

/** Returning from the classic UI or reconnecting can bring a new key or a newly available harness. Keep the last answer during a drop. */
export async function readBootstrap(): Promise<void> {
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
