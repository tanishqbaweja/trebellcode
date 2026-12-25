import { useState, type ReactNode } from "react";
import { CaretDownIcon } from "@phosphor-icons/react/dist/csr/CaretDown";
import { CaretRightIcon } from "@phosphor-icons/react/dist/csr/CaretRight";
import { createStore, useStore } from "zustand";
import { CopyButton } from "../../conversation/CopyButton";
import { runsOn } from "../../harness/account";
import type { HarnessStatus } from "../../harness/status";
import { pressOnce } from "../../press/press-once";
import type { Job } from "../../protocol/wire";
import { Question } from "../../shell/Question";
import { t } from "../../strings/strings";
import { Address } from "../address/Address";
import { startJob } from "../job/actions";
import { JobLine } from "../job/JobAction";
import { askJobs, jobKey, jobRuns, jobs } from "../job/jobs";
import type { Refusal } from "../values";
import { whyNotSignedIn } from "./failures";
import type { HarnessDefinition, HarnessProfile } from "./list";
import { isOver, useNewestJob, useRefusedJob } from "./newest-job";
import body from "../SettingsBody.module.css";
import styles from "./Harnesses.module.css";

// Signing in to a harness and out of it (HARNESS-SIGNIN-01): what Sign in starts and how it goes, the account a profile runs on with what can be done
// about it, and the harness's own command for a terminal. The server does it all by the harness's own way, and the window shows what that waits for.

const AUTH = "/api/agent-runtime-auth", KIND = "harness.signIn";
type Which = Pick<HarnessStatus, "id" | "kind">;
export const signInTarget = ({ id, kind }: Which, provider: string | null = null) => ({ harness: kind, profile: id, ...(provider === null ? {} : { provider }) });
const asked = ({ id }: Which) => ({ instanceId: id, environmentId: null });
/** What the server answers for a harness's account beside its slow actions. */
export const askAccount = (which: Which, body: Readonly<Record<string, unknown>>): Promise<unknown> => askJobs(AUTH, { ...asked(which), ...body });

/** What the person has to agree to before a press is done: the threads it stops, and that the terminal is signed out too. */
interface AsksFirst {
  readonly count: number;
  readonly everywhere: boolean;
}
const asksFirst = (error: unknown): AsksFirst | null => {
  const answer = (error as Partial<Refusal>).answer;
  return answer?.["code"] === "ask" ? { count: Number(answer["count"]) || 0, everywhere: answer["everywhere"] === true } : null;
};

/** Opens a sign-in's page once in this window, in which it was asked for, where its program does not open it itself. */
function openPage(key: string, id: string): void {
  const look = (): boolean => {
    const job = jobs.getState().known[key];
    if (job?.id !== id || !jobRuns(job)) return true;
    if (!job.needs) return false;
    if (job.needs.open !== null && !job.needs.opened) window.open(job.needs.open, "_blank", "noopener,noreferrer");
    return true;
  };
  if (look()) return;
  const stop = jobs.subscribe(() => { if (look()) stop(); });
}

interface SignInWith {
  /** The provider of OpenCode's to connect, one of its ways, and what that asks for. */
  readonly provider?: string;
  readonly way?: string;
  readonly key?: string;
  readonly fields?: Readonly<Record<string, string>>;
  readonly agreed?: true;
}
/** Starts a sign-in, and gives what the person has to agree to first, or null. */
export async function signIn(which: Which, options: SignInWith = {}): Promise<AsksFirst | null> {
  const key = jobKey(KIND, signInTarget(which, options.provider ?? null));
  let first: AsksFirst | null = null;
  const id = await startJob(key, AUTH, { action: "login", ...asked(which), ...options }, error => (first = asksFirst(error)) !== null);
  if (id !== null) openPage(key, id);
  return first;
}
/** Goes over from a page that is waited for to a code that is typed there. Gives why there is none, or null. */
async function useCodeInstead(which: Which): Promise<string | null> {
  try {
    const { job } = (await askAccount(which, { action: "login", job: true, code: true })) as { readonly job: Job };
    openPage(jobKey(job.kind, job.target), job.id);
    return null;
  } catch (error) {
    return error instanceof Error ? error.message : String(error);
  }
}

