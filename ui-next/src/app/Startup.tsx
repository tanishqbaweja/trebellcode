import { useId, useLayoutEffect, useRef, type ReactNode } from "react";
import { createStore, useStore } from "zustand";
import { TrebellMark } from "../brand/TrebellMark";
import { pressOnce } from "../press/press-once";
import { currentRoute } from "../router/router";
import { HarnessButton } from "../shell/Sidebar";
import { checkStartup, setup, type StartupFailure } from "../socket/bootstrap";
import { appTimeline, startConnection } from "../socket/connection";
import { t } from "../strings/strings";
import { backToClassic } from "./desktop-ui";
import { discardStartupModels, prepareWorkspaceReads } from "./startup-reads";
import styles from "./ErrorScreen.module.css";

type Notice = StartupFailure | { kind: "waiting" };
const startup = createStore<{ checking: boolean; notice: Notice | null }>(() => ({ checking: false, notice: null }));
let active: AbortController | undefined;

// The state answered but the harness may still be starting. Give the desktop a real first frame and a way out while the
// original request continues. Only the cheap health check needs a quick answer, not the catalog or the harness probe.
async function waitForHarness(signal: AbortSignal): Promise<boolean> {
  startup.setState({ checking: false, notice: { kind: "waiting" } });
  const response = await fetch("/api/health", { cache: "no-store", signal: AbortSignal.any([signal, AbortSignal.timeout(2_000)]) });
  return response.ok && (await response.json() as { ok?: unknown } | null)?.ok === true;
}

// The page starts one check outside React's mount cycle. Retry can replace a slow harness check, but never start two checks
// from one press. A cancelled attempt cannot publish its reads, open a socket or replace the new attempt's notice.
export async function startWorkspace(): Promise<void> {
  if (startup.getState().checking || appTimeline()) return;
  active?.abort();
  const attempt = new AbortController();
  active = attempt;
  startup.setState({ checking: true });
  const check = checkStartup(attempt.signal, waitForHarness);
  const publish = currentRoute().name === "gallery" ? null : prepareWorkspaceReads(attempt.signal);
  const failure = await check;
  if (attempt.signal.aborted) return;
  active = undefined;
  if (failure) attempt.abort();
  else {
    publish?.();
    // On a non-Native Home no composer will consume the prefetched body. Do not leave the request open indefinitely.
    const { harness, ready, needsKey } = setup.getState();
    if (harness === "native" ? !ready || needsKey : currentRoute().name === "home") discardStartupModels();
    startConnection();
  }
  startup.setState({ checking: false, notice: failure });
}

/** The gallery draws independently. No workspace commands or socket run before the two checks succeed. */
export function Startup({ children }: { readonly children: ReactNode }) {
  const { checking, notice } = useStore(startup);
  const heading = useId();
  const retry = useRef<HTMLButtonElement>(null);
  useLayoutEffect(() => {
    // Retry stays mounted when Back disappears. Its initial autoFocus will not run again.
    if (notice?.kind === "no-server" && document.activeElement === document.body) retry.current?.focus();
  }, [notice?.kind]);
  if (!notice) return checking ? null : children;
  const waiting = notice.kind === "waiting";
  return (
    <main className={styles.screen} data-tb={waiting ? "startup.waiting" : "startup.failure"} data-tb-kind={notice.kind} aria-labelledby={heading} aria-busy={checking}>
      <div className={styles.body}>
        <div className={styles.identity}>
          <TrebellMark className={styles.mark} />
          {waiting && <HarnessButton />}
        </div>
        <h1 className={styles.heading} id={heading}>{t(waiting ? "startup.waiting" : notice.kind === "state" ? "startup.state" : "startup.noServer")}</h1>
        {notice.kind === "state" && <p className={styles.message} data-tb-data="">{notice.reason}</p>}
        <div className={styles.actions}>
          <button ref={retry} type="button" className={styles.primary} data-tb="startup.retry" autoFocus aria-disabled={checking} onClick={pressOnce(startWorkspace)}>
            {t("action.retry")}
          </button>
          {notice.kind !== "no-server" && (
            <button type="button" className={styles.button} data-tb-action="backToClassic" onClick={pressOnce(() => backToClassic())}>
              {t("action.backToClassic")}
            </button>
          )}
        </div>
      </div>
    </main>
  );
}
