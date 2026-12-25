import { useEffect, useId, useRef, useState } from "react";
import { useStore } from "zustand";
import { providerWords } from "../../format/names";
import { useTimes } from "../../format/times";
import { useKnown, type HarnessStatus } from "../../harness/status";
import { stateAbout, versionNumber } from "../../harness/words";
import { pressOnce } from "../../press/press-once";
import { useMayPulse } from "../../shell/motion";
import { harnessWords } from "../../sidebar/rows";
import marks from "../../sidebar/Sidebar.module.css";
import { TipLine, useTooltip } from "../../sidebar/Tooltip";
import { setup } from "../../socket/bootstrap";
import { useTrebell } from "../../store/store";
import { t, type StringId } from "../../strings/strings";
import { Aside } from "../Aside";
import { jobRuns, jobs } from "../job/jobs";
import { openSettings } from "../open";
import type { ListProps } from "../SettingsBody";
import { SettingRow } from "../SettingRow";
import { settled } from "../settled";
import { rowName, SETTINGS } from "../table";
import { settingsValues, useSettings } from "../values";
import { InstallWay, Newer, ProgramLine, ProgramMore, startProgram, useProgramJob } from "./install";
import { useKeepsKeyboard } from "./keeps-keyboard";
import { checkHarness, harnessList, readHarnesses, type HarnessDefinition, type HarnessProfile } from "./list";
import { Providers } from "./providers";
import { rowOf, rowOfAll, speaksFor, type Action, type Mark, type RowShown } from "./row";
import { ProfileContext, replaceKeyOf } from "./runs-on";
import { Account, Instead, SignInLine, useSignIn, useSignInJob } from "./sign-in";
import body from "../SettingsBody.module.css";
import styles from "./Harnesses.module.css";

// The harnesses (HARNESS-LIST-01): one row for each, always in the same order, which opens in its place. Every state comes from the server
// and shows as it changes. Installing and updating them is install.tsx's, signing in and the account sign-in.tsx's, and OpenCode's providers are in providers.tsx.

const DRAWN: Readonly<Record<Mark, string>> = { done: "finished", working: "working", failed: "failed", needs: "approval", empty: "none" };
function StateMark({ mark }: { readonly mark: Mark }) {
  const pulses = useMayPulse() && mark === "working";
  return <span className={mark === "empty" ? `${marks.mark} ${styles.ring}` : marks.mark} data-mark={DRAWN[mark]} data-tb-loop={pulses ? "" : undefined} aria-hidden="true" />;
}

/** What a button says from its press until the server says how it goes. */
const PRESSED: Readonly<Partial<Record<Action["does"], StringId>>> = { refresh: "action.refresh.doing", install: "action.install.doing", update: "action.update.doing", version: "action.update.doing", signIn: "action.signIn.doing" };
/** What a press runs, for its tooltip: the row says it too once it is open. */
function runs({ does, busy }: Action, { installCommand, installHost }: HarnessDefinition, { kind, update }: HarnessStatus): string | null {
  if (busy) return null;
  const command = does === "install" ? (update?.command ?? installCommand) : does === "update" ? update?.command : null;
  if (command) return t(does === "install" ? "harnesses.install.runs" : "harnesses.update.runs", { command });
  return does === "install" && installHost ? t("harnesses.install.gets", { harness: harnessWords(kind), host: installHost }) : null;
}

