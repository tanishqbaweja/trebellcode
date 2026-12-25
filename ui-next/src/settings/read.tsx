import { useEffect, useLayoutEffect, useRef, useState, type Ref, type RefObject } from "react";
import { useTimes } from "../format/times";
import { pressOnce } from "../press/press-once";
import { t } from "../strings/strings";
import { Aside } from "./Aside";
import { focusControl } from "./focus";
import type { SectionRead } from "./reads";
import styles from "./SettingsBody.module.css";

// How a section that reads something stands (SETTINGS-ERROR-01): that it reads, once that takes longer than a moment; when it was read, with
// Refresh, at the section's head; or that it could not be read, with the reason and Retry, while what was read before stays. The reads
// themselves are kept by reads.ts.

const SLOW_MS = 200;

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

/**
 * A read that failed: what could not be read, why, and Retry, which stands there with the keyboard while it reads again. Each failure after a press is said.
 * Once a read worked, the keyboard goes to onward, or else to what the read brought.
 */
export function ReadFailed({ words, reason, reading, onRetry, onward }: {
  readonly words: string;
  readonly reason: string;
  readonly reading: boolean;
  readonly onRetry: () => void;
  readonly onward?: RefObject<HTMLElement | null>;
}) {
  // How often it failed again after a press. A read that went by itself, as when the section opens, is no answer to the person.
  const [times, setTimes] = useState(0);
  const pressed = useRef(false);
  const line = useRef<HTMLParagraphElement>(null);
  const was = useRef(reading);
  useEffect(() => {
    if (was.current && !reading && pressed.current) {
      pressed.current = false;
      setTimes(count => count + 1);
    }
    was.current = reading;
  }, [reading]);
  useLayoutEffect(() => {
    const around = line.current!.parentElement;
    return () => {
      if (line.current?.contains(document.activeElement)) queueMicrotask(() => {
        if (document.activeElement !== document.body) return;
        if (onward?.current) onward.current.focus();
        else focusControl(around);
      });
    };
  }, [onward]);
  return (
    <p ref={line} className={styles.failure} role="alert" data-tb="settings.readFailed">
      <span key={times}>{times > 0 ? t("settings.readFailed.again") : words} {reason !== "" && <span data-tb-data="">{reason}</span>}</span>{" "}
      <button type="button" data-tb="settings.retry" aria-disabled={reading || undefined} onClick={pressOnce(() => {
        if (reading) return;
        pressed.current = true;
        onRetry();
      })}>{t("action.retry")}</button>
    </p>
  );
}

/** When something was read, and Refresh, which keeps the keyboard while it reads: a press meanwhile reads nothing more. A read over in a moment shows nothing of itself. */
export function Refresh({ readAtMs, reading, onRead, ref }: { readonly readAtMs: number | null; readonly reading: boolean; readonly onRead: () => void; readonly ref?: Ref<HTMLButtonElement> }) {
  const times = useTimes();
  const slow = useSlow(reading);
  return (
    <div className={styles.read}>
      {readAtMs !== null && <span data-tb="settings.readAt">{t("settings.readAt", { time: times.clock(readAtMs) })}</span>}
      <button ref={ref} type="button" className={styles.back} data-tb="settings.refresh" aria-disabled={(reading && slow) || undefined} onClick={pressOnce(() => { if (!reading) onRead(); })}>
        {reading && slow ? <span data-tb="settings.refreshing">{t("action.refresh.doing")}</span> : t("action.refresh")}
      </button>
    </div>
  );
}

/** What a section says of its own read: beside its name when it was read, with Refresh, and over its settings that it reads or could not. Refresh is what Retry leaves the keyboard to. */
export function ReadState({ read: { reading, readAtMs, failed }, words, onRead }: {
  readonly read: SectionRead;
  /** What it reads, and what could not be read. */
  readonly words: { readonly reading: string; readonly failed: string };
  readonly onRead: () => void;
}) {
  const slow = useSlow(reading);
  const refresh = useRef<HTMLButtonElement>(null);
  return (
    <>
      {readAtMs !== null && <Aside><Refresh ref={refresh} readAtMs={readAtMs} reading={reading} onRead={onRead} /></Aside>}
      {readAtMs === null && failed === null && slow && <p className={styles.quiet} role="status" data-tb="settings.reading">{words.reading}</p>}
      {failed !== null && <ReadFailed words={words.failed} reason={failed} reading={reading} onRetry={onRead} onward={refresh} />}
    </>
  );
}
