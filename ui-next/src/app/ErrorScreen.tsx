import { useEffect, useId, useMemo, useRef, useState } from "react";
import { TrebellMark } from "../brand/TrebellMark";
import { BUILD_ID } from "../build-info";
import { t } from "../strings/strings";
import { describeError, errorReport, pageAddress, platformName } from "./error-report";
import styles from "./ErrorScreen.module.css";

/** How long Copy error reads "Copied" after a copy. */
export const COPIED_MS = 1_500;

export type CopyState = "idle" | "copied" | "refused";

export interface ErrorScreenProps {
  readonly error: unknown;
  readonly occurredAt: Date;
  /** The server's version, kept from the start, so the screen asks the server for nothing. */
  readonly serverVersion: string | null;
}

/**
 * The error screen (LAYOUT-ERROR-01): the whole window, when the new UI breaks while drawing. It depends on nothing that can fail: it
 * makes no request, its code is in the app's first bundle, and it draws in the system's faces, so it needs no font file. The keyboard
 * starts on Back to classic, and Tab goes on to Copy error, Reload and the report.
 */
export function ErrorScreen({ error, occurredAt, serverVersion }: ErrorScreenProps) {
  const headingId = useId();
  // The address is the one the break happened at, read once; the report follows the server's version if it arrives later.
  const [address] = useState(() => (typeof window === "undefined" ? "" : pageAddress(window.location)));
  const report = useMemo(
    () =>
      errorReport({
        error,
        address,
        build: BUILD_ID,
        serverVersion,
        time: occurredAt,
        platform: typeof navigator === "undefined" ? null : platformName(navigator),
      }),
    [error, address, serverVersion, occurredAt],
  );
  const [copy, setCopy] = useState<CopyState>("idle");
  const copiedTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(
    () => () => {
      if (copiedTimer.current !== null) clearTimeout(copiedTimer.current);
    },
    [],
  );
  const { message } = describeError(error);

  // The report stays on screen either way, so a person whose clipboard refuses can select it.
  const copyReport = async (): Promise<void> => {
    if (copiedTimer.current !== null) clearTimeout(copiedTimer.current);
    copiedTimer.current = null;
    try {
      await navigator.clipboard.writeText(report);
      setCopy("copied");
      copiedTimer.current = setTimeout(() => setCopy("idle"), COPIED_MS);
    } catch {
      setCopy("refused");
    }
  };
  const copyLabel = copy === "copied" ? t("error.copied") : copy === "refused" ? t("error.copyFailed") : t("error.copy");

  return (
    <main className={styles.screen} data-tb="error.screen" aria-labelledby={headingId}>
      <div className={styles.body}>
        <TrebellMark className={styles.mark} />
        <h1 id={headingId} className={styles.heading}>
          {t("error.heading")}
        </h1>
        <p className={styles.safe}>{t("error.safe")}</p>
        <p className={styles.message} data-tb-data="">
          {message || t("error.noMessage")}
        </p>
        <div className={styles.actions}>
          {/* The desktop app's way back, which also makes the classic UI the window's choice, comes with S1-14; a tab goes to /. */}
          <button type="button" className={styles.primary} data-tb="error.backToClassic" autoFocus onClick={() => window.location.assign("/")}>
            {t("action.backToClassic")}
          </button>
          <button type="button" className={styles.button} data-tb="error.copy" data-tb-state={copy} onClick={() => void copyReport()}>
            {copyLabel}
          </button>
          <button type="button" className={styles.button} data-tb="error.reload" onClick={() => window.location.reload()}>
            {t("error.reload")}
          </button>
        </div>
        <pre className={styles.report} data-tb="error.report" data-tb-data="" tabIndex={0} aria-label={t("error.reportLabel")}>
          {report}
        </pre>
      </div>
    </main>
  );
}
