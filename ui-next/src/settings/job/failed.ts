import { createStore } from "zustand/vanilla";
import type { Words } from "../table";

/** A slow action that failed while no row showed it: what it is called, why, and the setting whose row says it. */
export interface FailedJob {
  readonly name: Words;
  readonly reason: string;
  readonly setting: string;
}
/** Those the notices tell of (LAYOUT-NOTICES-01), by jobKey. They are all of the jobs that the app's first load needs: jobs.ts comes after it. */
export const failedJobs = createStore<Readonly<Record<string, FailedJob>>>(() => ({}));
