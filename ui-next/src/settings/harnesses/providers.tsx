import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import { CaretDownIcon } from "@phosphor-icons/react/dist/csr/CaretDown";
import { CaretRightIcon } from "@phosphor-icons/react/dist/csr/CaretRight";
import { createStore, useStore } from "zustand";
import { Picker } from "../../composer/Picker";
import { runsOn } from "../../harness/account";
import type { HarnessStatus } from "../../harness/status";
import { pressOnce } from "../../press/press-once";
import type { SignInProvider, SignInWay } from "../../protocol/wire";
import { t } from "../../strings/strings";
import { JobLine } from "../job/JobAction";
import { jobKey, jobRuns, jobs } from "../job/jobs";
import { ReadFailed, useSlow } from "../read";
import { createReads, type Reads } from "../reads";
import { halfFilled, settingsWindow } from "../window";
import { useKeepsKeyboard } from "./keeps-keyboard";
import { askAccount, signIn, SignInFailure, signInTarget } from "./sign-in";
import body from "../SettingsBody.module.css";
import line from "../job/Job.module.css";
import styles from "./Harnesses.module.css";

// The model providers OpenCode can be connected to (HARNESS-SIGNIN-01): its own answer, with the connected ones first, each opening to its ways in. What is
// typed for one goes to OpenCode, which keeps it. Its server may have to start before it answers, so the list is read when somebody asks for it.

const KIND = "harness.signIn";
/** How old the list may be when it is opened again. */
const FRESH_MS = 60_000;
type Listed = readonly SignInProvider[];
const lists = new Map<string, Reads<Listed>>();
const listOf = (profile: string): Reads<Listed> => {
  const reads = lists.get(profile) ?? createReads(async () => ((await askAccount({ id: profile, kind: "opencode" }, { action: "ways" })) as { readonly providers: Listed }).providers);
  lists.set(profile, reads);
  return reads;
};
/** Takes in what OpenCode answered beside something else that was asked of it. */
const learn = (profile: string, answer: unknown): void => {
  const providers = (answer as { readonly providers?: unknown } | null)?.providers;
  if (Array.isArray(providers)) listOf(profile).store.setState({ answer: providers as Listed, readAtMs: Date.now(), failed: null });
};

/** Keys that were typed and not taken yet, by the way in they were typed for. They stay while another section shows, and go as Settings closes. */
const typed = createStore<Readonly<Record<string, string>>>(() => ({}));
const typedAt = (profile: string, provider: string, way: string): string => `${profile} ${provider} ${way}`;
const typeKey = (at: string, harness: string, key: string): void => {
  typed.setState({ [at]: key });
  if (key === "") halfFilled.delete(at);
  else halfFilled.set(at, () => ({ setting: `harnesses.${harness}`, focus: true }));
};
settingsWindow.subscribe(({ open }, before) => { if (open === null && before.open !== null) typed.setState({}, true); });
// As a provider is connected the list with it comes along, and what was typed for it is no use any more.
jobs.subscribe(({ known }, { known: before }) => {
  for (const [key, job] of Object.entries(known)) {
    const was = before[key];
    if (job === was || job.kind !== KIND || job.state !== "done" || was?.id !== job.id) continue;
    const { profile = "", provider = "" } = job.target as Readonly<Record<string, string>>;
    learn(profile, job.result);
    for (const at of Object.keys(typed.getState())) if (at.startsWith(typedAt(profile, provider, ""))) typeKey(at, "", "");
  }
});

type Field = SignInWay["fields"][number];
type Answers = Readonly<Record<string, string>>;
/** Whether a way asks for a field, by what was answered so far. */
const isAsked = ({ when }: Field, answers: Answers): boolean => when.every(({ key, op, value }) => ((answers[key] ?? "") === String(value)) === (op === "eq"));
/** What stands in a way's fields before anybody answers: the first of several choices is picked. */
const atFirst = ({ fields }: SignInWay): Answers => Object.fromEntries(fields.map(({ key, kind, options, value }) => [key, value ?? (kind === "choice" ? options?.[0]?.value : undefined) ?? ""]));

function Choice({ field, value, onPick }: { readonly field: Field; readonly value: string; readonly onPick: (value: string) => void }) {
  const name = useId();
  const [open, setOpen] = useState(false);
  const options = field.options ?? [];
  return (
    <div className={styles.answer}>
      <span id={name} data-tb-data="">{field.label}</span>
      <span className={body.control}>
        <Picker hook="harness.provider.field" data={{ "data-tb-field": field.key }} look={body.picker} labelledBy={`${name} ${name}v`} listName={field.label} open={open} onOpen={setOpen}
          options={options.map(option => ({ value: option.value, checked: option.value === value, children: <><span data-tb-data="">{option.label}</span>{option.about !== null && <small className={body.means} data-tb-data="">{option.about}</small>}</> }))}
          onPick={next => { onPick(next); return false; }}>
          <span id={`${name}v`} data-tb-data="">{options.find(option => option.value === value)?.label}</span>
          <CaretDownIcon aria-hidden="true" focusable="false" />
        </Picker>
      </span>
    </div>
  );
}

