import { useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { useStore } from "zustand";
import { CopyButton } from "../../conversation/CopyButton";
import { clockText } from "../../format/durations";
import { formatPercent } from "../../format/percent";
import { pressOnce } from "../../press/press-once";
import type { Job } from "../../protocol/wire";
import { useTrebell } from "../../store/store";
import { t, type StringId } from "../../strings/strings";
import { focusControl } from "../focus";
import type { OwnControl } from "../parts";
import { startJob, toJob, type NotTaken } from "./actions";
import { jobKey, jobRuns, jobs, kindOf, showJob, type ShownKind } from "./jobs";
import body from "../SettingsBody.module.css";
import styles from "./Job.module.css";

// A setting that is a slow action (SETTINGS-JOB-01): its button in the control's place, and under the row one line that says how its job goes,
// in every window alike. The job goes on when the row, Settings or the window is closed.

/** A clock shows from here on. */
const CLOCK_FROM_MS = 10_000;

interface Which {
  readonly kind: ShownKind;
  readonly target?: Job["target"];
}
const useJob = (key: string): Job | null => useStore(jobs, state => state.known[key] ?? null);

/** words: what the button says while nothing runs. begin: the route that starts the job, with what it is given. */
export function JobButton({ kind, target = null, words, begin, off, describedBy }: Which & Omit<OwnControl, "labelledBy"> & {
  readonly words: StringId;
  readonly begin: { readonly url: string; readonly body: Readonly<Record<string, unknown>> };
}) {
  const key = jobKey(kind, target);
  const job = useJob(key);
  const [asked, setAsked] = useState(false);
  const busy = asked || jobRuns(job);
  const name = kindOf(kind).name(target);
  const press = (): void => {
    if (busy || off) return;
    setAsked(true);
    void startJob(key, begin.url, begin.body).finally(() => setAsked(false));
  };
  return (
    <button type="button" className={styles.button} data-tb="settings.control" data-tb-busy={busy || undefined} aria-disabled={busy || off || undefined} aria-describedby={describedBy} onClick={pressOnce(press)}>
      {busy ? t(name.id, name.values) : t(words)}
    </button>
  );
}

/** Hands the keyboard on to the row's button when what holds it goes: it never falls to the page (KEYS-RETURN-01). */
function useHandsOn<Part extends HTMLElement>() {
  const part = useRef<Part>(null);
  useLayoutEffect(() => {
    const own = part.current!;
    return () => { if (own.contains(document.activeElement)) focusControl(own.closest('[data-tb="settings.row"]')); };
  }, []);
  return part;
}

function Clock({ from }: { readonly from: number }) {
  const offset = useTrebell(state => state.connection.clockOffsetMs ?? 0);
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(timer);
  }, []);
  const ran = now + offset - from;
  return ran < CLOCK_FROM_MS ? null : <span className={styles.figure} data-tb="job.clock" data-tb-clock={from} data-tb-data="">{clockText(ran)}</span>;
}

