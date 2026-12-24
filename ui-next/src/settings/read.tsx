import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { pressOnce } from "../press/press-once";
import { t } from "../strings/strings";
import { focusControl } from "./focus";
import styles from "./SettingsBody.module.css";

// How a part of a section stands that reads for itself, such as the models a key opens (SETTINGS-ERROR-01). A whole section's read is ReadLine's.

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
