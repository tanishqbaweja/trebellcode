import { useEffect, useState } from "react";
import { useStore } from "zustand";
import { offerUndo } from "../app/undo";
import { Picker } from "../composer/Picker";
import { pressOnce } from "../press/press-once";
import { countable, countAs, countAsSave, countItself, targetsOf, type Countable } from "../settings/models/countable";
import { ReadFailed } from "../settings/read";
import { SaveFailed } from "../settings/SaveFailed";
import { settingsValues } from "../settings/values";
import { t } from "../strings/strings";
import { whereWords } from "./used-model";
import controls from "../settings/SettingsBody.module.css";
import styles from "./Usage.module.css";

const NONE = { known: [], others: [] };
/** What a closer look at a model offers of the totals (PROVIDER-SAME-01): to count it as another, or not at all. Which there are is asked for at the press. */
export function CountAs({ of }: { readonly of: { readonly harness: string; readonly provider: string | null; readonly id: string } }) {
  const [open, setOpen] = useState(false);
  const { answer, reading, failed } = useStore(countable.store), save = countAsSave(of);
  const failure = useStore(settingsValues.store, state => state.failed[save] ?? null), saving = useStore(settingsValues.store, state => state.saving[save] !== undefined);
  useEffect(() => settingsValues.show(save), [save]);
  const { known, others } = answer ? targetsOf(answer, of) : NONE;
  // It was asked for, and there is no other one.
  const [none, setNone] = useState(false);
  const change = (as: string | null, words: string): void => {
    void countAs(of, as).then(saved => { if (saved) offerUndo(words, () => void countItself(of)); });
  };
  const ask = async (): Promise<void> => {
    await countable.read();
    const read = countable.store.getState();
    if (read.failed !== null || read.answer === null) return;
    const { known: near, others: far } = targetsOf(read.answer, of);
    setNone(near.length + far.length === 0);
    setOpen(near.length + far.length > 0);
  };
  const option = (each: Countable) => ({ value: each.id, checked: false, hook: "settings.option", data: { "data-tb-value": each.id }, children: <span data-tb-data="">{each.name}</span> });
  return (
    <div className={styles.counts}>
      <Picker hook="models.lookCountAs" look={styles.words} listName={t("models.countAs.pick")} actions open={open} onOpen={next => { if (next) void ask(); else setOpen(false); }} off={saving || reading ? "" : null}
        options={known.map(option)} after={others.length > 0 ? [{ options: others.map(option) }] : []}
        onPick={id => {
          change(id, t("models.countAs.done", { model: [...known, ...others].find(each => each.id === id)?.name ?? id }));
          return false;
        }}>{t("models.look.countAs")}</Picker>
      <button type="button" className={controls.back} data-tb="models.lookLeaveOut" aria-disabled={saving || undefined} onClick={pressOnce(() => { if (!saving) change(null, t("models.countAs.left")); })}>{t("models.look.leaveOut")}</button>
      {failed !== null && <ReadFailed words={t("models.countAs.failed")} reason={failed} reading={reading} onRetry={() => void ask()} />}
      {none && <p role="status">{t("models.countAs.noOther", { harness: whereWords(of) })}</p>}
      {failure && <SaveFailed failure={failure} onRetry={() => settingsValues.retry(save)} />}
    </div>
  );
}