/** One way in: what it asks for, and the button that goes on. A page opens in the browser, a key goes to OpenCode. */
function Way({ which, harness, provider, way, busy }: { readonly which: HarnessStatus; readonly harness: string; readonly provider: string; readonly way: SignInWay; readonly busy: boolean }) {
  const at = typedAt(which.id, provider, way.id), name = useId();
  const key = useStore(typed, keys => keys[at] ?? "");
  const [answers, setAnswers] = useState(() => atFirst(way));
  const fields = way.fields.filter(field => isAsked(field, answers)), takesKey = way.kind === "key";
  const ready = !busy && (!takesKey || key !== "") && fields.every(({ key: field, required }) => !required || (answers[field] ?? "").trim() !== "");
  const answer = (field: string, value: string): void => setAnswers(held => ({ ...held, [field]: value }));
  return (
    <form className={styles.way} data-tb="harness.provider.way" data-tb-way={way.id} onSubmit={event => {
      event.preventDefault();
      if (!ready) return;
      halfFilled.delete(at);
      void signIn(which, { provider, way: way.id, fields: Object.fromEntries(fields.map(({ key: field }) => [field, answers[field] ?? ""])), ...(takesKey ? { key } : {}) });
    }}>
      {fields.map(field => field.kind === "choice" ? <Choice key={field.key} field={field} value={answers[field.key] ?? ""} onPick={value => answer(field.key, value)} /> : (
        <div key={field.key} className={styles.answer}>
          <label htmlFor={name + field.key} data-tb-data="">{field.label}</label>
          <input id={name + field.key} type="text" autoComplete="off" spellCheck={false} data-tb="harness.provider.field" data-tb-field={field.key} placeholder={field.placeholder ?? undefined} value={answers[field.key] ?? ""} onChange={event => answer(field.key, event.currentTarget.value)} />
        </div>
      ))}
      {takesKey ? (
        <>
          <div className={styles.answer}>
            <label htmlFor={name}>{t("harnesses.provider.key")}</label>
            <input id={name} type="password" autoComplete="off" autoCapitalize="off" spellCheck={false} data-tb="harness.provider.key" value={key} onChange={event => typeKey(at, which.kind, event.currentTarget.value.trim())} />
            <button type="submit" className={line.button} aria-disabled={!ready || undefined}>{t(busy ? "harnesses.provider.connect.doing" : "harnesses.provider.connect")}</button>
          </div>
          <p className={body.quiet}>{t("harnesses.provider.keptBy", { harness })}</p>
        </>
      ) : <button type="submit" className={line.button} aria-disabled={!ready || undefined} data-tb-data="">{way.label}</button>}
    </form>
  );
}

function Entry({ which, harness, provider: { id, name, connected, variable, ways }, told, opened, stop, onOpen }: {
  readonly which: HarnessStatus;
  readonly harness: string;
  readonly provider: SignInProvider;
  readonly told: ReadonlySet<string>;
  readonly opened: boolean;
  /** Whether Tab stops here. */
  readonly stop: boolean;
  readonly onOpen: () => void;
}) {
  const panel = useId(), button = useRef<HTMLButtonElement>(null);
  const target = signInTarget(which, id), key = jobKey(KIND, target);
  const job = useStore(jobs, ({ known }) => known[key] ?? null), refused = useStore(jobs, state => state.refused[key] !== undefined);
  const [leaves, setLeaves] = useState(false);
  const [failed, setFailed] = useState<string | null>(null);
  // That it is connected the entry says itself, so the end of its sign-in is only read aloud.
  const runs = jobRuns(job), done = job?.state === "done" && !refused, busy = leaves || which.state === "signing-in" || which.state === "installing";
  const onFocus = useKeepsKeyboard(() => button.current);
  const disconnect = async (): Promise<void> => {
    setLeaves(true);
    setFailed(null);
    try {
      learn(which.id, await askAccount(which, { action: "logout", provider: id }));
    } catch (error) {
      setFailed(error instanceof Error ? error.message : String(error));
    }
    setLeaves(false);
  };
  const Caret = opened ? CaretDownIcon : CaretRightIcon;
  return (
    <li onFocus={onFocus} data-tb="harness.provider" data-tb-provider={id} data-tb-state={leaves ? "disconnecting" : runs ? "connecting" : connected ? "connected" : "free"}>
      <button ref={button} type="button" className={styles.provider} aria-expanded={opened} aria-controls={opened ? panel : undefined} tabIndex={stop ? 0 : -1} onClick={pressOnce(onOpen)}>
        <Caret aria-hidden="true" focusable="false" /><span data-tb-data="">{name}</span>{connected && <small>{variable === null ? t("harnesses.provider.connected") : t("settings.key.variable", { name: variable })}</small>}
      </button>
      {(refused || (job && !told.has(job.id) && (!done || connected))) && (
        <div className={done ? line.aloud : styles.under}><JobLine kind={KIND} target={target} done={() => t("harnesses.provider.connected")} failed={error => <SignInFailure error={error} harness={harness} provider={name} />} /></div>
      )}
      {opened && (
        <div id={panel} className={`${styles.under} ${styles.ways}`}>
          {ways.map(way => <Way key={way.id} which={which} harness={harness} provider={id} way={way} busy={busy} />)}
          {connected && variable === null && (
            <button type="button" className={body.link} data-tb="harness.provider.disconnect" aria-disabled={busy || undefined} onClick={pressOnce(() => { if (!busy) void disconnect(); })}>{t(leaves ? "harnesses.provider.disconnect.doing" : "harnesses.provider.disconnect")}</button>
          )}
          {failed !== null && <p className={body.failure} role="alert" data-tb="harness.failure">{t("harnesses.provider.disconnectFailed", { provider: name })} <span data-tb-data="">{failed}</span></p>}
        </div>
      )}
    </li>
  );
}

