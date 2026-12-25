import { createStore } from "zustand/vanilla";
import type { LatestTurns, UsageSums } from "../protocol/wire";
import { createReads } from "../settings/reads";
import { askSettings } from "../settings/values";
import { localStore, nextKey, readJson, writeNextJson } from "../storage/next-storage";
import type { Unit } from "./bars";

// What Usage shows (USAGE-WINDOW-01): the time and the place the person picked and how they left the window, which this browser keeps, and the two
// reads that hang on them, each for a part of its own.

export const USAGE_TIMES = ["24h", "7d", "30d", "90d", "1y", "all"] as const;
export type UsageTime = (typeof USAGE_TIMES)[number];
/** The person's own computer among the places. */
export const HERE = "local";

export interface UsageLook {
  readonly time: UsageTime;
  /** An environment's id, HERE, or null for everywhere. */
  readonly place: string | null;
  readonly unit: Unit;
  /** The harnesses the person took out of the chart, by what they are called there (partOf). */
  readonly hidden: readonly string[];
  /** Whether the numbers under the chart stand open. */
  readonly table: boolean;
}
const kept = (): Readonly<Record<string, unknown>> => {
  const held = readJson(localStore(), nextKey("usage"));
  return held !== null && typeof held === "object" ? (held as Readonly<Record<string, unknown>>) : {};
};
function lookKept(): UsageLook {
  const { time, place, unit, hidden, table } = kept();
  return {
    time: USAGE_TIMES.find(each => each === time) ?? "30d", place: typeof place === "string" && place !== "" ? place : null, unit: unit === "tokens" ? unit : "cost",
    hidden: Array.isArray(hidden) ? hidden.filter(each => typeof each === "string") : [], table: table === true,
  };
}
export const usageLook = createStore<UsageLook>(lookKept);

/** An answer with the pick it is for. */
export interface Picked<Answer> {
  readonly of: string;
  readonly answer: Answer;
}
const pickOf = ({ time, place }: Pick<UsageLook, "time" | "place">): string => `${time} ${place ?? ""}`;
/** Whether what was read is of another time or place than the one picked now. */
export const isBefore = (read: Picked<unknown> | null, look: UsageLook): boolean => read !== null && read.of !== pickOf(look);

const readsOf = <Answer,>(route: string) => createReads<Picked<Answer>>(async signal => {
  const look = usageLook.getState();
  const query = new URLSearchParams({ time: look.time, zone: Intl.DateTimeFormat().resolvedOptions().timeZone, ...(look.place === null ? {} : { place: look.place }) });
  return { of: pickOf(look), answer: (await askSettings((url, init) => fetch(url, { ...init, signal }), `${route}?${query.toString()}`)) as Answer };
});
/** The figures, the chart and the models, which come in one answer, so that they always agree. */
export const usageSums = readsOf<UsageSums>("/api/usage/summary");
export const latestTurns = readsOf<LatestTurns>("/api/usage/turns");

export function readUsage(): void {
  void usageSums.read();
  void latestTurns.read();
}
function readAnew(): void {
  void usageSums.anew();
  void latestTurns.anew();
}

/** What another chapter keeps beside it in the same place stays. */
export function setLook(change: Partial<UsageLook>): void {
  const before = usageLook.getState();
  usageLook.setState(change);
  const look = usageLook.getState();
  writeNextJson(localStore(), "usage", { ...kept(), ...look });
  if (pickOf(look) !== pickOf(before)) readAnew();
}
/** The window opens as it was left last, in this window or another. */
export const lookAgain = (): void => usageLook.setState(lookKept());

const NOTHING: UsageSums["tokens"] = { newInput: 0, storing: 0, stored: 0, output: 0, whole: 0, thinking: 0 };
/** Takes every record away. From then on nothing of before stands there, whatever comes of the next read (USAGE-HISTORY-01). It throws why it could not. */
export async function clearRecords(): Promise<void> {
  await askSettings((url, init) => fetch(url, { ...init, method: "DELETE" }), "/api/usage");
  readAnew();
  usageSums.store.setState(({ answer }) => ({ answer: answer && { ...answer, answer: {
    ...answer.answer, turns: 0, chatsOutside: 0, tokens: NOTHING, cost: { amount: 0, about: false, onPlans: 0, onPlansAbout: false }, saved: { amount: null, unknown: [] }, noPrice: { turns: 0, models: [] },
    oneNumber: { turns: 0, harnesses: [] }, noThinking: [], models: [], bars: answer.answer.bars.map(({ startMs }) => ({ startMs, harnesses: {} })), records: { ...answer.answer.records, count: 0, firstAtMs: null },
  } } }));
  latestTurns.store.setState(({ answer }) => ({ answer: answer && { ...answer, answer: { all: 0, turns: [] } } }));
}
