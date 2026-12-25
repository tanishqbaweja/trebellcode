import { useEffect, useId, useMemo, useState, type ReactNode } from "react";
import { useStore } from "zustand";
import { pressOnce } from "../press/press-once";
import { t, type StringValues } from "../strings/strings";
import { Choice, Field, numberOf, Slider, Switch } from "./controls";
import { openSettings } from "./open";
import { useParts } from "./parts";
import { hasOwn } from "./places";
import { sameValue } from "./same-value";
import { useScope, useShown } from "./scope";
import { Source, Differ } from "./source";
import { heldBy, isChanged, isOwn, rowName, type OwnSetting, type Setting, type SettingValue, type ValueSetting, type Words } from "./table";
import { valueWords } from "./value-words";
import { useSettings, type Failure, type Making, type Patch, type Settings } from "./values";
import styles from "./SettingsBody.module.css";

// One setting, one row (SETTINGS-ROW-01): its name and what it does, its control, and under it what there is to say of it, how its save went
// among it.

/** A save that answers within this says nothing. */
const SAVING_MS = 200;

const say = ({ id, values }: Words): string => t(id, values);
/** Whether a control takes the row's whole width under the words. */
const isWide = ({ control }: Setting): boolean => control.kind === "switches" || (control.kind === "text" && control.lines !== undefined) || ((control.kind === "own" || control.kind === "part") && control.wide === true);

/** A failed save, with the reason and a way to send it again. */
export function SaveFailed({ failure, onRetry }: { readonly failure: Pick<Failure, "reason" | "fails">; readonly onRetry: () => void }) {
  return (
    <p className={styles.failure} role="alert" data-tb="settings.error">
      {failure.fails ? t(failure.fails.id, failure.fails.values) : t("settings.saveFailed")} <span data-tb-data="">{failure.reason}</span>{" "}
      <button type="button" data-tb="settings.retry" onClick={pressOnce(onRetry)}>{t("action.retry")}</button>
    </p>
  );
}

function Row({ setting, words, marked, state, reason, slow = false, failure = null, onRetry, back, ask, children }: {
  readonly setting: Setting;
  /** What the ids of its words begin with. */
  readonly words: string;
  readonly marked: boolean;
  readonly state: "as-came" | "changed" | "saving" | "failed" | "off" | "unread";
  readonly reason: (Words & { readonly go?: string }) | null;
  readonly slow?: boolean;
  readonly failure?: Failure | null;
  readonly onRetry?: () => void;
  /** What brings back the value the setting came with, or the general one. */
  readonly back?: ReactNode;
  /** The question about the value that was picked. */
  readonly ask?: ReactNode;
  readonly children: ReactNode;
}) {
  const { id, name, about, control, takes, project } = setting;
  const held = useHeld(setting);
  const { Line, Below } = useParts(id);
  const wide = isWide(setting);
  const group = control.kind === "switches";
  return (
    <div className={wide ? `${styles.row} ${styles.wide}` : styles.row} data-tb="settings.row" data-tb-setting={rowName(setting)} data-tb-harness={setting.of} data-tb-state={state} data-tb-marked={marked || undefined}
      role={group ? "group" : undefined} aria-labelledby={group ? `${words}n` : undefined}>
      <div className={styles.words}>
        <p id={`${words}n`} className={styles.name}>{t(name, held)}</p>
        {about && <p id={`${words}a`}>{t(about, held)}</p>}
        {Line && <Line />}
        {project && <Source setting={setting} keys={project} />}
        {takes && <p data-tb="settings.takesEffect">{t(takes)}</p>}
        {reason && <p id={`${words}r`} className={styles.reason} data-tb="settings.offReason">{reason.go ? <button type="button" className={styles.link} onClick={pressOnce(() => openSettings(reason.go))}>{say(reason)}</button> : say(reason)}</p>}
      </div>
      <div className={styles.control}>
        {slow && <span className={styles.saving} role="status" data-tb="settings.saving">{t("action.save.doing")}</span>}
        {children}
        {back}
      </div>
      {failure && onRetry && <SaveFailed failure={failure} onRetry={onRetry} />}
      {ask}
      {Below && <div className={styles.below}><Below /></div>}
      {project && !isOwn(setting) && <Differ setting={setting} keys={project} />}
    </div>
  );
}

/** What a setting's name and sentence hold now. A value that is the same as before is the same object, so its row is not drawn for it. */
function useHeld(setting: Setting): StringValues | undefined {
  const { values } = useScope();
  const held = useStore(values.store, state => JSON.stringify(heldBy(setting, state.shown ?? {})));
  return useMemo(() => (held === undefined ? undefined : JSON.parse(held) as StringValues), [held]);
}

/** The change that takes a place's own value away, so the general one counts there again. */
const takenAway = (keys: readonly string[]): Patch => Object.fromEntries(keys.map(key => [key, undefined]));

/** A setting's change where it is made: a place gets each part of a setting of several for itself, so none of them follows the general one. */
export function changeHere(setting: ValueSetting, value: SettingValue, inPlace: boolean, shown: Settings): Making {
  const change = setting.change(value);
  return inPlace && setting.project && typeof change !== "function" ? { ...Object.fromEntries(setting.project.map(key => [key, shown[key]])), ...change } : change;
}

