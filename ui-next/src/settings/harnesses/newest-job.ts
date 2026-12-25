import { useStore } from "zustand";
import type { Job } from "../../protocol/wire";
import { jobRuns, jobs, type ShownKind } from "../job/jobs";

// Which slow action a harness's row shows of the several there can be: the newest that runs, else the one that ended last.

type Target = Readonly<Record<string, string>>;
const targetOf = (target: Job["target"]): Target => (target !== null && typeof target === "object" ? (target as Target) : {});
/** Whether a slow action, by its kind and what it is about, is one that a row shows. */
export type Fits = (kind: string, target: Target) => boolean;

export const useNewestJob = (fits: Fits): Job | null =>
  useStore(jobs, ({ known }) => Object.values(known).filter(({ kind, target }) => fits(kind, targetOf(target))).sort((a, b) => Number(jobRuns(a)) - Number(jobRuns(b)) || a.startedAtMs - b.startedAtMs).at(-1) ?? null);

const readKey = (key: string): { readonly kind: ShownKind; readonly target: Target } => {
  const [kind, target] = JSON.parse(key) as [ShownKind, readonly (readonly [string, string])[] | null];
  return { kind, target: Object.fromEntries(target ?? []) };
};
/** One that the server refused to start at all. */
export function useRefusedJob(fits: Fits): { readonly kind: ShownKind; readonly target: Target } | null {
  const key = useStore(jobs, ({ refused }) => Object.keys(refused).find(each => { const { kind, target } = readKey(each); return fits(kind, target); }) ?? null);
  return key === null ? null : readKey(key);
}