/** What a row's button does for the account of its profile: Sign in, and Add or Replace for the key it runs on. */
interface OnAccount {
  readonly start: () => void;
  readonly busy: boolean;
  readonly toKey: () => void;
}
/** Presses the one thing a row offers. A refresh asks this harness alone. */
function MainAction({ action, definition, status, name, signIn }: { readonly action: Action | null; readonly definition: HarnessDefinition; readonly status: HarnessStatus; readonly name: string; readonly signIn: OnAccount }) {
  const [asking, setAsking] = useState(false);
  const says = action && !asking ? runs(action, definition, status) : null;
  const tip = useTooltip(() => <TipLine>{says}</TipLine>);
  if (action === null) return null;
  const { does, words } = action;
  const looks = { className: styles.main, "data-tb": "harness.main", "data-tb-action": does, "aria-describedby": name };
  if (does === "page") return <a {...looks} href={definition.installPage ?? undefined} target="_blank" rel="noreferrer">{t(words.id, words.values)}</a>;
  const pressed = asking || (does === "refresh" && status.checking) || (does === "signIn" && signIn.busy), busy = pressed || action.busy === true;
  const press = (): void => {
    if (busy) return;
    if (does === "provider") return openSettings("models.provider");
    if (does === "signIn") return signIn.start();
    if (does === "addKey" || does === "replaceKey") {
      if (does === "replaceKey" && status.account?.label) replaceKeyOf(status.kind, status.id, status.account.label);
      return signIn.toKey();
    }
    setAsking(true);
    void (does === "refresh" ? checkHarness(status.id) : startProgram(status, does === "install" ? "harness.install" : "harness.update", does === "version" ? (status.install ?? undefined) : undefined)).finally(() => setAsking(false));
  };
  return (
    <>
      <button type="button" {...looks} {...(says === null ? {} : tip.handlers)} aria-disabled={busy || undefined} onClick={pressOnce(press)}>
        {pressed && !action.busy ? t(PRESSED[does]!) : t(words.id, words.values)}
      </button>
      {says !== null && tip.tip}
    </>
  );
}


/** The sentence of a state with what the program said under it, and more time for a check that ran out of it (HARNESS-TIME-01). */
function About({ status, harness, provider }: { readonly status: HarnessStatus; readonly harness: string; readonly provider: string | null }) {
  const { words, said } = stateAbout(status, harness, provider ?? (status.account?.by === "key" ? providerWords(status.account.label ?? "") : null));
  const factor = useSettings(settings => Number(settings["harnessCheckTime"] ?? 1));
  const more = async (): Promise<void> => {
    settingsValues.save("harnesses.checkTime", { harnessCheckTime: factor * 2 }, "harnesses.checkTime");
    if (await settled(settingsValues, "harnesses.checkTime")) await checkHarness(status.id);
  };
  return (
    <>
      {words && <p data-tb="harness.about">{words}</p>}
      {said && <p className={styles.said} data-tb="harness.said" data-tb-data="">{said}</p>}
      {status.why === "timed-out" && factor < 4 && <button type="button" className={body.back} data-tb="harness.moreTime" onClick={pressOnce(() => void more())}>{t("harnesses.checkTime.more")}</button>}
    </>
  );
}

function Facts({ row, provider }: { readonly row: RowShown; readonly provider: string | null }) {
  const { words, version, newer, runsOn } = row;
  return (
    <>
      <span className={styles.state} data-tb="harness.state">{words}</span>
      <span className={styles.version}>
        {version && <span data-tb="harness.version" data-tb-data="">{version}</span>}
        {newer && <span data-tb="harness.newer">{t("harnesses.versionOut", { version: versionNumber(newer) ?? newer })}</span>}
      </span>
      <span className={styles.runsOn}>
        {provider !== null ? <span data-tb="harness.runsOn" data-tb-data="">{provider}</span>
          : runsOn && ("name" in runsOn ? <span data-tb="harness.runsOn" data-tb-data="">{runsOn.name}</span> : <span data-tb="harness.runsOn">{runsOn.words}</span>)}
      </span>
    </>
  );
}

