import { useEffect, useRef, useState } from "react";
import { useStore } from "zustand";
import { pressOnce } from "../../press/press-once";
import { Question } from "../../shell/Question";
import { t } from "../../strings/strings";
import { showSection } from "../open";
import { CHANGED, sectionOf, SECTIONS } from "../sections";
import { SaveFailed } from "../SettingRow";
import { isChanged, isOwn, nameOf, present, rowName, SETTINGS, type ValueSetting } from "../table";
import { valueWords } from "../value-words";
import { settingsValues, useSettings, type Settings } from "../values";
import styles from "../SettingsBody.module.css";

// What is not as it came, and putting it back (SETTINGS-CHANGED-01). It is about this computer's settings: what a project does its own way is
// in Projects. What the person filled in, such as keys, servers and models, is no change and is never emptied by it.

const changedOnes = (values: Settings): readonly ValueSetting[] => present(SETTINGS, values).filter((setting): setting is ValueSetting => !isOwn(setting) && isChanged(setting, values));
const putBack = (settings: readonly ValueSetting[]): void => settingsValues.saveAll(settings.map(setting => ({ id: setting.id, patch: setting.change(setting.came), name: setting.name, named: setting.named, alone: setting.alone })));

/** The rail's foot: how many settings are not as they came. */
export function ChangedFoot({ open, onOpen }: { readonly open: boolean; readonly onOpen: () => void }) {
  const values = useSettings(shown => shown);
  const count = changedOnes(values).length;
  return (
    <button type="button" className={styles.foot} data-tb="settings.changed" data-tb-section={CHANGED.id} data-tb-count={count} aria-current={open ? "true" : undefined} onClick={pressOnce(onOpen)}>
      <span>{t("settings.changed")}</span>{count > 0 && <span data-tb-data="">{count}</span>}
    </button>
  );
}

export function Changed() {
  const values = useSettings(shown => shown);
  const [asking, setAsking] = useState(false);
  const list = useRef<HTMLDivElement>(null);
  const changed = changedOnes(values);
  // Put back takes its own entry away. The keyboard goes to the next one, or with none left stays in the list.
  const next = (id: string): void => {
    const all = [...(list.current?.querySelectorAll<HTMLElement>('[data-tb="settings.changedItem"]') ?? [])], at = all.findIndex(item => item.dataset["tbId"] === id);
    (all[at + 1] ?? all[at - 1])?.querySelector<HTMLElement>('[data-tb="settings.putBack"]')?.focus();
  };
  useEffect(() => { if (document.activeElement === document.body) list.current?.focus({ preventScroll: true }); }, [changed.length]);
  return (
    <div ref={list} className={styles.rows} tabIndex={-1} data-tb-page={CHANGED.id}>
      {changed.length === 0 ? <p className={styles.quiet} data-tb="settings.changedNone">{t("settings.changed.none")}</p> : (
        <button type="button" className={styles.back} data-tb="settings.putAllBack" onClick={pressOnce(() => setAsking(true))}>{t("settings.putAll")}</button>
      )}
      {SECTIONS.map(({ id, name }) => {
        const own = changed.filter(setting => sectionOf(setting.id) === id);
        return own.length === 0 ? null : (
          <section key={id}>
            <h3 className={styles.group}>{t(name)}</h3>
            <ul className={styles.plain}>{own.map(setting => <ChangedItem key={setting.id} setting={setting} values={values} onGone={() => next(setting.id)} />)}</ul>
          </section>
        );
      })}
      {asking && (
        <Question hook="dialog.putAllBack" heading={t("settings.putAll.question", { count: changed.length })} confirm={t("settings.putAll")} onCancel={() => setAsking(false)} onConfirm={() => { setAsking(false); putBack(changed); }}>
          <p>{t("settings.putAll.about")}</p>
        </Question>
      )}
    </div>
  );
}

function ChangedItem({ setting, values, onGone }: { readonly setting: ValueSetting; readonly values: Settings; readonly onGone: () => void }) {
  const { id, came } = setting;
  const failure = useStore(settingsValues.store, state => state.failed[id] ?? null);
  useEffect(() => settingsValues.show(id), [id]);
  return (
    <li className={styles.row} data-tb="settings.changedItem" data-tb-setting={rowName(setting)} data-tb-harness={setting.of} data-tb-id={id}>
      <div className={styles.words}>
        <button type="button" className={styles.link} onClick={pressOnce(() => showSection(sectionOf(id), { setting: id, focus: true }))}>{nameOf(setting)}</button>
        <p>{t("settings.changed.now", { value: valueWords(setting, setting.read(values), values) })}</p>
        <p>{t("settings.changed.came", { value: valueWords(setting, came, values) })}</p>
      </div>
      <div className={styles.control}>
        <button type="button" className={styles.back} data-tb="settings.putBack" onClick={pressOnce(() => { onGone(); putBack([setting]); })}>{t("action.putBack")}</button>
      </div>
      {failure && <SaveFailed failure={failure} onRetry={() => settingsValues.retry(id)} />}
    </li>
  );
}