/** The question before an account goes: for good, or for another one. */
function Agree({ asks, harness, other, onAnswer }: { readonly asks: AsksFirst; readonly harness: string; readonly other: boolean; readonly onAnswer: (yes: boolean) => void }) {
  return (
    <Question hook="dialog.signOut" action={other ? "other" : "signOut"} heading={t(other ? "harnesses.otherAccount.question" : "harnesses.signOut.question", { harness })} confirm={t(other ? "harnesses.otherAccount" : "action.signOut")}
      onCancel={() => onAnswer(false)} onConfirm={() => onAnswer(true)}>
      {asks.count > 0 && <p>{t("harnesses.stops", { count: asks.count })}</p>}
      {asks.everywhere && <p>{t("harnesses.signOut.everywhere", { harness })}</p>}
      <p>{t("harnesses.signOut.stay")}</p>
    </Question>
  );
}
/** What Sign in and Use another account do, with the question that comes first where threads work on the account there is. */
export function useSignIn(which: Which, harness: string): { readonly start: () => void; readonly busy: boolean; readonly question: ReactNode } {
  const [busy, setBusy] = useState(false);
  const [asks, setAsks] = useState<AsksFirst | null>(null);
  const start = (options: SignInWith = {}): void => {
    if (busy) return;
    setBusy(true);
    void signIn(which, options).then(setAsks).finally(() => setBusy(false));
  };
  const question = asks && <Agree asks={asks} harness={harness} other onAnswer={yes => {
    setAsks(null);
    if (yes) start({ agreed: true });
  }} />;
  return { start: () => start(), busy, question };
}

/** The harness's own command, for a person who would rather sign in in a terminal, or has to. */
export function InTerminal({ command, open = false }: { readonly command: string | null | undefined; readonly open?: boolean }) {
  const [chosen, setChosen] = useState<boolean | null>(null);
  if (!command) return null;
  const opened = chosen ?? open, Caret = opened ? CaretDownIcon : CaretRightIcon;
  return (
    <div className={styles.terminal}>
      <button type="button" className={body.more} data-tb="harness.signIn.terminal" aria-expanded={opened} onClick={pressOnce(() => setChosen(!opened))}><Caret aria-hidden="true" focusable="false" />{t("harnesses.signIn.terminal")}</button>
      {opened && (
        <>
          <p>{t("harnesses.signIn.terminal.about")}</p>
          <p className={styles.withCommand}><code data-tb="harness.command" data-tb-data="">{command}</code><CopyButton text={command} name={t("harnesses.command")} hook="harness.copy" /></p>
        </>
      )}
    </div>
  );
}

/** Codex's other way, while its page is waited for. */
function UseCode({ which }: { readonly which: Which }) {
  const [busy, setBusy] = useState(false);
  const [not, setNot] = useState<string | null>(null);
  return (
    <>
      <button type="button" className={body.back} data-tb="harness.signIn.useCode" aria-disabled={busy || undefined} onClick={pressOnce(() => {
        if (busy) return;
        setBusy(true);
        void useCodeInstead(which).then(setNot).finally(() => setBusy(false));
      })}>{t("harnesses.signIn.useCode")}</button>
      {not !== null && <span role="alert" data-tb-data="">{not}</span>}
    </>
  );
}
/** Why a sign-in did not go through. provider: what OpenCode was to be connected to, by its name. */
export function SignInFailure({ error, harness, provider = null }: { readonly error: Pick<NonNullable<Job["error"]>, "code" | "message" | "facts">; readonly harness: string; readonly provider?: string | null }) {
  const { words, said } = whyNotSignedIn(error, harness);
  return (
    <span data-tb="harness.failure" data-tb-code={error.code ?? undefined}>
      {provider === null ? t("settings.signIn.failed", { name: harness }) : t("harnesses.provider.failed", { provider: String(error.facts?.["name"] ?? provider) })} {words} {said && <span data-tb-data="">{said}</span>}
    </span>
  );
}

/** The newest sign-in of a profile, of OpenCode's to whichever provider. */
export const useSignInJob = ({ id }: Which): Job | null => useNewestJob((kind, { profile }) => kind === KIND && profile === id);
interface OfSignIn {
  readonly which: HarnessStatus;
  readonly profile: HarnessProfile;
  /** The ends an earlier look at the section said. */
  readonly told: ReadonlySet<string>;
  /** The open list of OpenCode's providers says itself how the sign-in of each goes. */
  readonly listed: boolean;
}
/** The sign-in that a profile's line tells of: what it was for, and its job unless the server refused to start it. */
function useTells({ which, told, listed }: Omit<OfSignIn, "profile">): { readonly target: Readonly<Record<string, string>>; readonly job: Job | null } | null {
  const job = useSignInJob(which), refused = useRefusedJob((kind, { profile }) => kind === KIND && profile === which.id);
  // The one that failed and left nobody signed in.
  const [nobody, setNobody] = useState<string | null>(null);
  if (job?.state === "failed" && which.state === "signed-out" && nobody !== job.id) setNobody(job.id);
  const target = refused?.target ?? (job && !told.has(job.id) && !isOver(job, which, nobody === job.id) ? (job.target as Readonly<Record<string, string>>) : null);
  return target === null || (listed && target["provider"] !== undefined) ? null : { target, job: refused === null ? job : null };
}
/** Whether the line of a sign-in has the harness's own command under it: while it waits, and when it failed. */
const hasCommand = (job: Job | null): boolean => jobRuns(job) || job?.state === "failed";

