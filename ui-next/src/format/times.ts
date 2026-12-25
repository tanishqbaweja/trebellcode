import { useSyncExternalStore } from "react";

// Every clock time and date the UI writes (SETTINGS-TIME-01). Their words are the UI's language, and the region of this computer gives the
// order, the signs and the clock, so on a German region the UI reads "Thu, 24 Dec" and 17:46: the formats are made for English in that
// region. "Times" in Settings overrules the clock alone. A component that shows a time asks useTimes, and draws again when any of it changes.

export type Clock = "computer" | "12h" | "24h";
export const isClock = (value: unknown): value is Clock => value === "computer" || value === "12h" || value === "24h";

/** English as the region of a language writes it. A region without an English of its own takes Britain's, or America's where its own short date puts the month first. */
export function localeOf(language: string | undefined): string {
  let own: Intl.Locale;
  try {
    own = new Intl.Locale(language || "en-US").maximize();
  } catch {
    return "en-US";
  }
  const english = `en-${own.region ?? "US"}`;
  if (new Intl.DateTimeFormat(english).resolvedOptions().locale === english) return english;
  const first = new Intl.DateTimeFormat(own.baseName, { dateStyle: "short" }).formatToParts(0).find(part => part.type !== "literal");
  return first?.type === "month" ? "en-US" : "en-GB";
}

/** The region picked on this computer, and whether its clock has 12 hours: a person can change that alone. */
export interface Region {
  readonly locale: string;
  readonly hour12: boolean;
}

const DAY = 24 * 60 * 60_000;
let clock: Clock = "computer";
/** What the desktop app read of it. A browser tab knows its own first language alone. */
let region: Region | null = null;
/** The language of this computer, which names its region. */
export const language = (): string | undefined => region?.locale ?? (typeof navigator === "undefined" ? undefined : navigator.language);
let locale = localeOf(language());
let zone = "";
const formats = new Map<string, Intl.DateTimeFormat>();
const listeners = new Set<() => void>();

/** Looks again at how this computer writes times: its region and its time zone can change while the app is open. */
export function refreshTimes(): void {
  const nextLocale = localeOf(language());
  const nextZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const same = nextLocale === locale && (nextZone === zone || zone === "");
  zone = nextZone;
  if (same) return;
  locale = nextLocale;
  changed();
}
function changed(): void {
  formats.clear();
  current = timesIn();
  for (const listener of [...listeners]) listener();
}

/** Takes the region the desktop app read. */
export function setRegion(next: Region): void {
  const same = region?.hour12 === next.hour12;
  region = next;
  refreshTimes();
  if (!same) changed();
}
/** The clock to write with: the person's, or the computer's own where it is not the one its region has. */
function clockNow(): Clock {
  if (clock !== "computer" || !region) return clock;
  const own = new Intl.DateTimeFormat(locale, { hour: "numeric" }).resolvedOptions().hour12 === true;
  return own === region.hour12 ? "computer" : region.hour12 ? "12h" : "24h";
}

/** The clock the person picked in Settings. */
export function setClock(next: Clock): void {
  if (next === clock) return;
  clock = next;
  changed();
}

/** Whether a region writes 04:52 and not 4:52, which it forgets where a time is asked for by its parts. */
const leadingNought = (region: string | undefined): boolean =>
  new Intl.DateTimeFormat(region, { timeStyle: "short" }).formatToParts(new Date(2000, 0, 1, 4)).some(({ type, value }) => type === "hour" && value.length === 2);

// One format is made once for each way of writing: making one takes longer than using it a thousand times. The region's own styles carry its
// clock, a leading nought and all, so with another clock the time is asked for by its parts.
function formatOf(options: Intl.DateTimeFormatOptions, given?: string): Intl.DateTimeFormat {
  const key = `${given ?? ""} ${JSON.stringify(options)}`;
  let format = formats.get(key);
  if (!format) {
    const { timeStyle, dateStyle, ...parts } = options;
    const timed = timeStyle !== undefined || parts.hour !== undefined;
    const shown = given === undefined ? clockNow() : clock;
    const asked: Intl.DateTimeFormatOptions = !timed || shown === "computer" ? (parts.hour === undefined ? options : { ...options, hour: leadingNought(given ?? locale) ? "2-digit" : "numeric" }) : {
      ...(dateStyle ? { day: "numeric", month: "short", year: "numeric" } : {}), ...parts, minute: "2-digit",
      ...(shown === "12h" ? { hour: "numeric", hourCycle: "h12" } : { hour: "2-digit", hourCycle: "h23" }),
    };
    formats.set(key, (format = new Intl.DateTimeFormat(given ?? locale, asked)));
  }
  return format;
}
const written = (at: Date, options: Intl.DateTimeFormatOptions, given?: string): string => formatOf(options, given).format(at);

