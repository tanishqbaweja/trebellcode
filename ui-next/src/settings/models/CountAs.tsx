import { useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { CaretDownIcon } from "@phosphor-icons/react/dist/csr/CaretDown";
import { useStore } from "zustand";
import { Picker, type PickerGroup, type PickerOption } from "../../composer/Picker";
import { providerWords } from "../../format/names";
import { pressOnce } from "../../press/press-once";
import type { CountableModels } from "../../protocol/wire";
import { harnessWords } from "../../sidebar/rows";
import { t } from "../../strings/strings";
import { useEntryKeys } from "../entries";
import type { OwnControl } from "../parts";
import { ReadFailed, useSlow } from "../read";
import { useReads } from "../reads";
import { SaveFailed } from "../SaveFailed";
import { settingsValues } from "../values";
import { changeCount, closeCount, countForm, openCount, type CountForm } from "./count-form";
import { countable, countAs, countAsSave, countedIn, countItself, entryKey, nameIn, targetsOf, type Countable, type CountedAs } from "./countable";
import { keyOf } from "./price-list";
import body from "../SettingsBody.module.css";
import styles from "./CountAs.module.css";

// Which models count as another in the totals of Usage, or not at all (PROVIDER-SAME-01).

type ModelOf = Pick<Countable, "harness" | "provider" | "id">;
const whereWords = ({ harness, provider }: Pick<ModelOf, "harness" | "provider">): string => (provider ? t("start.harness.named", { harness: harnessWords(harness), profile: providerWords(provider) }) : harnessWords(harness));
const OUT = "", ofEntry = ({ harness, provider, model: id }: CountedAs): ModelOf => ({ harness, provider, id });

function Pick({ field, label, value, words, options, after, off, onPick }: {
  readonly field: "model" | "as"; readonly label: string; readonly value: string | null; readonly words: ReactNode; readonly options: readonly PickerOption[]; readonly after?: readonly PickerGroup[]; readonly off: boolean; readonly onPick: (value: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const id = useId();
  return (
    <div className={styles.field}>
      <span id={id}>{label}</span>
      <Picker hook="models.countAsPick" data={{ "data-tb-field": field, ...(value === null ? {} : { "data-tb-value": value }) }} look={body.picker} labelledBy={`${id} ${id}v`} listName={label} open={open} onOpen={setOpen} off={off ? "" : null} options={options} {...(after ? { after } : {})}
        onPick={next => { onPick(next); return false; }}>
        <span id={`${id}v`}>{words}</span>
        <CaretDownIcon aria-hidden="true" focusable="false" />
      </Picker>
    </div>
  );
}

function Form({ form, all, labelledBy }: { readonly form: CountForm; readonly all: CountableModels; readonly labelledBy?: string }) {
  const { of, model, as } = form, box = useRef<HTMLFormElement>(null), save = model && countAsSave(model);
  const saving = useStore(settingsValues.store, state => save !== null && state.saving[save] !== undefined), slow = useSlow(saving);
  const failure = useStore(settingsValues.store, state => (save === null ? null : (state.failed[save] ?? null)));
  useEffect(() => (save === null ? undefined : settingsValues.show(save)), [save]);
  useLayoutEffect(() => { box.current?.querySelector<HTMLElement>('[data-tb="models.countAsPick"]')?.focus(); }, [of]);
  const theirs = model ? countedIn(all, model) : [], targets = model ? targetsOf(all, model) : null, ready = model !== null && as !== undefined && theirs.length === 0 && !saving;
  const mine = all.models.filter(each => each.mine && !all.modelsCountAs.some(entry => entryKey(entry) === keyOf(each)));
  const back = useRef<Element | null>(null);
  useLayoutEffect(() => { back.current = box.current!.closest('[data-tb="settings.list"]'); }, []);
  const leave = (): void => {
    closeCount();
    queueMicrotask(() => { if (document.activeElement === document.body) back.current?.querySelector<HTMLElement>(of === null ? '[data-tb="settings.add"]' : `[data-tb-entry="${CSS.escape(of)}"] > button`)?.focus(); });
  };
  const send = (): void => {
    if (ready) void countAs(model, as).then(saved => { if (saved) leave(); });
    else if (!saving) box.current?.querySelector<HTMLElement>(`[data-tb-field="${model === null || theirs.length > 0 ? "model" : "as"}"]`)?.focus();
  };
  const option = (each: Countable, checked: boolean, value: string, where = false): PickerOption => ({
    value, checked, hook: "settings.option", data: { "data-tb-value": value }, children: <><span data-tb-data="">{each.name}</span>{where && <small className={body.means}>{whereWords(each)}</small>}</>,
  });
  const chosen = as === null ? t("models.countAs.leaveOut") : as === undefined || !model ? t("models.countAs.choose") : <span data-tb-data="">{nameIn(all, { ...model, id: as })}</span>;
  return (
    <form ref={box} className={styles.form} data-tb="settings.form" aria-labelledby={labelledBy} aria-label={labelledBy === undefined ? t("models.countAs") : undefined} onSubmit={event => { event.preventDefault(); send(); }} onKeyDown={event => {
      if (event.key !== "Escape" || event.nativeEvent.isComposing) return;
      event.preventDefault();
      event.stopPropagation();
      if (!event.repeat) leave();
    }}>
      {of === null && (
        <Pick field="model" label={t("models.countAs.model")} value={model && keyOf(model)} words={model ? <span data-tb-data="">{nameIn(all, model)}</span> : t("models.countAs.choose")} off={saving}
          options={mine.map(each => option(each, model !== null && keyOf(each) === keyOf(model), keyOf(each), true))}
          onPick={key => { const picked = mine.find(each => keyOf(each) === key)!; changeCount({ model: { harness: picked.harness, provider: picked.provider, id: picked.id }, as: undefined }); }} />
      )}
      {theirs.length > 0 ? <p className={styles.wrong} role="status" data-tb="settings.fieldError" data-tb-field="model">{t(theirs.length === 1 ? "models.countAs.others" : "models.countAs.othersMany", { names: theirs.map(entry => nameIn(all, ofEntry(entry))).join(", ") })}</p> : model && targets && (
        <Pick field="as" label={t("models.countAs.pick")} value={as === null ? OUT : (as ?? null)} words={chosen} off={saving}
          options={targets.known.map(each => option(each, each.id === as, each.id))}
          after={[...(targets.others.length > 0 ? [{ options: targets.others.map(each => option(each, each.id === as, each.id)) }] : []), { options: [{ value: OUT, checked: as === null, hook: "settings.option", data: { "data-tb-value": OUT }, children: t("models.countAs.leaveOut") }] }]}
          onPick={id => changeCount({ as: id === OUT ? null : id })} />
      )}
      {failure && <SaveFailed failure={failure} onRetry={() => settingsValues.retry(save!)} />}
      <div className={styles.buttons}>
        <button type="submit" className={styles.save} data-tb="settings.formSave" aria-disabled={!ready || undefined} onClick={pressOnce(() => {})}>{t(slow ? "action.save.doing" : "action.save")}</button>
        <button type="button" className={body.back} data-tb="settings.formCancel" onClick={pressOnce(leave)}>{t("action.cancel")}</button>
      </div>
    </form>
  );
}

function Entry({ entry, all, form, stop }: { readonly entry: CountedAs; readonly all: CountableModels; readonly form: CountForm | null; readonly stop: boolean }) {
  const id = useId(), of = ofEntry(entry), key = entryKey(entry), save = countAsSave(of), tab = stop ? 0 : -1;
  const failure = useStore(settingsValues.store, state => state.failed[save] ?? null);
  useEffect(() => settingsValues.show(save), [save]);
  return (
    <li className={styles.entry} data-tb="settings.entry" data-tb-entry={key} data-tb-state={entry.as === null ? "left-out" : "counts-as"}>
      <button type="button" className={styles.line} tabIndex={tab} aria-expanded={form !== null} onClick={pressOnce(() => { if (form) closeCount(); else openCount({ of: key, model: of, as: entry.as }); })}>
        <span id={`${id}n`} className={styles.name}><span data-tb-data="">{nameIn(all, of)}</span><small>{whereWords(of)}</small></span>
        <span>{entry.as === null ? t("models.countAs.not") : t("models.countAs.as", { model: nameIn(all, { ...of, id: entry.as }) })}</span>
      </button>
      <button type="button" className={body.back} data-tb="settings.remove" tabIndex={tab} aria-describedby={`${id}n`} onClick={pressOnce(() => void countItself(of, entry.as))}>{t("action.remove")}</button>
      {failure && !form && <SaveFailed failure={failure} onRetry={() => settingsValues.retry(save)} />}
      {form && <Form form={form} all={all} labelledBy={`${id}n`} />}
    </li>
  );
}

export function CountAs({ labelledBy }: OwnControl) {
  const { answer, reading, failed } = useReads(countable), form = useStore(countForm, state => state.form);
  const slow = useSlow(answer === null && failed === null), add = useRef<HTMLButtonElement>(null);
  // By their names, so that one that is brought back stands where it was.
  const entries = answer === null ? [] : [...answer.modelsCountAs].sort((a, b) => nameIn(answer, ofEntry(a)).localeCompare(nameIn(answer, ofEntry(b)), "en"));
  const { stop, list } = useEntryKeys(entries.map(entryKey), add);
  return (
    <div className={styles.all} data-tb="settings.list" data-tb-setting="models.countAs">
      {failed !== null && <ReadFailed words={t("models.countAs.failed")} reason={failed} reading={reading} onRetry={() => void countable.read()} />}
      {answer === null && failed === null && slow && <p className={body.quiet} role="status">{t("models.countAs.reading")}</p>}
      {answer !== null && entries.length === 0 && <p className={body.quiet} data-tb="settings.empty">{t("models.countAs.none")}</p>}
      {answer !== null && entries.length > 0 && <ul {...list} className={body.plain} aria-labelledby={labelledBy}>{entries.map(entry => <Entry key={entryKey(entry)} entry={entry} all={answer} form={form?.of === entryKey(entry) ? form : null} stop={stop === entryKey(entry)} />)}</ul>}
      {answer !== null && form !== null && form.of === null && <Form form={form} all={answer} />}
      {answer !== null && <button ref={add} type="button" className={styles.save} data-tb="settings.add" hidden={form !== null && form.of === null} onClick={pressOnce(() => openCount())}>{t("action.add")}</button>}
    </div>
  );
}