/** How the sign-in of a profile goes, under its line whether the row is open or not. */
export function SignInLine({ definition, harness, ...of }: OfSignIn & { readonly definition: HarnessDefinition; readonly harness: string }) {
  const { which, profile } = of, tells = useTells(of);
  if (tells === null) return null;
  const { target, job } = tells, provider = target["provider"] ?? null;
  return (
    <div className={styles.went}>
      <JobLine kind={KIND} target={target} done={() => t("harnesses.account.signedIn")} failed={error => <SignInFailure error={error} harness={harness} provider={provider} />}
        refuses={({ code: not }) => (not === "wrong-address" ? t("harnesses.signIn.wrongAddress") : null)} beside={definition.signInCode === true && job?.needs?.show === null && <UseCode which={which} />} />
      {hasCommand(job) && <InTerminal command={profile.signInCommand} open={job?.error?.code === "no-page"} />}
    </div>
  );
}
/** The harness's own command where nobody is signed in, or it does not say, unless the line of a sign-in has it. */
export function Instead(of: OfSignIn) {
  return hasCommand(useTells(of)?.job ?? null) ? null : <InTerminal command={of.profile.signInCommand} />;
}

/** Sign-outs on their way, and why the last one of a profile did not go through, until the next press. */
const leaving = createStore<Readonly<Record<string, { readonly failed: string | null }>>>(() => ({}));
const leave = (id: string, state: { readonly failed: string | null } | null): void => leaving.setState(({ [id]: _, ...others }) => (state ? { ...others, [id]: state } : others), true);
async function signOut(which: Which, agreed: boolean): Promise<AsksFirst | null> {
  leave(which.id, { failed: null });
  try {
    await askAccount(which, { action: "logout", ...(agreed ? { agreed } : {}) });
    leave(which.id, null);
  } catch (error) {
    const first = asksFirst(error);
    leave(which.id, first ? null : { failed: error instanceof Error ? error.message : String(error) });
    return first;
  }
  return null;
}

/** The account a profile runs on, with what can be done about it. Where the harness does not say whether it has one, Sign in stands in its place. */
export function Account({ status, harness }: { readonly status: HarnessStatus; readonly harness: string }) {
  const { account, note, state } = status;
  const { start, busy, question } = useSignIn(status, harness);
  const went = useStore(leaving, each => each[status.id] ?? null);
  const [asks, setAsks] = useState<AsksFirst | null>(null);
  const goes = went !== null && went.failed === null, off = goes || busy || state === "signing-in" || state === "installing";
  const own = account?.own === true;
  if (note === "sign-in-unchecked" && !account) {
    return (
      <div>
        <button type="button" className={styles.main} data-tb="harness.signIn" aria-disabled={off || undefined} onClick={pressOnce(() => { if (!off) start(); })}>{t(busy ? "action.signIn.doing" : "action.signIn")}</button>
        {question}
      </div>
    );
  }
  const on = runsOn(account, true);
  if (!account || on === null || account.by === "provider") return null;
  const out = (agreed = false): void => void signOut(status, agreed).then(setAsks);
  return (
    <div className={body.row} data-tb="harness.account" data-tb-by={account.by}>
      <div className={body.words}>
        <p className={body.name}>{t("harnesses.account")}</p>
        <p className={styles.who}>
          {"name" in on ? <span data-tb="harness.plan" data-tb-data="">{on.name}</span> : <span data-tb="harness.plan">{on.words}</span>}
          {account.address !== null && <Address of={account.address} />}
        </p>
        {own && account.oneAtATime && <p>{t("harnesses.otherAccount.signsOut", { harness })}</p>}
        {own && account.signsOut === false && <p>{t("harnesses.signOut.none", { harness })}</p>}
      </div>
      {own && (
        <div className={body.control}>
          <button type="button" className={body.link} data-tb="harness.otherAccount" aria-disabled={off || undefined} onClick={pressOnce(() => { if (!off) start(); })}>{t("harnesses.otherAccount")}</button>
          {account.signsOut !== false && <button type="button" className={body.link} data-tb="harness.signOut" aria-disabled={off || undefined} onClick={pressOnce(() => { if (!off) out(); })}>{t(goes ? "action.signOut.doing" : "action.signOut")}</button>}
        </div>
      )}
      {went?.failed != null && <p className={body.failure} role="alert" data-tb="harness.failure">{t("harnesses.signOut.failed", { harness })} <span data-tb-data="">{went.failed}</span></p>}
      {question}
      {asks && <Agree asks={asks} harness={harness} other={false} onAnswer={yes => {
        setAsks(null);
        if (yes) out(true);
      }} />}
    </div>
  );
}