/** The words of a job that waits, with the code that is to be typed set apart in them, so that it reads at a glance. */
function CodeToType({ code }: { readonly code: string }) {
  const [before, after] = t("settings.job.type", { code: "\n" }).split("\n");
  return <span className={styles.show}><span data-tb="job.show">{before}<strong className={styles.code} data-tb-data="">{code}</strong>{after}</span><CopyButton text={code} name={t("action.copy")} hook="job.copy" /></span>;
}
/** What a job waits for the person to do: a page to open again, a code to type on it, and a field for the code it gives or for the address the browser ended on. */
function Needs({ job, needs, refuses, beside }: { readonly job: Job; readonly needs: NonNullable<Job["needs"]>; readonly refuses?: Refuses | undefined; readonly beside?: ReactNode }) {
  const part = useHandsOn<HTMLSpanElement>();
  const name = useId();
  const [code, setCode] = useState("");
  const [sent, setSent] = useState("");
  const [not, setNot] = useState<NotTaken | null>(null);
  const ready = code.trim() !== "" && code !== sent;
  return (
    <span ref={part} className={styles.needs}>
      {needs.show !== null && <CodeToType code={needs.show} />}
      {needs.open !== null && <a href={needs.open} target="_blank" rel="noreferrer" className={body.link} data-tb="job.open">{t("settings.job.openAgain")}</a>}
      {beside}
      {needs.paste && (
        <form className={body.field} onSubmit={event => {
          event.preventDefault();
          if (!ready) return;
          setSent(code);
          setNot(null);
          void toJob(job.id, "answer", code.trim()).then(setNot);
        }}>
          <label htmlFor={name}>{t(needs.address ? "harnesses.signIn.address" : "settings.job.code")}</label>
          <input id={name} type="text" autoComplete="off" spellCheck={false} data-tb="job.code" value={code} aria-invalid={not !== null || undefined} aria-describedby={not ? `${name}n` : undefined} onChange={event => setCode(event.currentTarget.value)} />
          <button type="submit" className={styles.button} aria-disabled={!ready || undefined}>{t(needs.address ? "harnesses.signIn.address.send" : "settings.job.code.send")}</button>
          {not && <p id={`${name}n`} role="alert" data-tb="job.notTaken" data-tb-code={not.code}>{refuses?.(not) ?? <span data-tb-data="">{not.words}</span>}</p>}
        </form>
      )}
    </span>
  );
}
/** Words of the window's own for an answer that a job does not take. */
type Refuses = (not: NotTaken) => string | null;

function Cancel({ id }: { readonly id: string }) {
  const part = useHandsOn<HTMLButtonElement>();
  return <button ref={part} type="button" className={body.back} data-tb="job.cancel" onClick={pressOnce(() => void toJob(id, "cancel"))}>{t("action.cancel")}</button>;
}

/**
 * How a job goes, and at its end what was done or why it failed. It stands under the row of its action.
 * done: what its result says. failed: words of the window's own for an error with a code, or nothing for the server's sentence. refuses: the same for an answer
 * it does not take. beside: what else a person can do while it waits for them.
 */
export function JobLine({ kind, target = null, done, failed, refuses, beside }: Which & {
  readonly done: (result: NonNullable<Job["result"]>) => ReactNode;
  readonly failed?: (error: NonNullable<Job["error"]>) => ReactNode;
  readonly refuses?: Refuses;
  readonly beside?: ReactNode;
}) {
  const key = jobKey(kind, target);
  const job = useJob(key);
  const refused = useStore(jobs, state => state.refused[key] ?? null);
  useEffect(() => showJob(key), [key]);
  if (refused !== null) return <p className={body.failure} role="alert" data-tb="job" data-tb-job={kind} data-tb-state="failed" data-tb-data="">{refused}</p>;
  if (job === null) return null;
  const { state, step, percent, needs, error, result } = job;
  const name = kindOf(kind).name(target);
  if (state === "failed") return <p className={body.failure} role="alert" data-tb="job" data-tb-job={kind} data-tb-state={state}>{error && (failed?.(error) ?? <span data-tb-data="">{error.message}</span>)}</p>;
  return (
    <div className={styles.job} data-tb="job" data-tb-job={kind} data-tb-state={state}>
      {/* The words are said as they change, the share and the clock are not. A step in the words of the button is only read aloud. */}
      <div role="status" className={jobRuns(job) && !needs && step === t(name.id, name.values) ? styles.aloud : undefined}>
        {state === "done" ? done(result ?? {}) : state === "cancelled" ? t("settings.job.cancelled") : needs ? t("settings.job.needsYou") : <span data-tb-data="">{step}</span>}
      </div>
      {jobRuns(job) && (
        <>
          {percent !== null && <span className={styles.figure} data-tb="job.percent" data-tb-data="">{formatPercent(percent)}</span>}
          <Clock from={job.startedAtMs} />
          {needs && <Needs job={job} needs={needs} refuses={refuses} beside={beside} />}
          {job.canCancel && <Cancel id={job.id} />}
        </>
      )}
    </div>
  );
}
