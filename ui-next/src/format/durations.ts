import { t } from "../strings/strings";

// How times read (PRIN-VOICE-02). A clock that runs reads 0:42, 12:05, 1:02:09 (minutes and seconds, hours once past an hour), as a
// number with no string of its own; a finished duration reads 42s, 3m 4s, 1h 2m (seconds dropped from an hour on) and "under 1s" below a
// second, each form a string of the module (format.duration.*), so the number alone is worked out here.

const two = (value: number): string => String(value).padStart(2, "0");

/** A running clock's reading for this many milliseconds, never below 0:00. */
export function clockText(ms: number): string {
  const total = Math.max(0, Math.floor((Number.isFinite(ms) ? ms : 0) / 1000));
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = total % 60;
  return hours > 0 ? `${String(hours)}:${two(minutes)}:${two(seconds)}` : `${String(minutes)}:${two(seconds)}`;
}

/** Whether a finished duration of this many milliseconds reads "under 1s". */
export function underSecond(ms: number): boolean {
  return !(ms >= 1000);
}

/** A finished duration of this many milliseconds, as a fold line or a step's tooltip says it. */
export function durationText(ms: number): string {
  if (underSecond(ms)) return t("format.duration.underSecond");
  const total = Math.round(ms / 1000);
  if (total < 60) return t("format.duration.seconds", { seconds: total });
  const allMinutes = Math.floor(total / 60);
  const seconds = total % 60;
  if (allMinutes < 60) return seconds > 0 ? t("format.duration.minutes", { minutes: allMinutes, seconds }) : t("format.duration.minutesOnly", { minutes: allMinutes });
  const hours = Math.floor(allMinutes / 60);
  const minutes = allMinutes % 60;
  return minutes > 0 ? t("format.duration.hours", { hours, minutes }) : t("format.duration.hoursOnly", { hours });
}