/** The ways to write a moment. */
export interface Times {
  /** 17:46. */
  readonly clock: (atMs: number) => string;
  /** 24 Dec 2026, 17:46, for a tooltip. */
  readonly full: (atMs: number) => string;
  /** 24 Dec, 17:46:09, for a line of a log: only there a time has seconds. */
  readonly log: (atMs: number) => string;
  /** Thu, 24 Dec. */
  readonly day: (atMs: number) => string;
  /** A date as a list shows it: the day and the month, and the year when it is not this year's. */
  readonly date: (atMs: number, nowMs: number) => string;
  /** A moment to come: the day of the week and the time within a week, else the date and the time. */
  readonly coming: (atMs: number, nowMs: number) => string;
  /** The day of a moment to come, without its time: Thursday within a week, else 24 December. */
  readonly comingDay: (atMs: number, nowMs: number) => string;
  /** A moment gone by: its time alone today, else the date with it. */
  readonly past: (atMs: number, nowMs: number) => string;
  /** From one day to another: 21 to 27 Dec, as the region writes that. */
  readonly days: (fromMs: number, toMs: number, nowMs: number) => string;
  /** A month of a year: Dec 2026. */
  readonly month: (atMs: number) => string;
}
/** The day and the month, with the year where one of the moments is of another than this. */
const dated = (nowMs: number, ...atMs: readonly number[]): Intl.DateTimeFormatOptions => ({ month: "short", day: "numeric", ...(atMs.every(at => new Date(at).getFullYear() === new Date(nowMs).getFullYear()) ? {} : { year: "numeric" }) });
/** The ways to write a moment, in the region of a language where a test names one. */
export const timesIn = (given?: string): Times => ({
  clock: atMs => written(new Date(atMs), { timeStyle: "short" }, given),
  full: atMs => written(new Date(atMs), { dateStyle: "medium", timeStyle: "short" }, given),
  log: atMs => written(new Date(atMs), { month: "short", day: "numeric", hour: "numeric", minute: "2-digit", second: "2-digit" }, given),
  day: atMs => written(new Date(atMs), { weekday: "short", day: "numeric", month: "short" }, given),
  date: (atMs, nowMs) => written(new Date(atMs), dated(nowMs, atMs), given),
  coming: (atMs, nowMs) => written(new Date(atMs), { ...(atMs - nowMs < 6 * DAY ? { weekday: "short" } : { month: "short", day: "numeric" }), hour: "numeric", minute: "2-digit" }, given),
  comingDay: (atMs, nowMs) => written(new Date(atMs), atMs - nowMs < 6 * DAY ? { weekday: "long" } : { day: "numeric", month: "long" }, given),
  past: (atMs, nowMs) => written(new Date(atMs), new Date(atMs).toDateString() === new Date(nowMs).toDateString() ? { timeStyle: "short" } : { ...dated(nowMs, atMs), hour: "numeric", minute: "2-digit" }, given),
  days: (fromMs, toMs, nowMs) => formatOf(dated(nowMs, fromMs, toMs), given).formatRange(new Date(fromMs), new Date(toMs)),
  month: atMs => written(new Date(atMs), { month: "short", year: "numeric" }, given),
});

let current = timesIn();
/** The ways to write a moment as they are now, for code that draws nothing itself. */
export const times = (): Times => current;
/**
 * The same for a component, which draws again when they change. It is a new object then, so what a component worked out with the old one is
 * worked out again.
 */
export const useTimes = (): Times => useSyncExternalStore(listener => { listeners.add(listener); return () => { listeners.delete(listener); }; }, times, times);
