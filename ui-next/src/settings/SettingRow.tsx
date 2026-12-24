import { useEffect, useId, useState } from "react";
import { useStore } from "zustand";
import { pressOnce } from "../press/press-once";
import { t } from "../strings/strings";
import { Choice, Switch } from "./controls";
import { sameValue, type Setting, type SettingValue } from "./table";
import { settingsValues } from "./values";
import styles from "./SettingsBody.module.css";

/** A save that answers within this says nothing. */
const SAVING_MS = 200;

/** One setting, one row (SETTINGS-ROW-01): its name and what it does, its control, and under it what there is to say of it, how its save went among it. */
export function SettingRow({ setting, marked }: { readonly setting: Setting; readonly marked: boolean }) {
  const { id, name, about, control, came, takes, Line } = setting;
  const words = useId();
  const read = useStore(settingsValues.store, state => state.shown !== null);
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
  const change = (next: SettingValue): void => { if (!sameValue(next, value)) settingsValues.save(id, setting.change(next), name); };
  const state = !read ? "unread" : failure ? "failed" : slow ? "saving" : sameValue(value, came) ? "as-came" : "changed";
  const wide = control.kind === "switches";
  return (
    <div className={wide ? `${styles.row} ${styles.wide}` : styles.row} data-tb="settings.row" data-tb-setting={id} data-tb-state={state} data-tb-marked={marked || undefined}
      role={wide ? "group" : undefined} aria-labelledby={wide ? `${words}n` : undefined}>
      <div className={styles.words}>
        <p id={`${words}n`} className={styles.name}>{t(name)}</p>
        <p id={`${words}a`}>{t(about)}</p>
        {Line && <Line />}
        {takes && <p data-tb="settings.takesEffect">{t(takes)}</p>}
      </div>
      <div className={styles.control}>
        {slow && <span className={styles.saving} role="status" data-tb="settings.saving">{t("action.save.doing")}</span>}
        {control.kind === "choice" && <Choice control={control} value={value as string} name={t(name)} labelledBy={`${words}n`} describedBy={`${words}a`} off={!read} onChange={change} />}
        {control.kind === "switch" && <Switch on={value === true} labelledBy={`${words}n`} describedBy={`${words}a`} off={!read} onChange={change} />}
        {control.kind === "switches" && (
          <ul className={styles.switches}>
            {control.switches.map(each => (
              <li key={each.value}>
                <span><span id={words + each.value}>{t(each.name)}</span>{each.note && <small id={`${words}${each.value}n`}>{t(each.note)}</small>}</span>
                <Switch on={(value as Readonly<Record<string, boolean>>)[each.value] === true} option={each.value} labelledBy={words + each.value} describedBy={each.note ? `${words}${each.value}n` : undefined} off={!read}
                  onChange={on => change({ ...(value as Readonly<Record<string, boolean>>), [each.value]: on })} />
              </li>
            ))}
          </ul>
        )}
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
