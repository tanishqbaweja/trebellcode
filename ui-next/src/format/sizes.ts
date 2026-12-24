import { t } from "../strings/strings";

const KB = 1024;
const MB = KB * 1024;
const GB = MB * 1024;

// How a size reads (PRIN-VOICE-02, SETTINGS-TIME-01): 640 KB, 2.4 MB, 2.3 GB: whole kilobytes below a megabyte, one decimal from a megabyte
// on. A size is rounded once, at the step it reads in, so 1,023.9 KB reads 1.0 MB rather than 1024 KB, and 1,023.96 MB reads 1.0 GB. The unit
// is a string of its own (format.size.*), so the number alone is worked out here. A size that is missing or negative is no size.
export function formatSize(bytes: number | null | undefined): string {
  if (typeof bytes !== "number" || !Number.isFinite(bytes) || bytes < 0) return t("format.size.unknown");
  if (bytes === 0) return t("format.size.kilobytes", { value: "0" });
  const kilobytes = Math.max(1, Math.round(bytes / KB));
  if (kilobytes < 1024) return t("format.size.kilobytes", { value: String(kilobytes) });
  const megabytes = (bytes / MB).toFixed(1);
  if (Number(megabytes) < 1024) return t("format.size.megabytes", { value: megabytes });
  return t("format.size.gigabytes", { value: (bytes / GB).toFixed(1) });
}