/** A profile of a harness, with the slow actions whose end an earlier look at the section said. */
interface OfProfile {
  readonly definition: HarnessDefinition;
  readonly status: HarnessStatus;
  readonly profile: HarnessProfile;
  readonly harness: string;
  readonly told: ReadonlySet<string>;
}
/** Sign in of a profile: it starts at once, or shows what OpenCode can be connected to. */
function useSignsIn({ definition, status, harness }: Omit<OfProfile, "told" | "profile">, onOpen?: () => void) {
  const [listed, setListed] = useState(false);
  const { start, busy, question } = useSignIn(status, harness);
  const list = (): void => {
    setListed(true);
    onOpen?.();
  };
  return { listed, list, question, start: definition.signInWith === "providers" ? list : start, busy };
}
/** The setting that says what a profile of a harness runs on, where it has the choice. */
const runsOnSetting = ({ id, settings }: HarnessDefinition) => (settings.includes("runsOn") ? (SETTINGS.find(setting => setting.of === id && rowName(setting) === "harness.runsOn") ?? null) : null);
/** What a profile runs on and what can be done about it, in the opened row of a harness with one, else in the profile. */
function RunsOnPart({ definition, status, profile, harness, told, listed, onList }: OfProfile & { readonly listed: boolean; readonly onList: () => void }) {
  // On a key its row says so, and there is no account.
  if (profile.signIn?.method === "api-key") return null;
  return (
    <>
      {definition.signInWith === "providers" ? <Providers status={status} harness={harness} told={told} listed={listed} onList={onList} /> : <Account status={status} harness={harness} />}
      {status.note === "sign-in-unchecked" && <Instead which={status} profile={profile} told={told} listed={listed} />}
    </>
  );
}

/** One of a harness's several profiles, which has a state and a next step of its own. */
function ProfileLine({ definition, status, profile, harness, told, marked }: OfProfile & { readonly marked: string | null }) {
  const label = useId();
  const row = rowOf(status, definition.installWith);
  const { listed, list, question, start, busy } = useSignsIn({ definition, status, harness });
  useSignInJob(status);
  const part = useRef<HTMLLIElement>(null);
  const toKey = (): void => part.current?.querySelector<HTMLElement>('[data-tb="settings.keyField"]')?.focus();
  const setting = runsOnSetting(definition);
  const onFocus = useKeepsKeyboard(() => part.current?.querySelector<HTMLElement>("button"));
  return (
    <li ref={part} onFocus={onFocus} data-tb="harness.profile" data-tb-profile={profile.id} data-tb-state={status.state} data-tb-why={status.why ?? undefined} data-tb-note={status.note ?? undefined}>
      <div className={styles.line}>
        <span className={styles.facts}>
          <StateMark mark={row.mark} />
          <span id={label} className={styles.name} data-tb-data="">{profile.displayName || profile.id}</span>
          <Facts row={row} provider={null} />
        </span>
        <MainAction action={row.action} definition={definition} status={status} name={label} signIn={{ start, busy, toKey }} />
        {question}
      </div>
      <SignInLine which={status} definition={definition} profile={profile} harness={harness} told={told} listed={listed} />
      <div className={styles.panel}>
        <About status={status} harness={harness} provider={null} />
        {status.state === "signed-out" && <Instead which={status} profile={profile} told={told} listed={listed} />}
        <Newer definition={definition} status={status} harness={harness} />
        {setting && status.state !== "off" && <ProfileContext.Provider value={{ status, profile }}><SettingRow setting={setting} marked={marked === rowName(setting)} /></ProfileContext.Provider>}
        {status.state !== "off" && <RunsOnPart definition={definition} status={status} profile={profile} harness={harness} told={told} listed={listed} onList={list} />}
      </div>
    </li>
  );
}

