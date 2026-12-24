import type { TurnError } from "../protocol/wire";
import { t } from "../strings/strings";

// What is known of a used-up allowance beside the harness's own words (CONV-LIMIT-01, WIRE-LIMIT-01): which one it is, when it resets, and
// who could go on sooner by adding credits.

type UsageLimit = NonNullable<NonNullable<TurnError>["limit"]>;

const HOUR = 60;
const DAY = 24 * HOUR;

function usedWords(minutes: number): string {
  if (minutes >= 28 * DAY) return t("conv.limit.month");
  if (minutes === 7 * DAY) return t("conv.limit.week");
  if (minutes === DAY) return t("conv.limit.day");
  const [id, unit] = minutes % DAY === 0 ? (["conv.limit.days", DAY] as const) : minutes % HOUR === 0 ? (["conv.limit.hours", HOUR] as const) : (["conv.limit.minutes", 1] as const);
  return t(id, { count: minutes / unit });
}

/** When the allowance is back, as the person's own clock and calendar have it: the time alone for today, else with the day. */
function resetWords(atMs: number, nowMs: number, locale?: string): string {
  const at = new Date(atMs);
  const time = new Intl.DateTimeFormat(locale, { timeStyle: "short" }).format(at);
  if (at.toDateString() === new Date(nowMs).toDateString()) return t("conv.limit.resetsToday", { time });
  const day = new Intl.DateTimeFormat(locale, atMs - nowMs < 6 * DAY * 60_000 ? { weekday: "long" } : { day: "numeric", month: "long" }).format(at);
  return t("conv.limit.resetsOn", { day, time });
}

/** The sentences under a limit's line, or none where the harness said nothing beyond its words. */
export function limitWords(limit: UsageLimit | undefined, harness: string, nowMs: number, locale?: string): string {
  if (!limit) return "";
  return [
    limit.windowMins === null ? "" : usedWords(limit.windowMins),
    limit.resetsAtMs === null ? "" : resetWords(limit.resetsAtMs, nowMs, locale),
    limit.more === "self" ? t("conv.limit.more.self", { harness }) : limit.more === "owner" ? t("conv.limit.more.owner") : "",
  ].filter(Boolean).join(" ");
}