function ValueRow({ setting, marked }: { readonly setting: ValueSetting; readonly marked: boolean }) {
  const { id, name, control, came, project } = setting;
  const named = useHeld(setting);
  const { Pick } = useParts(id);
  const words = useId();
  const { place, values } = useScope();
  const shown = useShown();
  const own = useStore(values.store, state => (place ? state.shown : null));
  const since = useStore(values.store, state => state.saving[id] ?? null);
  const failure = useStore(values.store, state => state.failed[id] ?? null);
  const [slow, setSlow] = useState(false);
  const { Ask } = useParts(id);
  const [asked, setAsked] = useState<{ readonly value: SettingValue } | null>(null);
  useEffect(() => values.show(id), [values, id]);
  useEffect(() => {
    if (since === null) return;
    const timer = setTimeout(() => setSlow(true), Math.max(0, since + SAVING_MS - Date.now()));
    return () => {
      clearTimeout(timer);
      setSlow(false);
    };
  }, [since]);
  const value = shown === null ? came : setting.read(shown);
  const reason = shown === null ? null : (setting.off?.(shown) ?? null);
  const off = shown === null || reason !== null;
  const save = (next: SettingValue): void => {
    if (shown !== null) values.save(id, changeHere(setting, next, place !== null, shown), name, named);
  };
  const change = (next: SettingValue): void => {
    const same = sameValue(next, value);
    if (Ask) setAsked(same ? null : { value: next });
    else if (!same) save(next);
  };
  const ask = Ask && asked && (
    <Ask key={String(asked.value)} value={asked.value} onAnswer={yes => {
      setAsked(null);
      if (yes) save(asked.value);
    }} />
  );
  // In a project what is its own can be taken away, and here what is not as it came can be put back.
  const hasIts = place !== null && project !== undefined && hasOwn(own ?? undefined, project);
  const changed = shown !== null && (place ? hasIts : isChanged(setting, shown));
  const state = shown === null ? "unread" : reason ? "off" : failure ? "failed" : slow ? "saving" : changed ? "changed" : "as-came";
  const shared = { labelledBy: `${words}n`, describedBy: [setting.about && `${words}a`, reason && `${words}r`].filter(Boolean).join(" ") || undefined, off };
  const on = value as Readonly<Record<string, boolean>>;
  const back = !changed || off ? null : place ? (
    <button type="button" className={styles.back} data-tb="settings.useGeneral" aria-describedby={`${words}n`} onClick={pressOnce(() => values.save(id, takenAway(project ?? []), name, named))}>{t("settings.from.useGeneral")}</button>
  ) : (
    <button type="button" className={styles.back} data-tb="settings.putBack" aria-describedby={`${words}n`} title={t("settings.putBack.tip", { value: valueWords(setting, came, shown ?? {}) })} onClick={pressOnce(() => change(came))}>{t("action.putBack")}</button>
  );
  return (
    <Row setting={setting} words={words} marked={marked} state={state} reason={reason} slow={slow} failure={failure} onRetry={() => values.retry(id)} back={back} ask={ask}>
      {control.kind === "slider" && (
        <Slider {...shared} control={control} value={value as number} onLand={() => values.land(id)} onMove={next => { if (shown !== null) values.move(id, changeHere(setting, next, place !== null, shown), name, named); }} />
      )}
      {control.kind === "part" && Pick && <Pick {...shared} value={value} onChange={change} />}
      {control.kind === "choice" && <Choice {...shared} control={control} value={value as string} name={t(name, named)} onChange={change} />}
      {control.kind === "switch" && <Switch {...shared} on={value === true} onChange={change} />}
      {control.kind === "number" && (
        <Field {...shared} numeric saved={value === null ? "" : String(value)} parse={text => numberOf(text, control)} placeholder={control.empty && t(control.empty)} unit={control.unit && t(control.unit)} onChange={change} />
      )}
      {control.kind === "text" && <Field {...shared} saved={value as string} parse={text => ({ value: text.trim() })} lines={control.lines} most={control.most} placeholder={control.placeholder && t(control.placeholder)} onChange={change} />}
      {control.kind === "switches" && (
        <ul className={styles.switches}>
          {control.switches.map(each => (
            <li key={each.value}>
              <span><span id={words + each.value}>{t(each.name, each.named)}</span>{each.note && <small id={`${words}${each.value}n`}>{t(each.note)}</small>}</span>
              <Switch on={on[each.value] === true} option={each.value} labelledBy={words + each.value} describedBy={each.note ? `${words}${each.value}n` : undefined} off={off} onChange={next => change({ ...on, [each.value]: next })} />
            </li>
          ))}
        </ul>
      )}
    </Row>
  );
}

const never = (): null => null;

function OwnRow({ setting, marked }: { readonly setting: OwnSetting; readonly marked: boolean }) {
  const words = useId();
  const settings = useSettings(shown => shown);
  const { Own, useOff = never } = useParts(setting.id);
  const why = useOff() ?? setting.off?.(settings) ?? null, reason = why === "said" ? null : why;
  return (
    <Row setting={setting} words={words} marked={marked} state={why ? "off" : isChanged(setting, settings) ? "changed" : "as-came"} reason={reason}>
      {Own && <Own labelledBy={`${words}n`} describedBy={[setting.about && `${words}a`, reason && `${words}r`].filter(Boolean).join(" ") || undefined} off={why !== null} />}
    </Row>
  );
}

export function SettingRow({ setting, marked }: { readonly setting: Setting; readonly marked: boolean }) {
  return isOwn(setting) ? <OwnRow setting={setting} marked={marked} /> : <ValueRow setting={setting} marked={marked} />;
}
