import { useEffect, useId, useState, type ReactNode } from "react";
import { useStore } from "zustand";
import { pressOnce } from "../press/press-once";
import { t } from "../strings/strings";
import { Choice, Field, numberOf, Switch } from "./controls";
import { isChanged, isOwn, sameValue, type OwnSetting, type Setting, type SettingValue, type ValueSetting, type Words } from "./table";
import { settingsValues, useSettings, type Failure } from "./values";
import styles from "./SettingsBody.module.css";

// One setting, one row (SETTINGS-ROW-01): its name and what it does, its control, and under it what there is to say of it, how its save went
// among it.

/** A save that answers within this says nothing. */
const SAVING_MS = 200;

const say = ({ id, values }: Words): string => t(id, values);
/** Whether a control takes the row's whole width under the words. */
const isWide = ({ control }: Setting): boolean => control.kind === "switches" || (control.kind === "text" && control.lines !== undefined) || (control.kind === "own" && control.wide === true);

function Row({ setting, words, marked, state, reason, slow = false, failure = null, children }: {
  readonly setting: Setting;
  /** What the ids of its words begin with. */
  readonly words: string;
  readonly marked: boolean;
  readonly state: "as-came" | "changed" | "saving" | "failed" | "off" | "unread";
  readonly reason: Words | null;
  readonly slow?: boolean;
  readonly failure?: Failure | null;
  readonly children: ReactNode;
}) {
  const { id, name, about, control, takes, Line } = setting;
  const wide = isWide(setting);
  const group = control.kind === "switches";
  return (
    <div className={wide ? `${styles.row} ${styles.wide}` : styles.row} data-tb="settings.row" data-tb-setting={id} data-tb-state={state} data-tb-marked={marked || undefined}
      role={group ? "group" : undefined} aria-labelledby={group ? `${words}n` : undefined}>
      <div className={styles.words}>
        <p id={`${words}n`} className={styles.name}>{t(name)}</p>
        <p id={`${words}a`}>{t(about)}</p>
        {Line && <Line />}
        {takes && <p data-tb="settings.takesEffect">{t(takes)}</p>}
        {reason && <p id={`${words}r`} className={styles.reason} data-tb="settings.offReason">{say(reason)}</p>}
      </div>
      <div className={styles.control}>
        {slow && <span className={styles.saving} role="status" data-tb="settings.saving">{t("action.save.doing")}</span>}
        {children}
      </div>
      {failure && (
        <p className={styles.failure} role="alert" data-tb="settings.error">
          {t("settings.saveFailed")} <span data-tb-data="">{failure.reason}</span>{" "}
          <button type="button" data-tb="settings.retry" onClick={pressOnce(() => settingsValues.retry(id))}>{t("action.retry")}</button>
        </p>
      )}
    </div>
  );
}

function ValueRow({ setting, marked }: { readonly setting: ValueSetting; readonly marked: boolean }) {
  const { id, name, control, came } = setting;
  const words = useId();
  const shown = useStore(settingsValues.store, state => state.shown);
  const since = useStore(settingsValues.store, state => state.saving[id] ?? null);
  const failure = useStore(settingsValues.store, state => state.failed[id] ?? null);
  const [slow, setSlow] = useState(false);
  useEffect(() => settingsValues.show(id), [id]);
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
  const change = (next: SettingValue): void => { if (!sameValue(next, value)) settingsValues.save(id, setting.change(next), name); };
  const state = shown === null ? "unread" : reason ? "off" : failure ? "failed" : slow ? "saving" : isChanged(setting, shown) ? "changed" : "as-came";
  const shared = { labelledBy: `${words}n`, describedBy: reason ? `${words}a ${words}r` : `${words}a`, off };
  const on = value as Readonly<Record<string, boolean>>;
  return (
    <Row setting={setting} words={words} marked={marked} state={state} reason={reason} slow={slow} failure={failure}>
      {control.kind === "choice" && <Choice {...shared} control={control} value={value as string} name={t(name)} onChange={change} />}
      {control.kind === "switch" && <Switch {...shared} on={value === true} onChange={change} />}
      {control.kind === "number" && (
        <Field {...shared} numeric saved={value === null ? "" : String(value)} parse={text => numberOf(text, control)} placeholder={control.empty && t(control.empty)} unit={control.unit && t(control.unit)} onChange={change} />
      )}
      {control.kind === "text" && <Field {...shared} saved={value as string} parse={text => ({ value: text.trim() })} lines={control.lines} placeholder={control.placeholder && t(control.placeholder)} onChange={change} />}
      {control.kind === "switches" && (
        <ul className={styles.switches}>
          {control.switches.map(each => (
            <li key={each.value}>
              <span><span id={words + each.value}>{t(each.name)}</span>{each.note && <small id={`${words}${each.value}n`}>{t(each.note)}</small>}</span>
              <Switch on={on[each.value] === true} option={each.value} labelledBy={words + each.value} describedBy={each.note ? `${words}${each.value}n` : undefined} off={off} onChange={next => change({ ...on, [each.value]: next })} />
            </li>
          ))}
        </ul>
      )}
    </Row>
  );
}

function OwnRow({ setting, marked }: { readonly setting: OwnSetting; readonly marked: boolean }) {
  const words = useId();
  const changed = useSettings(settings => isChanged(setting, settings));
  const { Own } = setting.control;
  return (
    <Row setting={setting} words={words} marked={marked} state={changed ? "changed" : "as-came"} reason={null}>
      <Own labelledBy={`${words}n`} describedBy={`${words}a`} />
    </Row>
  );
}

export function SettingRow({ setting, marked }: { readonly setting: Setting; readonly marked: boolean }) {
  return isOwn(setting) ? <OwnRow setting={setting} marked={marked} /> : <ValueRow setting={setting} marked={marked} />;
}
