import { times as now, type Times } from "../format/times";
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
function resetWords(atMs: number, nowMs: number, times: Times): string {
  const time = times.clock(atMs);
  if (new Date(atMs).toDateString() === new Date(nowMs).toDateString()) return t("conv.limit.resetsToday", { time });
  return t("conv.limit.resetsOn", { day: times.comingDay(atMs, nowMs), time });
}

/** The sentences under a limit's line, or none where the harness said nothing beyond its words. */
export function limitWords(limit: UsageLimit | undefined, harness: string, nowMs: number, times: Times = now()): string {
  if (!limit) return "";
  return [
    limit.windowMins === null ? "" : usedWords(limit.windowMins),
    limit.resetsAtMs === null ? "" : resetWords(limit.resetsAtMs, nowMs, times),
    limit.more === "self" ? t("conv.limit.more.self", { harness }) : limit.more === "owner" ? t("conv.limit.more.owner") : "",
  ].filter(Boolean).join(" ");
}
