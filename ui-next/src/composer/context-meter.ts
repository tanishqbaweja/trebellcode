import { formatTokens } from "../format/tokens";
import type { TokenUsage } from "../protocol/wire";
import { t } from "../strings/strings";

// The context meter (COMPOSER-CONTEXT-01): how full the model's context window is, as a whole share (PRIN-VOICE-02), the last model
// call's input over the window (WIRE-USAGE-01; Native's reading is its last answered request, not the turn's sum). Its tooltip gives
// the tokens that call read against the window and the turn's total so far. With no window known, the meter reads the tokens alone.

/** A thread's reading: the share in whole percent (null with no window known), the last call's input, the window and the turn's total. */
export interface ContextReading {
  readonly share: number | null;
  readonly used: number;
  readonly window: number | null;
  readonly total: number;
}

/** The reading of a usage frame; null with no usage, or for a call that read nothing. */
export function contextReading(usage: TokenUsage | null): ContextReading | null {
  const used = usage?.last.inputTokens ?? 0;
  if (!usage || !(used > 0)) return null;
  const window = typeof usage.modelContextWindow === "number" && usage.modelContextWindow > 0 ? usage.modelContextWindow : null;
  return { share: window === null ? null : Math.min(100, Math.round((used / window) * 100)), used, window, total: usage.total.totalTokens };
}

/** What the meter shows: the share ("18%"), or with no window known the tokens ("49.1k"). A number only, as a clock is. */
export function contextShown(reading: ContextReading): string {
  return reading.share === null ? formatTokens(reading.used) : `${String(reading.share)}%`;
}

/** The meter's tooltip: the tokens the last call read against the window, and the turn's total so far. */
export function contextTip(reading: ContextReading): string {
  const used = formatTokens(reading.used);
  const total = formatTokens(reading.total);
  return reading.window === null ? t("composer.context.tipNoWindow", { used, total }) : t("composer.context.tip", { used, window: formatTokens(reading.window), total });
}
