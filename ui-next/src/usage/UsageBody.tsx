import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useStore } from "zustand";
import { backToClassic } from "../app/desktop-ui";
import { pressOnce } from "../press/press-once";
import { holdInView } from "../settings/hold";
import { Refresh } from "../settings/read";
import { useReads, type SectionRead } from "../settings/reads";
import { t } from "../strings/strings";
import { escapes, usageListeners, type UsagePart } from "./open";
import { Part } from "./Part";
import { isBefore, latestTurns, lookAgain, readUsage, usageLook, usageSums } from "./reads";
import { Records } from "./Records";
import { closeRow, openRows } from "./rows";
import { Turns } from "./Turns";
import { Used } from "./Used";
import styles from "./Usage.module.css";

// What the four parts of Usage show (USAGE-WINDOW-01). Two reads fill them, one the figures, the chart and the models, and one the latest turns, and
// each stands and fails for itself. What is left of a plan is still the classic UI's.

/** How long the part a way led to stays marked. */
const MARK_MS = 1_600;

const stateOf = ({ readAtMs, reading, failed }: SectionRead) => (failed !== null ? "failed" : readAtMs !== null ? (reading ? "refreshing" : "read") : reading ? "reading" : "unread");

export function UsageBody({ head, go, onReady }: { readonly head: HTMLElement | null; readonly go: UsagePart | null; readonly onReady: () => void }) {
  // It opens as it was left last, in this window or another, and the reads ask for that.
  useLayoutEffect(lookAgain, []);
  const sums = useReads(usageSums), turns = useReads(latestTurns), look = useStore(usageLook);
  const page = useRef<HTMLDivElement>(null);
  const [marked, setMarked] = useState<UsagePart | null>(null);
  useEffect(onReady, [onReady]);
  useEffect(() => {
    usageListeners.add(readUsage);
    escapes.current = closeRow;
    return () => {
      usageListeners.delete(readUsage);
      escapes.current = () => false;
      openRows.setState({ model: null, turn: null });
    };
  }, []);
  useLayoutEffect(() => {
    if (go === null) return;
    const part = page.current!.querySelector<HTMLElement>(`[data-tb-part="${go}"]`)!;
    setMarked(go);
    part.scrollIntoView({ block: "start" });
    part.querySelector<HTMLElement>("h3")!.focus({ preventScroll: true });
    const stop = holdInView(part, page.current!), timer = setTimeout(() => setMarked(null), MARK_MS);
    return () => {
      clearTimeout(timer);
      stop();
    };
  }, [go]);
  return (
    <div ref={page}>
      {head && createPortal(<Refresh readAtMs={sums.readAtMs} reading={sums.reading || turns.reading} onRead={readUsage} />, head)}
      <Part id="left" state="read" marked={marked === "left"}>
        <p className={styles.quiet}>
          {t("usage.left.classic")}{" "}
          <a href="/" data-tb="usage.classic" data-tb-action="backToClassic" onClick={pressOnce(event => backToClassic(event))}>{t("dialog.classicSettings.open")}</a>
        </p>
      </Part>
      <Part id="used" state={stateOf(sums)} marked={marked === "used"} busy={isBefore(sums.answer, look)}><Used read={sums} /></Part>
      <Part id="turns" state={stateOf(turns)} marked={marked === "turns"} busy={isBefore(turns.answer, look)}><Turns read={turns} places={sums.answer?.answer.places ?? []} /></Part>
      <Part id="records" state={stateOf(sums)} marked={marked === "records"}><Records sums={sums.answer?.answer ?? null} /></Part>
    </div>
  );
}
