import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { CaretDownIcon } from "@phosphor-icons/react/dist/csr/CaretDown";
import { CaretRightIcon } from "@phosphor-icons/react/dist/csr/CaretRight";
import { useStore } from "zustand";
import { CopyButton } from "../../conversation/CopyButton";
import { formatSize } from "../../format/sizes";
import { useTimes } from "../../format/times";
import { useKnown, type HarnessStatus } from "../../harness/status";
import { versionNumber } from "../../harness/words";
import { pressOnce } from "../../press/press-once";
import type { Job } from "../../protocol/wire";
import { Question } from "../../shell/Question";
import { t, type StringId, type StringValues } from "../../strings/strings";
import { startJob, startJobs } from "../job/actions";
import { JobLine } from "../job/JobAction";
import { jobKey, jobRuns, jobs, type ShownKind } from "../job/jobs";
import { whyNot } from "./failures";
import { harnessList, ROUTE, type HarnessDefinition } from "./list";
import body from "../SettingsBody.module.css";
import styles from "./Harnesses.module.css";

// Installing, updating and removing a harness's program (HARNESS-INSTALL-01, HARNESS-UPDATE-01, HARNESS-AUTO-01, HARNESS-VERSION-01): what a row's button runs
// and how it goes, what is known of a newer version, where the program is, and Update all.

type ProgramKind = "harness.install" | "harness.update" | "harness.remove";
const KINDS: readonly string[] = ["harness.install", "harness.update", "harness.remove"] satisfies readonly ProgramKind[];
/** Where Node.js, which brings npm, comes from. */
const NODE_PAGE = "https://nodejs.org";

const targetOf = (status: HarnessStatus) => ({ harness: status.kind, profile: status.id });
/** Starts the slow action of a harness's program. version: the release to put in the place of the one that is there. */
export function startProgram(status: HarnessStatus, kind: ProgramKind, version?: string): Promise<void> {
  const asked = { runtime: status.kind, instanceId: status.id, environmentId: null, ...(version === undefined ? {} : { version }) };
  return startJob(jobKey(kind, targetOf(status)), ROUTE, { action: kind === "harness.remove" ? "remove" : "install", ...asked });
}

const isOf = (job: Job, harness: string): boolean => KINDS.includes(job.kind) && (job.target as { readonly harness?: unknown } | null)?.harness === harness;
/** The newest slow action on a harness's program, whichever of its profiles it was started for: they are told of it all. */
export const useProgramJob = (harness: string): Job | null =>
  useStore(jobs, ({ known }) => Object.values(known).filter(job => isOf(job, harness)).sort((a, b) => Number(jobRuns(a)) - Number(jobRuns(b)) || a.startedAtMs - b.startedAtMs).at(-1) ?? null);
/** The action of a harness's program that the server refused to start at all, as what names it. */
const readKey = (key: string): { readonly kind: ShownKind; readonly target: Readonly<Record<string, string>> } => {
  const [kind, target] = JSON.parse(key) as [ShownKind, readonly (readonly [string, string])[] | null];
  return { kind, target: Object.fromEntries(target ?? []) };
};
const useRefused = (harness: string) => {
  const key = useStore(jobs, ({ refused }) => Object.keys(refused).find(each => { const { kind, target } = readKey(each); return KINDS.includes(kind) && target["harness"] === harness; }) ?? null);
  return key === null ? null : readKey(key);
};

const LEADS: Readonly<Record<string, StringId>> = { "harness.install": "harnesses.install.failed", "harness.update": "harnesses.update.failed", "harness.remove": "harnesses.removeCopy.failed" };
/** Why it did not go through, with the page that helps where there is one. */
export function Failure({ kind, error, harness }: { readonly kind: string; readonly error: Pick<NonNullable<Job["error"]>, "code" | "message" | "facts">; readonly harness: string }) {
  const { words, said } = whyNot(error, harness);
  return (
    <span data-tb="harness.failure" data-tb-code={error.code ?? undefined}>
      {/* An update that ran and changed nothing says that whole. */}
      {error.code !== "unmoved" && <>{t(LEADS[kind]!, { harness })} </>}
      {words} {said && <span data-tb-data="">{said}</span>}
      {error.code === "no-npm" && <a href={NODE_PAGE} target="_blank" rel="noreferrer" className={body.link} data-tb="harness.failure.page">{t("harnesses.install.nodePage")}</a>}
    </span>
  );
}
/** How the slow action of a harness's program goes, under its row's line whether the row is open or not. told: the ends an earlier look at the section said. */
export function ProgramLine({ kind: runtime, harness, told }: { readonly kind: string; readonly harness: string; readonly told: ReadonlySet<string> }) {
  const job = useProgramJob(runtime), refused = useRefused(runtime);
  const shown = refused ?? (job && !told.has(job.id) ? { kind: job.kind as ShownKind, target: job.target } : null);
  if (shown === null) return null;
  const done = (result: NonNullable<Job["result"]>): string => shown.kind === "harness.remove" ? t("harnesses.removeCopy.done", { size: formatSize(Number(result["bytes"])) })
    : t(shown.kind === "harness.install" ? "harnesses.install.done" : "harnesses.update.done", { version: String(result["version"] ?? "") });
  return <div className={styles.went}><JobLine kind={shown.kind} target={shown.target} done={done} failed={error => <Failure kind={shown.kind} error={error} harness={harness} />} /></div>;
}