function HarnessRow({ definition, profiles, statuses, opened, marked, told, onOpen }: {
  readonly definition: HarnessDefinition;
  readonly profiles: readonly HarnessProfile[];
  readonly statuses: readonly HarnessStatus[];
  readonly opened: boolean;
  readonly marked: string | null;
  /** The slow actions whose end an earlier look at the section said. */
  readonly told: ReadonlySet<string>;
  readonly onOpen: () => void;
}) {
  const { id, off, settings } = definition;
  const panel = useId();
  const provider = useStore(setup, state => state.providerName);
  const first = speaksFor(statuses)!, profile = profiles.find(each => each.id === first.id)!;
  const status: HarnessStatus = off ? { ...first, state: "off", why: null, note: null } : first;
  const row = !off && statuses.length > 1 ? rowOfAll(statuses, definition.installWith) : rowOf(status, definition.installWith);
  // Trebell Native's row leads to its provider, whatever its state.
  const native = id === "native", harness = harnessWords(id), calls = native ? (provider ?? status.provider ?? null) : null;
  const action: Action | null = native ? { does: "provider", words: { id: "harnesses.providerAndKey" } } : row.action;
  // A harness that is switched off is asked about itself once somebody looks at it.
  const unasked = opened && off && first.checkedAtMs === null && !first.checking;
  useEffect(() => { if (unasked) void checkHarness(first.id); }, [unasked, first.id]);
  const { listed, list, question, start, busy } = useSignsIn({ definition, status: first, harness }, () => { if (!opened) onOpen(); });
  const several = statuses.length > 1, runs = runsOnSetting(definition);
  // What is a profile's own stands in each of several.
  const own = SETTINGS.filter(setting => setting.of === id && settings.some(name => rowName(setting) === `harness.${name}`) && !(several && setting === runs));
  const toKey = (): void => { if (runs) openSettings(runs.id, null, profile.signIn?.keys[0]?.provider ?? null); };
  // The row is drawn anew with each change of the slow action that its lines show.
  useProgramJob(id);
  useSignInJob(first);
  const one = off || statuses.length < 2;
  // What held the keyboard here and went leaves it to the row's button, else to the row.
  const part = useRef<HTMLLIElement>(null);
  const onFocus = useKeepsKeyboard(() => part.current?.querySelector<HTMLElement>('[data-tb="harness.main"]') ?? part.current?.querySelector<HTMLElement>('[data-tb="harness.row"]'));
  return (
    <li ref={part} onFocus={onFocus} className={styles.row} data-tb-setting={`harnesses.${id}`} data-tb-marked={marked === `harnesses.${id}` || undefined}>
      <div className={styles.line}>
        <button type="button" className={styles.facts} data-tb="harness.row" data-tb-harness={id} data-tb-state={status.state} data-tb-why={status.why ?? undefined} data-tb-note={status.note ?? undefined}
          aria-expanded={opened} aria-controls={opened ? panel : undefined} onClick={pressOnce(onOpen)}>
          <StateMark mark={row.mark} />
          <span id={`${panel}n`} className={styles.name}>{harness}</span>
          <Facts row={row} provider={calls} />
        </button>
        <MainAction action={action} definition={definition} status={status} name={`${panel}n`} signIn={{ start, busy, toKey }} />
        {question}
      </div>
      {!native && <ProgramLine kind={id} harness={harness} told={told} />}
      {one && !native && <SignInLine which={first} definition={definition} profile={profile} harness={harness} told={told} listed={opened && listed} />}
      {opened && (
        <div id={panel} className={styles.panel}>
          {native && calls !== null && <p>{t("harnesses.native.calls", { provider: calls })}</p>}
          {one && <About status={status} harness={harness} provider={calls} />}
          {one && status.state === "signed-out" && <Instead which={status} profile={profile} told={told} listed={listed} />}
          {!native && <InstallWay definition={definition} status={status} harness={harness} />}
          {one && !off && !native && <Newer definition={definition} status={status} harness={harness} />}
          <ProfileContext.Provider value={{ status: first, profile }}>
            {own.filter(setting => !(off && setting === runs)).map(setting => <SettingRow key={setting.id} setting={setting} marked={marked === rowName(setting)} />)}
          </ProfileContext.Provider>
          {one && !off && !native && <RunsOnPart definition={definition} status={first} profile={profile} harness={harness} told={told} listed={listed} onList={list} />}
          {statuses.length > 1 && !off && <ul className={styles.profiles}>{statuses.map((each, at) => <ProfileLine key={each.id} definition={definition} status={each} profile={profiles[at]!} harness={harness} told={told} marked={marked} />)}</ul>}
          {!native && <ProgramMore status={first} harness={harness} />}
        </div>
      )}
    </li>
  );
}