function List({ status, harness, told }: { readonly status: HarnessStatus; readonly harness: string; readonly told: ReadonlySet<string> }) {
  const reads = listOf(status.id), { answer, reading, failed } = useStore(reads.store), slow = useSlow(reading);
  const [words, setWords] = useState("");
  const [opened, setOpened] = useState<string | null>(null);
  // Which entry Tab comes to: the one the keyboard was on last.
  const [stop, setStop] = useState<string | null>(null);
  useEffect(() => { if (Date.now() - (reads.store.getState().readAtMs ?? 0) > FRESH_MS) void reads.read(); }, [reads]);
  const wanted = words.trim().toLowerCase(), found = (answer ?? []).filter(({ id, name }) => `${name} ${id}`.toLowerCase().includes(wanted)), stops = found.some(({ id }) => id === stop) ? stop : found[0]?.id;
  const keys = (event: KeyboardEvent<HTMLUListElement>): void => {
    const entries = [...event.currentTarget.querySelectorAll<HTMLElement>(":scope > li > button")], at = entries.indexOf(document.activeElement as HTMLElement);
    const to = { ArrowDown: at + 1, ArrowUp: at - 1, Home: 0, End: entries.length - 1 }[event.key];
    if (to === undefined || at < 0) return;
    event.preventDefault();
    entries[Math.max(0, Math.min(entries.length - 1, to))]!.focus();
  };
  return (
    <div className={styles.providers} data-tb="harness.providers" data-tb-state={answer !== null ? "listed" : failed !== null ? "failed" : "reading"}>
      {answer === null && failed === null && slow && <p className={body.quiet} role="status">{t("harnesses.provider.reading")}</p>}
      {failed !== null && <ReadFailed words={t("harnesses.provider.unread")} reason={failed} reading={reading} onRetry={() => void reads.read()} />}
      {answer !== null && (
        <>
          <input type="text" className={styles.find} data-tb="harness.provider.search" autoComplete="off" spellCheck={false} aria-label={t("harnesses.provider.search")} placeholder={t("harnesses.provider.search")} value={words} onChange={event => setWords(event.currentTarget.value)} />
          {found.length === 0 ? <p className={body.quiet} role="status">{t("harnesses.provider.none", { words: words.trim() })}</p> : (
            <ul className={body.plain} aria-label={t("harnesses.providers")} onKeyDown={keys} onFocus={event => setStop((event.target as HTMLElement).closest<HTMLElement>("[data-tb-provider]")?.dataset["tbProvider"] ?? null)}>
              {found.map(provider => <Entry key={provider.id} which={status} harness={harness} provider={provider} told={told} opened={opened === provider.id} stop={stops === provider.id} onOpen={() => setOpened(opened === provider.id ? null : provider.id)} />)}
            </ul>
          )}
        </>
      )}
    </div>
  );
}

/** What OpenCode is connected to, for its opened row, and the list of what it can be once somebody asks for it. */
export function Providers({ status, harness, told, listed, onList }: { readonly status: HarnessStatus; readonly harness: string; readonly told: ReadonlySet<string>; readonly listed: boolean; readonly onList: () => void }) {
  const on = runsOn(status.account);
  return (
    <>
      {on !== null && (
        <div className={body.row} data-tb="harness.account" data-tb-by={status.account!.by}>
          <div className={body.words}>
            <p className={body.name}>{t("harnesses.providers")}</p>
            <p>{"name" in on ? <span data-tb="harness.plan" data-tb-data="">{on.name}</span> : <span data-tb="harness.plan">{on.words}</span>}</p>
          </div>
          {!listed && <div className={body.control}><button type="button" className={body.link} data-tb="harness.signIn" onClick={pressOnce(onList)}>{t("action.signIn")}</button></div>}
        </div>
      )}
      {listed && <List status={status} harness={harness} told={told} />}
    </>
  );
}