/** A sentence with a command in it, which is set as code. copy: the person is to run it. */
function WithCommand({ id, values, command, copy = false }: { readonly id: StringId; readonly values?: StringValues; readonly command: string; readonly copy?: boolean }) {
  const [before, after] = t(id, { ...values, command: "\n" }).split("\n");
  return (
    <span className={styles.withCommand}>
      <span data-tb-data="">{before}<code data-tb="harness.command">{command}</code>{after}</span>
      {copy && <CopyButton text={command} name={t("harnesses.command")} hook="harness.copy" />}
    </span>
  );
}
/** What Install does for a harness that is not there: the command it runs, where a download comes from, or that its maker's page says how. */
export function InstallWay({ definition, status, harness }: { readonly definition: HarnessDefinition; readonly status: HarnessStatus; readonly harness: string }) {
  const { installWith, installHost } = definition, command = status.update?.command ?? definition.installCommand;
  if (status.state !== "not-installed") return null;
  if (command) return <p><WithCommand id="harnesses.install.runs" command={command} /></p>;
  if (installHost) return <p>{t("harnesses.install.gets", { harness, host: installHost })}</p>;
  return installWith === "page" ? <p>{t("harnesses.install.byHand", { harness })}</p> : null;
}

/** What is known of a newer version of a program that is there, and what puts it in place. */
export function Newer({ definition, status, harness }: { readonly definition: HarnessDefinition; readonly status: HarnessStatus; readonly harness: string }) {
  const times = useTimes();
  const { update, install, state } = status;
  if (!update || state === "not-installed") return null;
  const { latest, newer, canUpdate, command, by, tool, binary, held, toolBehind, serverVersion, serverAddress } = update;
  const line = (what: string, words: ReactNode) => <p key={what} data-tb="harness.newer" data-tb-state={what}>{words}</p>;
  const lines: ReactNode[] = [];
  if (state === "wrong-version") {
    // The version to install is the row's button. Where the person has to do it, this says how.
    const version = install ?? "";
    if (version !== "" && !canUpdate) lines.push(line("by-hand", command ? <WithCommand id="harnesses.version.byHand" values={{ version }} command={command} copy /> : t("harnesses.version.byHandUnknown", { version, harness })));
  } else if (newer && latest) {
    const how = canUpdate ? by === "download" ? t("harnesses.update.gets", { host: definition.installHost ?? "" }) : command && <WithCommand id="harnesses.update.runs" command={command} />
      : toolBehind ? t("harnesses.update.toolBehind", { tool: tool ?? "" }) : command ? <WithCommand id="harnesses.update.byHand" command={command} copy /> : t("harnesses.update.unknown", { path: binary ?? "" });
    lines.push(line(canUpdate ? "update" : toolBehind ? "tool-behind" : "by-hand", <><span>{t("harnesses.update.out", { harness, version: versionNumber(latest) ?? latest })}</span> <span>{how}</span></>));
  }
  if (held) lines.push(line("held", held.fromMs === null ? t("harnesses.update.out", { harness, version: held.version }) : t("harnesses.update.held", { version: held.version, date: times.date(held.fromMs, Date.now()) })));
  if (serverVersion) lines.push(line("server-old", t("harnesses.update.serverOld", { address: serverAddress ?? "", version: serverVersion })));
  return <>{lines}<ByItself status={status} harness={harness} /></>;
}
/** When a newer version comes by itself, what it waits for, or how it went (HARNESS-AUTO-01). */
function ByItself({ status: { update, version }, harness }: { readonly status: HarnessStatus; readonly harness: string }) {
  const times = useTimes();
  const { auto, tool, updatedBy, updatedAtMs } = update ?? {};
  const line = (state: string, words: ReactNode) => <p data-tb="harness.auto" data-tb-state={state}>{words}</p>;
  if (auto && "fromMs" in auto) return line("date", t("harnesses.auto.date", { date: times.date(auto.fromMs, Date.now()) }));
  if (auto && "waits" in auto) return auto.waits === "press" ? line("press", t("harnesses.auto.press", { tool: tool ?? "" })) : line("work", t("harnesses.auto.work"));
  if (auto) {
    const { words, said } = whyNot({ code: auto.code, message: auto.failed, ...(auto.facts ? { facts: auto.facts } : {}) }, harness);
    return line("failed", <>{t("harnesses.auto.failed")} {words} {said && <span data-tb-data="">{said}</span>}</>);
  }
  return updatedBy === "self" && updatedAtMs !== undefined ? line("done", t("harnesses.auto.done", { version: versionNumber(version) ?? "", date: times.date(updatedAtMs, Date.now()) })) : null;
}

