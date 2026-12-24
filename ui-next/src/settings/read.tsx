import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useTimes } from "../format/times";
import { pressOnce } from "../press/press-once";
import { t } from "../strings/strings";
import { focusControl } from "./focus";
import styles from "./SettingsBody.module.css";

// How a section that reads something stands (SETTINGS-ERROR-01): that it reads, once that takes longer than a moment; when it was read, with
// Refresh, at the section's head; or that it could not be read, with the reason and Retry, while what was read before stays.

const SLOW_MS = 200;
const STALE_MS = 60_000;

/** Whether something has gone on for longer than a moment. */
export function useSlow(going: boolean): boolean {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    if (!going) return;
    const timer = setTimeout(() => setSlow(true), SLOW_MS);
    return () => {
      clearTimeout(timer);
      setSlow(false);
    };
  }, [going]);
  return slow;
}

/** Reads as the section opens, and as the window gets the focus with the last read over a minute old. */
export function useRead(read: () => void, readAtMs: number | null): void {
  // eslint-disable-next-line react-hooks/exhaustive-deps -- Once as the section opens.
  useEffect(() => read(), []);
  useEffect(() => {
    const back = (): void => { if (readAtMs !== null && Date.now() - readAtMs > STALE_MS) read(); };
    window.addEventListener("focus", back);
    return () => window.removeEventListener("focus", back);
  }, [read, readAtMs]);
}

/**
 * A read that failed: what could not be read, why, and Retry, which stands there with the keyboard while it reads again. Each failure is said.
 * Once a read worked, the keyboard goes to what it brought.
 */
export function ReadFailed({ words, reason, reading, onRetry }: { readonly words: string; readonly reason: string; readonly reading: boolean; readonly onRetry: () => void }) {
  const [times, setTimes] = useState(0);
  const line = useRef<HTMLParagraphElement>(null);
  const was = useRef(reading);
  useEffect(() => {
    if (was.current && !reading) setTimes(count => count + 1);
    was.current = reading;
  }, [reading]);
  useLayoutEffect(() => {
    const around = line.current!.parentElement;
    return () => {
      if (line.current?.contains(document.activeElement)) queueMicrotask(() => { if (document.activeElement === document.body) focusControl(around); });
    };
  }, []);
  return (
    <p ref={line} className={styles.failure} role="alert" data-tb="settings.readFailed">
      <span key={times}>{times > 0 ? t("settings.readFailed.again") : words} {reason !== "" && <span data-tb-data="">{reason}</span>}</span>{" "}
      <button type="button" data-tb="settings.retry" onClick={pressOnce(() => { if (!reading) onRetry(); })}>{t("action.retry")}</button>
    </p>
  );
}

export interface SectionRead {
  readonly reading: boolean;
  /** When what shows was read; null before the first answer. */
  readonly readAtMs: number | null;
  readonly failed: string | null;
}
/** What a section says of its own read: at the window's head beside the section's name, and over its settings. */
export function ReadState({ read: { reading, readAtMs, failed }, words, onRead }: {
  readonly read: SectionRead;
  /** What it reads, and what could not be read. */
  readonly words: { readonly reading: string; readonly failed: string };
  readonly onRead: () => void;
}) {
  const times = useTimes();
  const slow = useSlow(reading);
  const head = typeof document === "undefined" ? null : document.getElementById("tb-settings-head");
  return (
    <>
      {head && readAtMs !== null && createPortal(
        <p className={styles.read}>
          {reading && slow ? <span role="status" data-tb="settings.refreshing">{t("action.refresh.doing")}</span> : <span data-tb="settings.readAt">{t("settings.readAt", { time: times.clock(readAtMs) })}</span>}
          <button type="button" className={styles.back} data-tb="settings.refresh" onClick={pressOnce(() => { if (!reading) onRead(); })}>{t("action.refresh")}</button>
        </p>, head)}
      {readAtMs === null && failed === null && slow && <p className={styles.quiet} role="status" data-tb="settings.reading">{words.reading}</p>}
      {failed !== null && <ReadFailed words={words.failed} reason={failed} reading={reading} onRetry={onRead} />}
    </>
  );
}
