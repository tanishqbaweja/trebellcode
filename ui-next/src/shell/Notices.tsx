import { Suspense, useEffect, useState, type ReactNode } from "react";
import { useStore } from "zustand";
import { backToClassic } from "../app/desktop-ui";
import { useShownHarness } from "../app/shown-harness";
import { appUpdate, dismissUpdate } from "../app/update";
import { lazyPart } from "../app/lazy-part";
import { HarnessAbout } from "../harness/about";
import { notReady, useStatus } from "../harness/status";
import { pressOnce } from "../press/press-once";
import { failedJobs } from "../settings/job/failed";
import { openProvider, openSettings } from "../settings/open";
import { unsaid } from "../settings/values";
import { harnessWords } from "../sidebar/rows";
import { readBootstrap, setup } from "../socket/bootstrap";
import { useTrebell } from "../store/store";
import { t } from "../strings/strings";
import styles from "./Notices.module.css";

// Asked when a new version goes in, which is seldom: its code comes with the press.
const UpdateQuestion = lazyPart(async () => ({ default: (await import("../app/UpdateQuestion")).UpdateQuestion }));

interface Notice {
  kind: "connection" | "server-version" | "native-key" | "harness-not-ready" | "setup-unconfirmed" | "save-failed" | "job-failed" | "update";
  /** Which one, where there can be several of a kind, and what tells it from the others. */
  setting?: string;
  key?: string;
  words: string;
  detail?: string | undefined;
  /** What goes on after the words, in the app's own. */
  about?: ReactNode;
  actions?: ReactNode;
}

