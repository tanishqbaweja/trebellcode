import { useEffect, useRef, useState, type ReactNode } from "react";
import { useStore } from "zustand";
import { formatSize } from "../../format/sizes";
import { useTimes } from "../../format/times";
import { pressOnce } from "../../press/press-once";
import { Question } from "../../shell/Question";
import { t, type StringId } from "../../strings/strings";
import { openUsage } from "../../usage/open";
import { startJob } from "../job/actions";
import { JobButton, JobLine } from "../job/JobAction";
import { jobKey, jobs } from "../job/jobs";
import { showSection } from "../open";
import type { Asked, OwnControl, Parts } from "../parts";
import { ReadFailed, ReadState, useSlow } from "../read";
import { useReads } from "../reads";
import { settled } from "../settled";
import { settingsValues } from "../values";
import { held, ROUTE, stepsDue, usageDue, type Held as Kept } from "./held";
import { ALWAYS, NEVER } from "./table";
import body from "../SettingsBody.module.css";
import styles from "./Storage.module.css";

// What Trebell Code keeps on this computer, over the section's settings, with the two slow actions and the questions of the rules that delete old
// steps and old usage records (SETTINGS-STORAGE-01, USAGE-HISTORY-01).

const CLEAN = "storage.clean", SHRINK = "storage.shrink";
const useHeld = <Value,>(select: (kept: Kept) => Value): Value | null => useStore(held.store, ({ answer }) => (answer === null ? null : select(answer)));

export function Held() {
  // Both jobs change what is held, and it is read again as each ends.
  const ends = useStore(jobs, ({ known }) => [CLEAN, SHRINK].map(kind => known[jobKey(kind)]?.endedAtMs ?? "").join());
  const read = useReads(held, ends);
  const { answer, reading, failed } = read;
  const times = useTimes();
  const state = failed !== null ? "failed" : reading ? "reading" : "read";
  const line = (what: string, words: string, more?: ReactNode) => <li data-tb="storage.held" data-tb-what={what} data-tb-state={state}><span>{words}</span>{more}</li>;
  const way = (name: StringId, to: () => void) => <button type="button" className={body.link} onClick={pressOnce(to)}>{t(name)}</button>;
  return (
    <div className={styles.held}>
      <ReadState read={read} words={{ reading: t("settings.storage.reading"), failed: t("settings.storage.failed") }} onRead={() => void held.read()} />
      {answer && (
        <ul>
          {line("database", t("settings.storage.held.threads", { count: answer.database.threads, size: formatSize(answer.database.bytes) }), answer.database.emptyBytes > 0 && <span>{t("settings.storage.held.threads.empty", { size: formatSize(answer.database.emptyBytes) })}</span>)}
          {line("files", t("settings.storage.held.files", { count: answer.attachments.count, size: formatSize(answer.attachments.bytes) }))}
          {line("terminals", t("settings.storage.held.terminals", { count: answer.terminalHistory.count }))}
          {line("worktrees", t("settings.storage.held.worktrees", { count: answer.worktrees.managed }), way("settings.section.git", () => showSection("git")))}
          {line("usage", answer.usage.firstAtMs === null ? t("settings.storage.held.usageNone") : t("settings.storage.held.usage", { count: answer.usage.records, date: times.date(answer.usage.firstAtMs, Date.now()) }), way("sidebar.usage", () => openUsage("records")))}
        </ul>
      )}
    </div>
  );
}
export const Untouched = () => <p className={styles.last}>{t("settings.storage.untouched")}</p>;

const Shrink = ({ off, describedBy }: OwnControl) => <JobButton kind={SHRINK} words="settings.storage.shrink" begin={{ url: ROUTE, body: { do: "shrink" } }} off={off} describedBy={describedBy} />;
const Shrunk = () => <JobLine kind={SHRINK} done={({ bytes }) => t("settings.storage.shrink.done", { size: formatSize(Number(bytes)) })} />;
const Clean = ({ off, describedBy }: OwnControl) => <JobButton kind={CLEAN} words="settings.storage.now" begin={{ url: ROUTE, body: { do: "clean" } }} off={off} describedBy={describedBy} />;

