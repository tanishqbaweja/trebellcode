import { createReads } from "../reads";
import { askSettings, savedListeners } from "../values";

// What Trebell Code keeps on this computer, as the server counts it (SETTINGS-STORAGE-01).

export interface Held {
  readonly attachments: { readonly count: number; readonly bytes: number };
  readonly terminalHistory: { readonly count: number };
  readonly worktrees: { readonly managed: number };
  readonly database: { readonly bytes: number; readonly emptyBytes: number; readonly threads: number };
  readonly usage: { readonly records: number; readonly firstAtMs: number | null };
  /** Whether any rule is set that a cleaning goes by, here, in Git or in a project. */
  readonly ruled: boolean;
  /** Whether the rule for old steps waits, because the database is still small. */
  readonly stepsWait: boolean;
}
export const ROUTE = "/api/storage-cleanup";
const ask = (url: string): Promise<unknown> => askSettings((to, init) => fetch(to, init), url);
export const held = createReads(async () => (await ask(ROUTE)) as Held);
/** How many threads a rule of so many days would take steps from now. */
export const stepsDue = async (days: string): Promise<number> => ((await ask(`${ROUTE}?stepsAfterDays=${days}`)) as { readonly steps: { readonly threads: number } }).steps.threads;

/** How many usage records keeping them for so many days would delete now (USAGE-HISTORY-01). */
export const usageDue = async (days: string): Promise<number> => ((await ask(`/api/usage/keep?days=${days}`)) as { readonly records: number }).records;

// A rule that was saved is one a cleaning goes by.
savedListeners.add(patch => { if (("storageCleanup" in patch || "worktreeCleanup" in patch || "usageKeepDays" in patch) && held.store.getState().answer !== null) void held.read(); });
