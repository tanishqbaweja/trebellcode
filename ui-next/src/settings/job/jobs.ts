import { createStore } from "zustand/vanilla";
import type { Job } from "../../protocol/wire";
import { harnessWords } from "../../sidebar/rows";
import { whyNot, whyNotSignedIn } from "../harnesses/failures";
import type { Words } from "../table";
import { askSettings } from "../values";
import { failedJobs } from "./failed";

// The slow actions the server runs, as this window knows them (SETTINGS-JOB-01, WIRE-JOB-01). The server gives those it has as a window comes or
// comes back, and then sends each whole as it changes, to every window: all of them show the same. This comes after the app's first load.

interface JobKind {
  /** What it is called while it goes, on its button and in a notice. */
  readonly name: (target: Job["target"]) => Words;
  /** The setting whose row shows how it goes. */
  readonly setting: (target: Job["target"]) => string;
  /** Why it failed, for a notice, where the window has words of its own for that. */
  readonly why?: (error: NonNullable<Job["error"]>, target: Job["target"]) => string;
}
const harnessIn = (target: Job["target"]): string => String((target as { readonly harness?: unknown } | null)?.harness ?? "");
/** A slow action of a harness's program, which its row shows (HARNESS-INSTALL-01). */
const ofHarness = (id: "harnesses.job.install" | "harnesses.job.update" | "harnesses.job.remove"): JobKind => ({
  name: target => ({ id, values: { harness: harnessWords(harnessIn(target)) } }),
  setting: target => `harnesses.${harnessIn(target)}`,
  why: (error, target) => {
    const { words, said } = whyNot(error, harnessWords(harnessIn(target)));
    return [words, said].filter(Boolean).join(" ");
  },
});
/** Signing in to a harness (HARNESS-SIGNIN-01). One that names a provider connects OpenCode to it. */
const signIn: JobKind = {
  name: target => ({ id: "settings.job.name.signIn", values: { name: harnessWords(harnessIn(target)) } }),
  setting: target => `harnesses.${harnessIn(target)}`,
  why: (error, target) => {
    const { words, said } = whyNotSignedIn(error, harnessWords(harnessIn(target)));
    return [words, said].filter(Boolean).join(" ");
  },
};
/** The jobs this window can show. A chapter adds its own. */
const JOB_KINDS = {
  "storage.clean": { name: () => ({ id: "settings.job.name.clean" }), setting: () => "storage.now" },
  "storage.shrink": { name: () => ({ id: "settings.job.name.shrink" }), setting: () => "storage.shrink" },
  "harness.install": ofHarness("harnesses.job.install"),
  "harness.update": ofHarness("harnesses.job.update"),
  "harness.remove": ofHarness("harnesses.job.remove"),
  "harness.signIn": signIn,
} as const satisfies Readonly<Record<string, JobKind>>;
export type ShownKind = keyof typeof JOB_KINDS;
/** What this window knows of a kind of job, or nothing of one it does not show. */
export const kindOf: { (kind: ShownKind): JobKind; (kind: string): JobKind | undefined } = (kind: string) => (JOB_KINDS as Readonly<Record<string, JobKind>>)[kind]!;

export interface Jobs {
  /** The newest job of each kind and target, by jobKey. */
  readonly known: Readonly<Record<string, Job>>;
  /** Why one could not even start, until it is started again. */
  readonly refused: Readonly<Record<string, string>>;
}
export const jobs = createStore<Jobs>(() => ({ known: {}, refused: {} }));

export const jobKey = (kind: string, target: Job["target"] = null): string =>
  JSON.stringify([kind, target !== null && typeof target === "object" ? Object.entries(target).sort(([a], [b]) => (a < b ? -1 : 1)) : target]);
export const jobRuns = (job: Job | null | undefined): boolean => job?.endedAtMs === null;
export const without = <Value,>(record: Readonly<Record<string, Value>>, key: string): Readonly<Record<string, Value>> => Object.fromEntries(Object.entries(record).filter(([name]) => name !== key));

/** Takes back what the notices say of a job. */
const unsay = (key: string): void => { if (failedJobs.getState()[key]) failedJobs.setState(without(failedJobs.getState(), key), true); };

// How many rows on screen show each job. They say themselves how it ends.
const rows = new Map<string, number>();
/** A row shows this job, until the function it gives is called. */
export function showJob(key: string): () => void {
  rows.set(key, (rows.get(key) ?? 0) + 1);
  unsay(key);
  return () => void rows.set(key, rows.get(key)! - 1);
}

/** Takes in a job as the server gives it. Nothing follows an end, and a job never gives way to an older one. */
export function learnJob(job: Job): void {
  const key = jobKey(job.kind, job.target), held = jobs.getState().known[key];
  if (held && (held.id === job.id ? !jobRuns(held) : held.startedAtMs > job.startedAtMs)) return;
  jobs.setState(({ known, refused }) => ({ known: { ...known, [key]: job }, refused: without(refused, key) }));
  if (jobRuns(job)) unsay(key);
  // One this window saw running, whose end no row says, is the notices'. What Trebell Code began by itself makes none.
  const kind = kindOf(job.kind as string);
  if (kind && job.state === "failed" && !job.self && held?.id === job.id && (rows.get(key) ?? 0) === 0) {
    failedJobs.setState({ [key]: { name: kind.name(job.target), reason: job.error ? (kind.why?.(job.error, job.target) ?? job.error.message) : "", setting: kind.setting(job.target) } });
  }
}
/** Takes in what an answer or a frame gives as a job, if it is one. */
export function learnFrom(answer: unknown): void {
  const job = (answer as { readonly job?: Partial<Job> | null } | null)?.job;
  if (typeof job?.id === "string" && typeof job.kind === "string") learnJob(job as Job);
}

export const askJobs = (url: string, body?: unknown): Promise<unknown> => askSettings((to, init) => fetch(to, init), url, body);
/** Reads the jobs there are, as the window comes, and after each drop, in which it was told of none. */
export async function readJobs(): Promise<void> {
  const answer = (await askJobs("/api/jobs").catch(() => null)) as { readonly jobs?: unknown } | null;
  if (Array.isArray(answer?.jobs)) for (const job of answer.jobs) learnFrom({ job });
}