/** Only a first connection waits for a second before it shows. After a drop the lane stays up through the reconnect's reads. */
export function Notices() {
  const { status, hello } = useTrebell(state => state.connection);
  const reading = useTrebell(state => state.threadList.reading);
  const { harness, profile, status: detail, ready, needsKey, refresh } = useStore(setup);
  // Words about the app's harness only trouble a person who writes to another one, or whose composer has said them.
  const shown = useShownHarness();
  const concerned = shown.harness === null || (shown.harness === harness && !shown.told);
  // The key Trebell Native lacks is that of the provider the shown draft or thread runs on, else of the one picked in Settings.
  const lacksKey = shown.harness === "native" ? shown.needsKey : shown.harness === null && harness === "native" && needsKey;
  const known = useStatus(harness === "native" ? null : profile), says = notReady(known) ? known : null;
  // A harness that is switched off is no trouble. One whose state is not known yet is told of as the app's start told of it.
  const troubled = says !== null || (!ready && known?.state !== "ready" && known?.state !== "off");
  // A setting whose row is on screen says there how its save went.
  const failed = useStore(unsaid);
  const unfinished = useStore(failedJobs);
  const { state: update, dismissed: putAway } = useStore(appUpdate);
  const [asking, setAsking] = useState(false);
  const [waited, setWaited] = useState(false);
  const [connected, setConnected] = useState(false);
  const [catchingUp, setCatchingUp] = useState(false);
  const [dismissed, setDismissed] = useState<string | null>(null);
  const [expanded, setExpanded] = useState(false);
  const online = status === "ready";
  useEffect(() => {
    if (online) {
      setConnected(true);
      if (!reading) setCatchingUp(false);
    } else if (connected) setCatchingUp(true);
    else {
      const timer = setTimeout(() => setWaited(true), 1000);
      return () => clearTimeout(timer);
    }
    return undefined;
  }, [online, connected, reading]);

  const lines: Notice[] = [];
  if (!online && (connected || waited)) lines.push({ kind: "connection", words: t(connected ? "notice.connection.reconnecting" : "notice.connection.connecting") });
  else if (online && catchingUp && reading) lines.push({ kind: "connection", words: t("notice.connection.reading") });
  if ((hello === "noHello" || hello === "otherVersion") && dismissed !== hello) {
    lines.push({ kind: "server-version", words: t(hello === "noHello" ? "notice.server.older" : "notice.server.newer"), actions: <>
      {hello === "otherVersion" && <button type="button" onClick={pressOnce(() => window.location.reload())}>{t("action.reload")}</button>}
      <a href="/" data-tb-action="backToClassic" onClick={pressOnce(event => backToClassic(event))}>{t("action.backToClassic")}</a>
      <button type="button" onClick={pressOnce(() => setDismissed(hello))}>{t("action.dismiss")}</button>
    </> });
  }
  if (online && refresh === "failed") lines.push({ kind: "setup-unconfirmed", words: t("notice.setupUnconfirmed"),
    actions: <button type="button" data-tb="notice.setupRetry" onClick={pressOnce(() => void readBootstrap())}>{t("action.retry")}</button> });
  if (lacksKey) lines.push({ kind: "native-key", words: t("notice.nativeKey"), actions: <button type="button" onClick={pressOnce(() => openProvider(shown.provider))}>{t("notice.nativeKey.action")}</button> });
  if (concerned && harness && troubled) lines.push({ kind: "harness-not-ready", words: t("notice.harnessNotReady", { harness: harnessWords(harness) }),
    ...(says ? { about: <HarnessAbout status={says} harness={harnessWords(harness)} /> } : { detail }),
    actions: <button type="button" onClick={pressOnce(() => openSettings(`harnesses.${harness}`))}>{t("sidebar.settings")}</button> });
  for (const [key, { id, place, provider, failure }] of Object.entries(failed)) {
    lines.push({ kind: "save-failed", setting: id, key, words: failure.fails ? t(failure.fails.id, failure.fails.values) : t("notice.saveFailed", { setting: t(failure.name, failure.named) }), detail: failure.reason,
      actions: <button type="button" onClick={pressOnce(() => openSettings(id, place, provider))}>{t("action.open")}</button> });
  }
  for (const [key, { name, reason, setting }] of Object.entries(unfinished)) {
    lines.push({ kind: "job-failed", setting, key, words: t("notice.jobFailed", { job: t(name.id, name.values) }), detail: reason,
      actions: <button type="button" onClick={pressOnce(() => openSettings(setting))}>{t("action.open")}</button> });
  }
  // A new version stays told of while a later check runs or fails, and while it loads Settings shows how far it is.
  const version = update?.availableVersion ?? null, out = version !== null && version !== update!.currentVersion && ["available", "checking", "error"].includes(update!.status);
  if (update?.status === "downloaded") lines.push({ kind: "update", words: t("notice.update"), actions: <button type="button" onClick={pressOnce(() => setAsking(true))}>{t("notice.update.action")}</button> });
  else if (out && putAway !== version) {
    lines.push({ kind: "update", words: t("notice.update.out", { version }), actions: <>
      <button type="button" onClick={pressOnce(() => openSettings("about.update"))}>{t("notice.update.out.action")}</button>
      <button type="button" onClick={pressOnce(() => dismissUpdate(version))}>{t("action.dismiss")}</button>
    </> });
  }
  return (
    <div className={styles.lane} data-tb="notices" role="status">
      {(expanded ? lines : lines.slice(0, 2)).map(line => (
        <div className={styles.line} data-tb="notice" data-tb-kind={line.kind} data-tb-setting={line.setting} key={line.kind + (line.key ?? "")}>
          <span title={line.words}>{line.words}{line.about}{line.detail && <span data-tb-data="" title={line.detail}>{" "}{line.detail}</span>}</span>
          {line.actions}
        </div>
      ))}
      {!expanded && lines.length > 2 && <button type="button" data-tb="notices.more" onClick={pressOnce(() => setExpanded(true))}>{t("notice.more", { count: lines.length - 2 })}</button>}
      {asking && <Suspense fallback={null}><UpdateQuestion version={version ?? ""} onEnd={() => setAsking(false)} /></Suspense>}
    </div>
  );
}
