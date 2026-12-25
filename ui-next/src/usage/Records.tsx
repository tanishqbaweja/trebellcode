import { useLayoutEffect, useRef, useState } from "react";
import { useTimes } from "../format/times";
import { pressOnce } from "../press/press-once";
import type { UsageSums } from "../protocol/wire";
import { openSettings } from "../settings/open";
import { useSlow } from "../settings/read";
import { Question } from "../shell/Question";
import { t } from "../strings/strings";
import { clearRecords } from "./reads";
import controls from "../settings/SettingsBody.module.css";
import styles from "./Usage.module.css";

/** Since when there are records, how long they are kept, and clearing them (USAGE-HISTORY-01). What is said is from the read of the sums. */
export function Records({ sums }: { readonly sums: UsageSums | null }) {
  const times = useTimes();
  const [asks, setAsks] = useState(false);
  const [clearing, setClearing] = useState(false);
  const [failed, setFailed] = useState<string | null>(null);
  const slow = useSlow(clearing);
  // The button goes with the records. The keyboard was on it, and goes on from the part's heading.
  const box = useRef<HTMLDivElement>(null), cleared = useRef(false);
  useLayoutEffect(() => {
    if (!cleared.current || clearing) return;
    cleared.current = false;
    if (document.activeElement === document.body) box.current?.parentElement?.querySelector<HTMLElement>("h3")?.focus({ preventScroll: true });
  });
  if (sums === null) return null;
  const { count, firstAtMs, keepDays } = sums.records;
  const clear = async (): Promise<void> => {
    setAsks(false);
    setClearing(true);
    setFailed(null);
    try {
      await clearRecords();
      cleared.current = true;
    } catch (error) {
      setFailed(error instanceof Error ? error.message : String(error));
    }
    setClearing(false);
  };
  return (
    <div ref={box} data-tb="usage.records" data-tb-count={count} data-tb-since={firstAtMs ?? undefined}>
      <p className={styles.quiet}>
        {firstAtMs === null ? t("usage.records.none") : <><span>{t("usage.records.since", { date: times.date(firstAtMs, sums.toMs) })}</span>{" "}<span>{keptWords(keepDays)}</span></>}{" "}
        <button type="button" className={controls.link} data-tb="usage.keepChange" onClick={pressOnce(() => openSettings("storage.usage"))}>{t("usage.records.change")}</button>
      </p>
      {(count > 0 || clearing || failed !== null) && (
        <button type="button" className={styles.button} data-tb="usage.clear" data-tb-state={clearing ? "clearing" : failed !== null ? "failed" : "idle"} aria-disabled={clearing || undefined} onClick={pressOnce(() => { if (!clearing) setAsks(true); })}>
          {t(clearing && slow ? "usage.records.clear.doing" : "usage.records.clear")}
        </button>
      )}
      {failed !== null && <p className={controls.failure} role="alert" data-tb="settings.error">{t("usage.records.clear.failed")} <span data-tb-data="">{failed}</span></p>}
      {asks && (
        <Question hook="dialog.clearUsage" heading={t("usage.records.clear.question", { count })} confirm={t("usage.records.clear")} onCancel={() => setAsks(false)} onConfirm={() => void clear()}>
          <p>{t("usage.records.clear.about")}</p>
        </Question>
      )}
    </div>
  );
}
const keptWords = (days: number | null): string => (days === null ? t("usage.records.always") : days % 365 === 0 ? t("usage.records.years", { count: days / 365 }) : t("usage.records.days", { count: days }));
