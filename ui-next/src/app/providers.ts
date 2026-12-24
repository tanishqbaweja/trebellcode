import { createStore } from "zustand/vanilla";
import { nativeModelsOf } from "../composer/catalog";
import { nativeAsks, setup } from "../socket/bootstrap";
import { appSavedPicks } from "./app-settings";
import { takeNativeModels, useCatalog } from "./native-models";
import { dropList, keepList } from "./provider-models";

// The providers Trebell Native can call and their keys (PROVIDER-CHOOSE-01, PROVIDER-KEY-01), as Settings, the composer's picker and the
// notices show them: each with the state of its key, never a key. What a pick, a saved key or a test answers is taken as it is: neither the
// models nor the app's start are read again for it (LEDGER-PERF-29).

/** How the key in use did last. ok: false once its provider refused it, null where that could not be told. */
export interface KeyTest {
  readonly ok: boolean | null;
  readonly atMs: number;
  readonly status: number | null;
  readonly reason: string | null;
}
export interface ProviderRow {
  readonly id: string;
  readonly name: string;
  /** The maker's own interface, not a service that offers others' models. */
  readonly official: boolean;
  /** Its models are fixed here, and nobody is asked for them but to test a key. */
  readonly fixedModels: boolean;
  readonly hasKey: boolean;
  readonly keySource: "settings" | "environment" | null;
  readonly keyVariable: string | null;
  /** The variable whose key counts once the saved one is removed. */
  readonly variableBehind: string | null;
  /** Why the last key that was sent was not kept, while there is none in use. */
  readonly keyCheck: { readonly status: number | null; readonly message: string; readonly code: string; readonly reason: string | null } | null;
  readonly test: KeyTest | null;
  /** Who stands on the key: Trebell Native while the provider is the one picked, harness profiles, short texts, and how many threads work on it now. */
  readonly usedBy: { readonly native: boolean; readonly profiles: readonly string[]; readonly shortTexts: boolean; readonly threads: number };
}

/** What a read of the providers came to, beside the rows themselves (setup.providers). */
interface Read {
  readonly reading: boolean;
  readonly readAtMs: number | null;
  readonly failed: string | null;
  /** The file the keys are kept in cannot be read: the server's words, which name it and what to do. */
  readonly unreadable: string | null;
}
export const providersRead = createStore<Read>(() => ({ reading: false, readAtMs: null, failed: null, unreadable: null }));

const isRecord = (value: unknown): value is Readonly<Record<string, unknown>> => typeof value === "object" && value !== null && !Array.isArray(value);
const words = (error: unknown): string => (error instanceof Error ? error.message : String(error));
export const providerRow = (id: string | null): ProviderRow | null => setup.getState().providers?.find(row => row.id === id) ?? null;

/** Reads the providers with the state of their keys. The server knows them: no provider is asked. */
export async function readProviders(): Promise<void> {
  if (providersRead.getState().reading) return;
  providersRead.setState({ reading: true });
  try {
    const response = await fetch("/api/providers", { cache: "no-store", headers: { accept: "application/json" } });
    const answer: unknown = await response.json().catch(() => null);
    if (!response.ok || !isRecord(answer) || !Array.isArray(answer["providers"])) throw new Error(isRecord(answer) && typeof answer["error"] === "string" ? answer["error"] : String(response.status));
    setup.setState({ providers: answer["providers"] as ProviderRow[] });
    providersRead.setState({ reading: false, readAtMs: Date.now(), failed: null, unreadable: typeof answer["keysUnreadable"] === "string" ? answer["keysUnreadable"] : null });
  } catch (error) {
    providersRead.setState({ reading: false, failed: words(error) });
  }
}

/** Why a key was not kept, or a pick not made. */
export class ProviderRefusal extends Error {
  readonly code: string | null;
  /** The provider's own words, or what kept it from answering. */
  readonly reason: string | null;
  /** Whether a key saved before goes on working. */
  readonly kept: boolean;
  constructor(answer: Readonly<Record<string, unknown>>) {
    super(typeof answer["error"] === "string" ? answer["error"] : "");
    this.code = typeof answer["code"] === "string" ? answer["code"] : null;
    this.reason = typeof answer["reason"] === "string" ? answer["reason"] : null;
    this.kept = answer["kept"] === true;
  }
}

/** Takes what the server answered: the provider's row, its models, and for the one picked the app's own state of Trebell Native. */
function take(id: string, answer: Readonly<Record<string, unknown>>, tested: boolean): void {
  const row = answer["provider"] as ProviderRow, usable = answer["ready"] === true;
  const models = { ...nativeModelsOf(usable ? { ...answer, agentRuntime: "native" } : null, true), provider: id };
  const before = setup.getState(), selected = typeof answer["selected"] === "string" ? answer["selected"] : before.provider;
  const providers = (before.providers ?? []).map(each => (each.id === id ? row : { ...each, usedBy: { ...each.usedBy, native: each.id === selected } }));
  // Threads on the provider picked before go on with the list the window has of it.
  const { models: native } = useCatalog.getState();
  if (selected === id && before.provider !== null && before.provider !== id && native.state.state === "ready") keepList(before.provider, native);
  // A test that brought no list leaves the one there is.
  if (!tested || models.state.state === "ready") {
    if (!usable || selected === id) dropList(id);
    else keepList(id, models);
    if (selected === id) takeNativeModels(models, id, usable);
  }
  setup.setState({ providers, ...(selected === id ? { provider: id, providerName: row.name, needsKey: !usable, ...(before.harness === "native" ? { ready: usable, status: "" } : {}) } : {}) });
  if (isRecord(answer["settings"])) appSavedPicks.moved(answer["settings"]);
}

/** Asks the server for a pick, a key or a test of one provider. It throws a ProviderRefusal when nothing was done. */
async function ask(id: string, body: Readonly<Record<string, unknown>>): Promise<void> {
  nativeAsks.add(body);
  try {
    await send(id, body);
  } finally {
    nativeAsks.delete(body);
  }
}
async function send(id: string, body: Readonly<Record<string, unknown>>): Promise<void> {
  const response = await fetch("/api/providers", { method: "POST", headers: { "content-type": "application/json", accept: "application/json" }, body: JSON.stringify({ provider: id, answer: "native", ...body }) });
  const answer: unknown = await response.json().catch(() => null);
  if (!response.ok || !isRecord(answer) || !isRecord(answer["provider"])) {
    const refusal = new ProviderRefusal(isRecord(answer) ? answer : { error: String(response.status) });
    // With no key in use the server keeps why the one that was sent was refused, and so does the row.
    if (refusal.code === "key-refused" && !refusal.kept) setup.setState(({ providers }) => ({ providers: providers?.map(row => (row.id === id ? { ...row, keyCheck: { status: null, message: refusal.message, code: "key-refused", reason: refusal.reason } } : row)) ?? null }));
    throw refusal;
  }
  take(id, answer, body["test"] === true);
}
/** The provider new threads of Trebell Native use. */
export const pickProvider = (id: string): Promise<void> => ask(id, {});
/** Tries a key and keeps it once the provider answered to it. */
export const saveKey = (id: string, apiKey: string): Promise<void> => ask(id, { apiKey, select: false, apply: "next-message" });
export const removeKey = (id: string): Promise<void> => ask(id, { apiKey: "", select: false });
/** Tries the key in use again, and tells how it did. */
export async function testKey(id: string): Promise<KeyTest | null> {
  await ask(id, { test: true, select: false });
  return providerRow(id)?.test ?? null;
}
