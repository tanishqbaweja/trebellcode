import { useEffect, useRef, useState } from "react";
import { useStore } from "zustand";
import { useTimes } from "../format/times";
import { pressOnce } from "../press/press-once";
import { t, type StringId } from "../strings/strings";
import { Aside } from "./Aside";
import type { Reads } from "./reads";
import styles from "./SettingsBody.module.css";

// How a section says that it reads, and that a read failed (SETTINGS-ERROR-01). What it reads is kept by reads.ts.

/** A read that answers within this says nothing. */
const QUIET_MS = 200;
/** When the answer was read, and Refresh, beside the section's name. */
function Refresh<Answer>({ reads }: { readonly reads: Reads<Answer> }) {
  const { reading, readAt } = useStore(reads.store);
  const times = useTimes();
  const [says, setSays] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setSays(reading), reading ? QUIET_MS : 0);
    return () => clearTimeout(timer);
  }, [reading]);
  return (
    <Aside>
      <div className={styles.read}>
        {readAt !== null && <span data-tb="settings.readAt">{t("settings.readAt", { time: times.clock(readAt) })}</span>}
        <button type="button" className={styles.back} data-tb="settings.refresh" aria-disabled={reading || undefined} onClick={pressOnce(() => {
          if (reading) return;
          setSays(true);
          void reads.read();
        })}>{says && reading ? <span data-tb="settings.refreshing">{t("action.refresh.doing")}</span> : t("action.refresh")}</button>
      </div>
    </Aside>
  );
}

export interface ReadWords {
  readonly reading: StringId;
  readonly failed: StringId;
  readonly again: StringId;
}
/** What stands where an answer is still missing, or over one that could not be read again. Refresh comes with the first answer. */
export function ReadLine<Answer>({ reads, words }: { readonly reads: Reads<Answer>; readonly words: ReadWords }) {
  const { answer, reading, reason, failures } = useStore(reads.store);
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setSlow(true), QUIET_MS);
    return () => clearTimeout(timer);
  }, []);
  // Retry goes as the answer comes, and hands the keyboard on to Refresh: it never falls to the page (KEYS-RETURN-01).
  const retried = useRef(false);
  useEffect(() => {
    if (reason !== null || !retried.current) return;
    retried.current = false;
    if (document.activeElement === document.body) document.querySelector<HTMLElement>('[data-tb="settings.refresh"]')?.focus();
  }, [reason]);
  return (
    <>
      {answer !== null && <Refresh reads={reads} />}
      {reason !== null ? (
        <p className={styles.failure} role="alert" data-tb="settings.readFailed">
          {/* Each failure is said anew, while the button stays as it is and keeps the keyboard. */}
          <span key={failures}>{t(failures > 1 ? words.again : words.failed)} <span data-tb-data="">{reason}</span></span>{" "}
          <button type="button" data-tb="settings.retry" aria-disabled={reading || undefined} onClick={pressOnce(() => {
            if (reading) return;
            retried.current = true;
            void reads.read();
          })}>{t("action.retry")}</button>
        </p>
      ) : answer === null && slow && <p className={styles.quiet} role="status" data-tb="settings.reading">{t(words.reading)}</p>}
    </>
  );
}
