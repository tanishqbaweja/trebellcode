import { t } from "../strings/strings";

// How a count of tokens reads (PRIN-VOICE-02): 950, 18.2k, 412k, 1.2M: one decimal below 100k, none from 100k to 1M, one from 1M on. A
// count is rounded once, at the step it reads in, so 99,960 reads 100k rather than 100.0k, and 999,600 reads 1.0M rather than 1000k.
// The unit's letter is a string of its own (format.tokens.*), so the number alone is worked out here.
export function formatTokens(count: number): string {
  const tokens = Math.max(0, Math.round(Number.isFinite(count) ? count : 0));
  if (tokens < 1_000) return String(tokens);
  const hundreds = Math.round(tokens / 100);
  if (hundreds < 1_000) return t("format.tokens.thousands", { value: (hundreds / 10).toFixed(1) });
  const thousands = Math.round(tokens / 1_000);
  if (thousands < 1_000) return t("format.tokens.thousands", { value: String(thousands) });
  return t("format.tokens.millions", { value: (Math.round(tokens / 100_000) / 10).toFixed(1) });
}
