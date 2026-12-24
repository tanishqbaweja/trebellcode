import type { Job } from "../../protocol/wire";
import { learnJob } from "../../settings/job/jobs";
import { held, type Held } from "../../settings/storage/held";

// What the gallery's page of Settings draws of Storage and of slow actions without a server (SETTINGS-STORAGE-01, SETTINGS-JOB-01).

export const SAMPLE_HELD: Held = {
  attachments: { count: 48, bytes: 214_748_364 }, terminalHistory: { count: 12 }, worktrees: { managed: 3 }, database: { bytes: 2_469_606_195, emptyBytes: 712_376_320, threads: 1840 },
  usage: { records: 4211, firstAtMs: 1_751_328_000_000 }, ruled: true, stepsWait: false,
};
const MINUTE = 60_000;
export const SAMPLE_KIND = "storage.shrink";
const job = (sample: string, more: Partial<Job>): Job => ({
  id: `job-${sample}`, kind: SAMPLE_KIND, target: sample, state: "running", step: null, percent: null, startedAtMs: Date.now(), endedAtMs: null, canCancel: true, needs: null, result: null, error: null, ...more,
});
const ended = { startedAtMs: Date.now() - MINUTE, endedAtMs: Date.now(), canCancel: false } as const;
/** A job in each state, told apart by what it is about. */
export const SAMPLE_JOBS: readonly Job[] = [
  job("waiting", { state: "waiting", step: "Waiting until the cleaning is done" }),
  job("running", { step: "Giving back empty space", percent: 42, startedAtMs: Date.now() - 2 * MINUTE }),
  job("page", { state: "needs-you", step: "Waiting for the browser", needs: { open: "https://example.com/sign-in", paste: true, show: null } }),
  job("code", { state: "needs-you", step: "Waiting for the browser", needs: { open: "https://example.com/device", paste: false, show: "WDJB-MJHT" } }),
  job("done", { ...ended, state: "done", result: {} }),
  job("failed", { ...ended, state: "failed", error: { code: null, message: "The program stopped with an error: disk is full." } }),
  job("cancelled", { ...ended, state: "cancelled" }),
];

/** Puts the samples where the section and the lines read. */
export function drawSampleStorage(): void {
  held.store.setState({ answer: SAMPLE_HELD, readAtMs: Date.now() });
  for (const each of SAMPLE_JOBS) learnJob(each);
}
