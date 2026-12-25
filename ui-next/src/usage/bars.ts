import { HARNESS_SENDERS } from "../../../src/relay-thread-view.mjs";
import type { UsageSums } from "../protocol/wire";

// The bars of Usage's chart (USAGE-CHART-01): what stretch of time each stands for, the scale beside them, and how high each of their parts is.

/** The one part of a bar all harnesses the person added share. */
export const ADDED = "added";
/** The parts of a bar in their order, from its foot. */
const PARTS: readonly string[] = [...HARNESS_SENDERS, ADDED];
export const partOf = (harness: string): string => ((HARNESS_SENDERS as readonly string[]).includes(harness) ? harness : ADDED);
/** Harnesses in the usual order, with those the person added at the end by their names. */
export const inOrder = (harnesses: Iterable<string>): readonly string[] =>
  [...harnesses].sort((a, b) => PARTS.indexOf(partOf(a)) - PARTS.indexOf(partOf(b)) || a.localeCompare(b, "en"));

export type Unit = "cost" | "tokens";
export type By = "hour" | "day" | "week" | "month";
export type Bar = UsageSums["bars"][number];
export type Spent = Bar["harnesses"][string];

/** What several parts came to together. A cost is null while none of them is known. */
export const together = (all: readonly Spent[]): Spent => all.reduce<Spent>(
  (sum, { tokens, cost, about, noPrice }) => ({ tokens: sum.tokens + tokens, cost: cost === null ? sum.cost : (sum.cost ?? 0) + cost, about: sum.about || about, noPrice: sum.noPrice + noPrice }),
  { tokens: 0, cost: null, about: false, noPrice: 0 },
);
export const amountOf = ({ tokens, cost }: Spent, unit: Unit): number => (unit === "tokens" ? tokens : (cost ?? 0));

/** The narrowest and the widest a bar is, and the room between two that are wide enough for it. */
const NARROW = 2, WIDE = 24, GAP = 2, GAP_FROM = 6;
/** How wide each bar's place is in a chart of this width, and the bar in it. Both are whole, so that all bars look alike. */
export function widthOf(width: number, count: number): { readonly place: number; readonly bar: number } {
  const place = Math.max(NARROW, Math.floor(width / Math.max(1, count)));
  return { place, bar: Math.min(WIDE, place - GAP >= GAP_FROM ? place - GAP : place) };
}

/** Days added up by the week or the month of the viewer's calendar. first: the day a week begins on, 1 for Monday to 7 for Sunday. */
function addUp(days: readonly Bar[], by: "week" | "month", first: number): readonly Bar[] {
  const stretches = new Map<number, Bar[]>();
  for (const day of days) {
    const at = new Date(day.startMs), into = (at.getDay() - (first % 7) + 7) % 7;
    const start = new Date(at.getFullYear(), at.getMonth(), by === "month" ? 1 : at.getDate() - into).getTime();
    const held = stretches.get(start);
    if (held) held.push(day);
    else stretches.set(start, [day]);
  }
  return [...stretches.values()].map(all => ({
    startMs: all[0]!.startMs,
    harnesses: Object.fromEntries([...new Set(all.flatMap(({ harnesses }) => Object.keys(harnesses)))].map(harness => [harness, together(all.flatMap(({ harnesses }) => harnesses[harness] ?? []))])),
  }));
}
/** The bars as they fit into a chart of this width: hours and days as they come, or days by the week, or by the month, where they would be too narrow. */
export function barsFor({ by, bars }: { readonly by: UsageSums["by"]; readonly bars: readonly Bar[] }, width: number, first: number): { readonly by: By; readonly bars: readonly Bar[] } {
  const fits = (all: readonly Bar[]): boolean => all.length * NARROW <= width;
  if (by === "hour" || fits(bars)) return { by, bars };
  const weeks = addUp(bars, "week", first);
  return fits(weeks) ? { by: "week", bars: weeks } : { by: "month", bars: addUp(bars, "month", first) };
}
/** The day a week begins on in the region of a language, 1 for Monday to 7 for Sunday. */
export function firstDayOf(language: string | undefined): number {
  if (!language) return 1;
  const region = new Intl.Locale(language) as Intl.Locale & { readonly weekInfo?: { readonly firstDay: number }; readonly getWeekInfo?: () => { readonly firstDay: number } };
  return (region.getWeekInfo?.() ?? region.weekInfo)?.firstDay ?? 1;
}

/** Which bars have their day under them: the first, the last, and as many between as stand room apart, at even steps from the last. place: how wide a bar's place is. */
export function labelled(count: number, place: number, room: number): readonly number[] {
  const step = Math.max(1, Math.ceil(room / place)), all: number[] = [];
  for (let at = count - 1; at > 0 && at * place >= room; at -= step) all.unshift(at);
  return count === 0 ? [] : [0, ...all];
}

/** The three or four round numbers beside the bars, nought first. The last is no less than most. whole: there are no parts of one, as of tokens. */
export function scaleOf(most: number, whole: boolean): readonly number[] {
  if (most <= 0) return [0];
  const power = 10 ** Math.floor(Math.log10(most));
  let best: { readonly step: number; readonly steps: number } | null = null;
  for (const steps of [2, 3]) {
    const step = [0.1, 0.2, 0.25, 0.5, 1, 2, 2.5, 5].map(part => part * power).find(each => each * steps >= most * (1 - 1e-9) && (!whole || Number.isInteger(each)));
    if (step !== undefined && (best === null || step * steps < best.step * best.steps)) best = { step, steps };
  }
  const { step, steps } = best ?? { step: 1, steps: 2 };
  return Array.from({ length: steps + 1 }, (_, at) => step * at);
}

/** A part of a bar as it is drawn. */
export interface Drawn {
  readonly part: string;
  readonly height: number;
}
/**
 * The parts of one bar from its foot, in whole pixels, where top is as high as the chart. What is there is 2 px high at least, and the parts stand
 * 2 px apart. One that has no pixel of its own is left out: the tooltip names it.
 */
export function drawBar(amounts: Readonly<Record<string, number>>, top: number, height: number): readonly Drawn[] {
  const all = PARTS.flatMap(part => ((amounts[part] ?? 0) > 0 ? [{ part, amount: amounts[part]! }] : [])), sum = all.reduce((total, { amount }) => total + amount, 0);
  if (sum <= 0 || top <= 0) return [];
  const tall = Math.min(height, Math.max(NARROW, Math.round((sum / top) * height)));
  let kept = all.filter(({ amount }) => (amount / sum) * tall >= 1);
  // Each needs a pixel, and the room to the next one.
  while (kept.length > 1 && kept.length + GAP * (kept.length - 1) > tall) kept = kept.toSpliced(kept.indexOf(kept.reduce((least, each) => (each.amount < least.amount ? each : least))), 1);
  if (kept.length === 0) kept = [all.reduce((most, each) => (each.amount > most.amount ? each : most))];
  const room = tall - GAP * (kept.length - 1), shares = kept.reduce((total, { amount }) => total + amount, 0);
  const drawn = kept.map(({ part, amount }) => ({ part, height: Math.max(1, Math.floor((amount / shares) * room)) }));
  // What rounding left over, or took too much, is the largest part's, where it shows least.
  const largest = drawn.reduce((most, each, at) => (each.height > drawn[most]!.height ? at : most), 0);
  drawn[largest]!.height += room - drawn.reduce((total, each) => total + each.height, 0);
  return drawn;
}
