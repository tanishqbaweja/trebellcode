import { createStore } from "zustand";
import { learnStatus } from "../../harness/status";
import { askSettings } from "../values";

// The harnesses of this computer, as the server lists them (HARNESS-LIST-01). The list comes at once with what is known of each, and the
// checks that are due go on behind it: each tells the window as it ends (harness/status.ts).

export interface HarnessDefinition {
  readonly id: string;
  readonly name: string;
  readonly off: boolean;
  /** The settings it has, by their names in its row. */
  readonly settings: readonly string[];
  /** How one that is not here is installed: with what, the command that runs, the host a download comes from, and its maker's page where that says how. */
  readonly installWith?: "npm" | "installer" | "download" | "page" | null;
  readonly installCommand?: string | null;
  readonly installHost?: string | null;
  readonly installPage?: string | null;
  /** How it signs in: to one account, or to one or more model providers. */
  readonly signInWith?: "account" | "providers" | null;
  /** It can sign in with a code to type in place of a page that comes back here. */
  readonly signInCode?: boolean;
}
export interface HarnessProfile {
  readonly id: string;
  readonly kind: string;
  readonly displayName?: string | null;
  /** The harness's own command to sign in, as it is typed in a terminal. */
  readonly signInCommand?: string | null;
  /** What it runs on, for one that can run on a key, and the providers whose key that can be (HARNESS-KEY-01). */
  readonly signIn?: { readonly method: "sign-in" | "api-key"; readonly keys: readonly { readonly provider: string }[] } | null;
  /** The address of an OpenCode server of the person's own. */
  readonly serverUrl?: string | null;
}
interface HarnessList {
  readonly state: "unread" | "failed" | "ready";
  /** Why the last read failed, or empty. What was read before it stays. */
  readonly reason: string;
  readonly definitions: readonly HarnessDefinition[];
  readonly profiles: readonly HarnessProfile[];
}
export const harnessList = createStore<HarnessList>(() => ({ state: "unread", reason: "", definitions: [], profiles: [] }));

export const ROUTE = "/api/agent-runtimes";
const listOf = <Item extends { readonly id: string }>(value: unknown): readonly Item[] => (Array.isArray(value) ? value.filter((item): item is Item => typeof item?.id === "string") : []);
// The newest read decides what shows, whichever answer comes last.
let reads = 0;

async function ask<Answer>(url: string, body?: unknown): Promise<Answer> {
  return (await askSettings((to, init) => fetch(to, init), url, body)) as Answer;
}
const failed = (error: unknown): void => harnessList.setState(({ state }) => ({ state: state === "ready" ? state : "failed", reason: error instanceof Error ? error.message : String(error) }));

/** Reads the list. refresh asks every harness again, and finds one that was installed since Trebell Code started. */
export async function readHarnesses(refresh = false): Promise<void> {
  const read = ++reads;
  try {
    const answer = await ask<{ readonly definitions?: unknown; readonly instances?: unknown; readonly statuses?: unknown }>(`${ROUTE}?as=known${refresh ? "&refresh=1" : ""}`);
    for (const status of listOf(answer.statuses)) learnStatus(status);
    if (read === reads) harnessList.setState({ state: "ready", reason: "", definitions: listOf(answer.definitions), profiles: listOf(answer.instances) });
  } catch (error) {
    if (read === reads) failed(error);
  }
}

/** Asks one harness again, whether it is switched off or not. */
export async function checkHarness(profile: string): Promise<void> {
  try {
    learnStatus((await ask<{ readonly status?: unknown }>(ROUTE, { action: "probe", instanceId: profile, refresh: true })).status);
  } catch (error) {
    failed(error);
  }
}