/** What could not all be cleaned, by what it is. */
const NOT_ALL: Readonly<Record<string, StringId>> = { files: "settings.storage.now.files.failed", worktrees: "settings.storage.now.worktrees.failed", steps: "settings.storage.now.steps.failed", usage: "settings.storage.now.usage.failed" };
const Cleaned = () => (
  <JobLine kind={CLEAN} done={result => {
    const { files, bytes, terminals, worktrees, steps, usage, failed } = result as { files: number; bytes: number; terminals: number; worktrees: number; steps: number; usage: number; failed: readonly { what: string; reason: string }[] };
    const went = [
      files > 0 && t("settings.storage.now.files", { count: files, size: formatSize(bytes) }), terminals > 0 && t("settings.storage.now.terminals", { count: terminals }),
      worktrees > 0 && t("settings.storage.now.worktrees", { count: worktrees }), steps > 0 && t("settings.storage.now.steps", { count: steps }), usage > 0 && t("settings.storage.now.usage", { count: usage }),
    ].filter(words => words !== false);
    if (went.length === 0 && failed.length === 0) went.push(t("settings.storage.now.nothing"));
    return (
      <>
        {went.map(words => <p key={words}>{words}</p>)}
        {failed.map(({ what, reason }) => <p key={what} className={body.failure}>{t(NOT_ALL[what]!)} <span data-tb-data="">{reason}</span></p>)}
      </>
    );
  }} />
);

/** Under Delete old steps while the database is small. */
function Waits() {
  const bytes = useHeld(({ stepsWait, database }) => (stepsWait ? database.bytes : null));
  return bytes === null ? null : <p data-tb="storage.stepsWait">{t("settings.storage.steps.waits", { size: formatSize(bytes) })}</p>;
}
/**
 * A time that takes something away at once asks first, and how much it takes is read before. Without that number the time is not set. days: null
 * for a value that takes nothing. agreed: what goes on once the person said yes.
 */
function AskDue({ days, due, hook, question, about, agreed, onAnswer }: {
  readonly days: string | null;
  readonly due: (days: string) => Promise<number>;
  readonly hook: string;
  readonly question: StringId;
  readonly about: StringId;
  readonly agreed?: () => void;
  readonly onAnswer: (yes: boolean) => void;
}) {
  const [count, setCount] = useState<number | null>(null);
  const [reason, setReason] = useState<string | null>(null);
  const slow = useSlow(count === null && reason === null);
  const answer = useRef(onAnswer);
  useEffect(() => { answer.current = onAnswer; });
  const [tries, setTries] = useState(0);
  useEffect(() => {
    if (days === null) return answer.current(true);
    let gone = false;
    due(days).then(goes => {
      if (gone) return;
      if (goes === 0) answer.current(true);
      else setCount(goes);
    }, (error: unknown) => { if (!gone) setReason(error instanceof Error ? error.message : String(error)); });
    return () => { gone = true; };
  }, [days, due, tries]);
  if (count !== null) {
    return (
      <Question hook={hook} heading={t(question, { count })} confirm={t("action.delete")} onCancel={() => onAnswer(false)} onConfirm={() => { onAnswer(true); agreed?.(); }}>
        <p>{t(about)}</p>
      </Question>
    );
  }
  if (reason !== null) {
    return (
      <ReadFailed words={t(tries === 0 ? "settings.storage.failed" : "settings.readFailed.again")} reason={reason} reading={false} onRetry={() => {
        setReason(null);
        setTries(tries + 1);
      }} />
    );
  }
  return slow ? <p className={body.quiet} role="status">{t("settings.storage.reading")}</p> : null;
}
const AskSteps = ({ value, onAnswer }: Asked) => (
  <AskDue days={value === NEVER ? null : String(value)} due={stepsDue} hook="dialog.deleteSteps" question="settings.storage.steps.question" about="settings.storage.steps.question.about" onAnswer={onAnswer} agreed={() => {
    // What was agreed to goes now, not with the next hourly cleaning.
    void settled(settingsValues, "storage.steps").then(saved => { if (saved) void startJob(jobKey(CLEAN), ROUTE, { do: "clean" }); });
  }} />
);
/** The server deletes the records that are too old as the time is saved, with the job of Clean up now. */
const AskUsage = ({ value, onAnswer }: Asked) => <AskDue days={value === ALWAYS ? null : String(value)} due={usageDue} hook="dialog.keepUsage" question="usage.keep.question" about="usage.keep.question.about" onAnswer={onAnswer} />;

/** Nothing is empty. Where that is because it was just given back, the line under the row says so. */
function useNothingToGive() {
  const empty = useHeld(({ database }) => database.emptyBytes === 0), given = useStore(jobs, ({ known }) => known[jobKey(SHRINK)]?.state === "done");
  return empty ? (given ? "said" : NOTHING_EMPTY) : null;
}

export const STORAGE_PARTS: Readonly<Record<string, Parts>> = {
  "storage.shrink": { Own: Shrink, Below: Shrunk, useOff: useNothingToGive },
  "storage.now": { Own: Clean, Below: Cleaned, useOff: () => (useHeld(({ ruled }) => !ruled) ? NO_RULE : null) },
  "storage.steps": { Line: Waits, Ask: AskSteps },
  "storage.usage": { Ask: AskUsage },
};
const NOTHING_EMPTY = { id: "settings.storage.shrink.nothing" } as const, NO_RULE = { id: "settings.storage.now.noRule" } as const;
