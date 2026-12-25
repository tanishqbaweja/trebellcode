import { useStore } from "zustand";
import type { HarnessStatus } from "../../harness/status";
import type { Job } from "../../protocol/wire";
import { jobRuns, jobs, type ShownKind } from "../job/jobs";

// Which slow action a harness's row shows of the several there can be: the newest that runs, else the one that ended last while its end still holds.

type Target = Readonly<Record<string, string>>;
const targetOf = (target: Job["target"]): Target => (target !== null && typeof target === "object" ? (target as Target) : {});
/** Whether a slow action, by its kind and what it is about, is one that a row shows. */
export type Fits = (kind: string, target: Target) => boolean;

export const useNewestJob = (fits: Fits): Job | null =>
  useStore(jobs, ({ known }) => Object.values(known).filter(({ kind, target }) => fits(kind, targetOf(target))).sort((a, b) => Number(jobRuns(a)) - Number(jobRuns(b)) || a.startedAtMs - b.startedAtMs).at(-1) ?? null);

/**
 * Whether what a sign-in came to holds no more: its account went, or another took its place, or somebody is signed in after it had failed with nobody signed
 * in (nobody), as from a terminal. What OpenCode is connected to its row says itself.
 */
export function isOver({ state, target }: Pick<Job, "state" | "target">, { state: now, account }: Pick<HarnessStatus, "state" | "account">, nobody: boolean): boolean {
  if (targetOf(target)["provider"] !== undefined) return state === "done";
  const another = account != null && account.own !== true;
  return state === "done" ? another || now === "signed-out" : state === "failed" && (another || (nobody && now === "ready"));
}

const readKey = (key: string): { readonly kind: ShownKind; readonly target: Target } => {
  const [kind, target] = JSON.parse(key) as [ShownKind, readonly (readonly [string, string])[] | null];
  return { kind, target: Object.fromEntries(target ?? []) };
};
/** One that the server refused to start at all. */
export function useRefusedJob(fits: Fits): { readonly kind: ShownKind; readonly target: Target } | null {
  const key = useStore(jobs, ({ refused }) => Object.keys(refused).find(each => { const { kind, target } = readKey(each); return fits(kind, target); }) ?? null);
  return key === null ? null : readKey(key);
}
