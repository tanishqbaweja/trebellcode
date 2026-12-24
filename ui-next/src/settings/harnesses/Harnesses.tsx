import { useEffect, useId, useState } from "react";
import { useStore } from "zustand";
import { useTimes } from "../../format/times";
import { useKnown, type HarnessStatus } from "../../harness/status";
import { stateAbout, versionNumber } from "../../harness/words";
import { pressOnce } from "../../press/press-once";
import { useMayPulse } from "../../shell/motion";
import { harnessWords } from "../../sidebar/rows";
import marks from "../../sidebar/Sidebar.module.css";
import { setup } from "../../socket/bootstrap";
import { useTrebell } from "../../store/store";
import { t } from "../../strings/strings";
import { Aside } from "../Aside";
import { openClassic, openSettings } from "../open";
import type { ListProps } from "../SettingsBody";
import { SettingRow } from "../SettingRow";
import { settled } from "../settled";
import { rowName, SETTINGS } from "../table";
import { settingsValues, useSettings } from "../values";
import { checkHarness, harnessList, readHarnesses, type HarnessDefinition, type HarnessProfile } from "./list";
import { rowOf, rowOfAll, speaksFor, type Action, type Mark, type RowShown } from "./row";
import body from "../SettingsBody.module.css";
import styles from "./Harnesses.module.css";

// The harnesses (HARNESS-LIST-01): one row for each, always in the same order, which opens in its place. Every state comes from the server
// and shows as it changes. Installing a harness and signing in to one still happen in the classic UI, where their buttons lead.

const DRAWN: Readonly<Record<Mark, string>> = { done: "finished", working: "working", failed: "failed", needs: "approval", empty: "none" };
function StateMark({ mark }: { readonly mark: Mark }) {
  const pulses = useMayPulse() && mark === "working";
  return <span className={mark === "empty" ? `${marks.mark} ${styles.ring}` : marks.mark} data-mark={DRAWN[mark]} data-tb-loop={pulses ? "" : undefined} aria-hidden="true" />;
}

/** Presses the one thing a row offers. A refresh asks this harness alone. */
function MainAction({ action, status, name }: { readonly action: Action | null; readonly status: HarnessStatus; readonly name: string }) {
  const [asking, setAsking] = useState(false);
  if (action === null) return null;
  const busy = action.does === "refresh" && (asking || status.checking);
  const press = (): void => {
    if (busy) return;
    if (action.does === "provider") openSettings("models.provider");
    else if (action.does !== "refresh") openClassic();
    else {
      setAsking(true);
      void checkHarness(status.id).finally(() => setAsking(false));
    }
  };
  return (
    <button type="button" className={styles.main} data-tb="harness.main" data-tb-action={action.does} aria-disabled={busy || undefined} aria-describedby={name} onClick={pressOnce(press)}>
      {t(busy ? "action.refresh.doing" : action.words)}
    </button>
  );
}

/** The sentence of a state with what the program said under it, and more time for a check that ran out of it (HARNESS-TIME-01). */
function About({ status, harness, provider }: { readonly status: HarnessStatus; readonly harness: string; readonly provider: string | null }) {
  const { words, said } = stateAbout(status, harness, provider);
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

/** One of a harness's several profiles, which has a state and a next step of its own. */
function ProfileLine({ status, profile, harness }: { readonly status: HarnessStatus; readonly profile: HarnessProfile; readonly harness: string }) {
  const label = useId();
  const row = rowOf(status);
  return (
    <li data-tb="harness.profile" data-tb-profile={profile.id} data-tb-state={status.state} data-tb-why={status.why ?? undefined} data-tb-note={status.note ?? undefined}>
      <div className={styles.line}>
        <span className={styles.facts}>
          <StateMark mark={row.mark} />
          <span id={label} className={styles.name} data-tb-data="">{profile.displayName || profile.id}</span>
          <Facts row={row} provider={null} />
        </span>
        <MainAction action={row.action} status={status} name={label} />
      </div>
      <div className={styles.panel}><About status={status} harness={harness} provider={null} /></div>
    </li>
  );
}

function HarnessRow({ definition, profiles, statuses, opened, marked, onOpen }: {
  readonly definition: HarnessDefinition;
  readonly profiles: readonly HarnessProfile[];
  readonly statuses: readonly HarnessStatus[];
  readonly opened: boolean;
  readonly marked: string | null;
  readonly onOpen: () => void;
}) {
  const { id, off, settings } = definition;
  const panel = useId();
  const provider = useStore(setup, state => state.providerName);
  const first = speaksFor(statuses)!;
  const status: HarnessStatus = off ? { ...first, state: "off", why: null, note: null } : first;
  const row = !off && statuses.length > 1 ? rowOfAll(statuses) : rowOf(status);
  // Trebell Native's row leads to its provider, whatever its state.
  const native = id === "native", harness = harnessWords(id), calls = native ? (provider ?? status.provider ?? null) : null;
  const action: Action | null = native ? { does: "provider", words: "harnesses.providerAndKey" } : row.action;
  // A harness that is switched off is asked about itself once somebody looks at it.
  const unasked = opened && off && first.checkedAtMs === null && !first.checking;
  useEffect(() => { if (unasked) void checkHarness(first.id); }, [unasked, first.id]);
  const own = SETTINGS.filter(setting => setting.of === id && settings.some(name => rowName(setting) === `harness.${name}`));
  return (
    <li className={styles.row} data-tb-setting={`harnesses.${id}`} data-tb-marked={marked === `harnesses.${id}` || undefined}>
      <div className={styles.line}>
        <button type="button" className={styles.facts} data-tb="harness.row" data-tb-harness={id} data-tb-state={status.state} data-tb-why={status.why ?? undefined} data-tb-note={status.note ?? undefined}
          aria-expanded={opened} aria-controls={opened ? panel : undefined} onClick={pressOnce(onOpen)}>
          <StateMark mark={row.mark} />
          <span id={`${panel}n`} className={styles.name}>{harness}</span>
          <Facts row={row} provider={calls} />
        </button>
        <MainAction action={action} status={status} name={`${panel}n`} />
      </div>
      {opened && (
        <div id={panel} className={styles.panel}>
          {native && calls !== null && <p>{t("harnesses.native.calls", { provider: calls })}</p>}
          {(off || statuses.length < 2) && <About status={status} harness={harness} provider={calls} />}
          {own.map(setting => <SettingRow key={setting.id} setting={setting} marked={marked === rowName(setting)} />)}
          {statuses.length > 1 && !off && <ul className={styles.profiles}>{statuses.map((each, at) => <ProfileLine key={each.id} status={each} profile={profiles[at]!} harness={harness} />)}</ul>}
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

const READING_MS = 200;
/** The harness a way leads to: its row, or a setting in it. */
const harnessOf = (setting: string | undefined): string | null => SETTINGS.find(({ id }) => id === setting)?.of ?? null;

export function Harnesses({ marked, go }: ListProps) {
  const { state, reason, definitions, profiles } = useStore(harnessList);
  const { of, lists } = useKnown();
  const connected = useTrebell(({ connection }) => connection.status === "ready");
  const times = useTimes();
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
          <HarnessRow key={definition.id} definition={definition} profiles={its} statuses={its.map(({ id }) => of[id]!)} opened={opened === definition.id} marked={marked} onOpen={() => setOpened(opened === definition.id ? null : definition.id)} />
        ))}
      </ul>
    </>
  );
}