/** When the harnesses were last checked, and Refresh, beside the section's name. */
function Read({ statuses }: { readonly statuses: readonly HarnessStatus[] }) {
  const times = useTimes();
  const [asking, setAsking] = useState(false);
  const asked = statuses.filter(({ kind, state }) => kind !== "native" && state !== "off");
  const at = asked.flatMap(({ checkedAtMs }) => (checkedAtMs === null ? [] : [checkedAtMs]));
  const busy = asking || asked.some(({ checking }) => checking);
  return (
    <Aside>
      <div className={styles.read}>
        {at.length > 0 && <span data-tb="harness.readAt">{t("settings.readAt", { time: times.clock(Math.min(...at)) })}</span>}
        <button type="button" className={body.back} data-tb="harness.refresh" aria-disabled={busy || undefined} onClick={pressOnce(() => {
          if (busy) return;
          setAsking(true);
          void readHarnesses(true).finally(() => setAsking(false));
        })}>{t(busy ? "action.refresh.doing" : "action.refresh")}</button>
      </div>
    </Aside>
  );
}

// The slow actions whose end somebody saw here. A row says an end once.
const said = new Set<string>();
/** The ends an earlier look at the section said, and those of this one kept for the next. */
function useTold(): ReadonlySet<string> {
  const [told] = useState(() => new Set(said));
  useEffect(() => () => { for (const job of Object.values(jobs.getState().known)) if (!jobRuns(job)) said.add(job.id); }, []);
  return told;
}

const READING_MS = 200;
/** The harness a way leads to: its row, or a setting in it. */
const harnessOf = (setting: string | undefined): string | null => SETTINGS.find(({ id }) => id === setting)?.of ?? null;

export function Harnesses({ marked, go }: ListProps) {
  const { state, reason, definitions, profiles } = useStore(harnessList);
  const { of, lists } = useKnown();
  const connected = useTrebell(({ connection }) => connection.status === "ready");
  const times = useTimes();
  const told = useTold();
  const [opened, setOpened] = useState(() => harnessOf(go?.setting));
  const [way, setWay] = useState(go);
  const [slow, setSlow] = useState(false);
  // A way into a harness opens its row, also while the section stands.
  if (go !== way) {
    setWay(go);
    const harness = harnessOf(go?.setting);
    if (harness !== null) setOpened(harness);
  }
  // Read as the section opens, once the list changed anywhere, and after a drop, in which the window was told of nothing.
  useEffect(() => { void readHarnesses(); }, [lists, connected]);
  useEffect(() => {
    const timer = setTimeout(() => setSlow(true), READING_MS);
    return () => clearTimeout(timer);
  }, []);
  const again = <button type="button" data-tb="settings.retry" onClick={pressOnce(() => void readHarnesses())}>{t("action.retry")}</button>;
  if (state === "unread") return slow ? <p className={body.quiet} role="status">{t("harnesses.reading")}</p> : null;
  if (state === "failed") return <p className={body.failure} role="alert" data-tb="settings.error">{t("harnesses.readFailed")} <span data-tb-data="">{reason}</span> {again}</p>;
  const rows = definitions.map(definition => ({ definition, profiles: profiles.filter(({ kind, id }) => kind === definition.id && of[id]) })).filter(each => each.profiles.length > 0);
  const statuses = rows.flatMap(each => each.profiles.map(({ id }) => of[id]!));
  const at = statuses.flatMap(({ kind, checkedAtMs }) => (kind === "native" || checkedAtMs === null ? [] : [checkedAtMs]));
  return (
    <>
      <Read statuses={statuses} />
      {reason !== "" && <p className={body.failure} role="alert" data-tb="settings.error">{t("harnesses.checkFailed", { time: at.length > 0 ? times.clock(Math.min(...at)) : times.clock(Date.now()) })} <span data-tb-data="">{reason}</span> {again}</p>}
      <ul className={styles.list} aria-label={t("settings.section.harnesses")}>
        {rows.map(({ definition, profiles: its }) => (
          <HarnessRow key={definition.id} definition={definition} profiles={its} statuses={its.map(({ id }) => of[id]!)} opened={opened === definition.id} marked={marked} told={told} onOpen={() => setOpened(opened === definition.id ? null : definition.id)} />
        ))}
      </ul>
    </>
  );
}
