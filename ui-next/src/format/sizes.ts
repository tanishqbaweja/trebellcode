import { t } from "../strings/strings";

const KB = 1024;
const MB = 1024 * 1024;

// How a file's size reads (PRIN-VOICE-02): 640 KB, 2.4 MB: whole kilobytes below a megabyte, one decimal from a megabyte on. A size is
// rounded once, at the step it reads in, so 1,023.9 KB reads 1.0 MB rather than 1024 KB. The unit is a string of its own
// (format.size.*), so the number alone is worked out here.
export function formatSize(bytes: number): string {
  const size = Math.max(0, Number.isFinite(bytes) ? bytes : 0);
  if (size === 0) return t("format.size.kilobytes", { value: "0" });
  const kilobytes = Math.max(1, Math.round(size / KB));
  if (kilobytes < 1024) return t("format.size.kilobytes", { value: String(kilobytes) });
  return t("format.size.megabytes", { value: (size / MB).toFixed(1) });
}