/** Where a program is and what put it there, and the copy that Trebell Code keeps itself, which can go. */
export function ProgramMore({ status, harness }: { readonly status: HarnessStatus; readonly harness: string }) {
  const [opened, setOpened] = useState(false);
  const [asked, setAsked] = useState(false);
  const { update, copy, state } = status, path = update?.binary, by = update?.by;
  if (!copy && (!path || state === "not-installed")) return null;
  const Caret = opened ? CaretDownIcon : CaretRightIcon;
  const size = formatSize(copy?.bytes);
  return (
    <>
      <button type="button" className={body.more} data-tb="harness.more" aria-expanded={opened} onClick={pressOnce(() => setOpened(!opened))}><Caret aria-hidden="true" focusable="false" />{t("settings.more")}</button>
      {opened && (
        <div className={styles.program} data-tb="harness.program">
          {path && <p>{t("harnesses.program.at", { path })}</p>}
          {copy ? <p>{t("harnesses.program.copy", { version: copy.version })}</p> : !by ? <p>{t("harnesses.program.unknown")}</p> : !["own", "download"].includes(by) && <p>{t("harnesses.program.by", { tool: update.tool ?? "" })}</p>}
          {copy && (
            <p className={styles.copy}>
              <button type="button" className={styles.main} data-tb="harness.removeCopy" aria-disabled={state === "installing" || undefined} onClick={pressOnce(() => { if (state !== "installing") setAsked(true); })}>{t("harnesses.removeCopy")}</button>
              <span>{t("harnesses.removeCopy.size", { size })}</span>
            </p>
          )}
        </div>
      )}
      {asked && (
        <Question hook="dialog.removeCopy" heading={t("harnesses.removeCopy.question", { harness, size })} confirm={t("action.remove")} onCancel={() => setAsked(false)} onConfirm={() => {
          setAsked(false);
          void startProgram(status, "harness.remove");
        }} />
      )}
    </>
  );
}

/** Beside the harnesses' settings once two or more have a newer version that Trebell Code can put in place: how many, and one press for all of them. */
export function UpdateAll() {
  const definitions = useStore(harnessList, state => state.definitions), of = useKnown(state => state.of);
  // The updates that one press started, while one of them goes on.
  const going = useStore(jobs, ({ known }) => Object.values(known).filter(job => job.batch && jobRuns(job)).sort((a, b) => a.batch!.number - b.batch!.number)[0] ?? null);
  const [asking, setAsking] = useState(false);
  const [failed, setFailed] = useState<string | null>(null);
  const line = useRef<HTMLDivElement>(null);
  const newer = definitions.filter(({ id, off }) => !off && Object.values(of).some(status => status.kind === id && status.state !== "off" && status.update?.newer === true && status.update.canUpdate === true)).length;
  const shows = newer > 1 || going !== null || asking || failed !== null;
  // Once nothing is left to update the line goes, and the keyboard that was on it to Refresh, over the same list.
  useLayoutEffect(() => {
    const own = line.current;
    if (own) return () => { if (own.contains(document.activeElement)) document.querySelector<HTMLElement>('[data-tb="harness.refresh"]')?.focus({ preventScroll: true }); };
    return undefined;
  }, [shows]);
  if (!shows) return null;
  const busy = asking || going !== null;
  const press = async (): Promise<void> => {
    if (busy) return;
    setAsking(true);
    setFailed(await startJobs(ROUTE, { action: "update-all" }));
    setAsking(false);
  };
  return (
    <div ref={line} className={styles.above}>
      <p role="status">{newer > 0 && t("harnesses.newer", { count: newer })}</p>
      <button type="button" className={styles.main} data-tb="harness.updateAll" aria-disabled={busy || undefined} onClick={pressOnce(() => void press())}>
        {going ? t("harnesses.updateAll.running", { number: going.batch!.number, all: going.batch!.all }) : t("harnesses.updateAll")}
      </button>
      {failed !== null && <p className={body.failure} role="alert" data-tb-data="">{failed}</p>}
    </div>
  );
}
