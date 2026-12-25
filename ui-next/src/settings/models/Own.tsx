import { useContext, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import { CaretDownIcon } from "@phosphor-icons/react/dist/csr/CaretDown";
import { CaretRightIcon } from "@phosphor-icons/react/dist/csr/CaretRight";
import { useStore } from "zustand";
import { supportedReasoningEfforts } from "../../../../src/model-reasoning-effort.mjs";
import { codexServiceTierOptions, CODEX_STANDARD_SERVICE_TIER } from "../../../../src/model-service-tier.mjs";
import { useHarnessChoices } from "../../app/harness-choices";
import { useHarnessModels } from "../../app/harness-models";
import { useProviderModels } from "../../app/provider-models";
import type { NativeModel, NativeModels } from "../../composer/catalog";
import { CODEX_LEVELS } from "../../composer/choices";
import { Picker } from "../../composer/Picker";
import type { ComposerRuntime } from "../../composer/saved-picks";
import { PROVIDER_NAMES, levelWords, providerWords } from "../../format/names";
import { pressOnce } from "../../press/press-once";
import { harnessWords } from "../../sidebar/rows";
import { t, type StringId } from "../../strings/strings";
import { useEntryKeys } from "../entries";
import { MarkedContext } from "../marked";
import type { OwnControl } from "../parts";
import { useSlow } from "../read";
import { SaveFailed } from "../SettingRow";
import { Suggested } from "../Suggested";
import { settingsValues, useSettings } from "../values";
import { changeOwn, closeOwn, entryOf, nameGiven, openOwn, ownForm, ownKey, ownModels, ownSave, priceIn, removeOwn, saveOwn, wrongIn, type OwnForm, type OwnModel } from "./own-list";
import { shortWords } from "./price-list";
import { PriceFields } from "./Prices";
import { pickedProvider } from "./table";
import body from "../SettingsBody.module.css";
import styles from "./Models.module.css";

// The models of the person's own (PROVIDER-OWN-01): added by their ID, or a harness's own with a name they know it by. A change shows in every
// open picker at once.

type Of = Pick<OwnForm, "runtime" | "provider">;
const ofWords = ({ runtime, provider }: Pick<OwnModel, "runtime" | "provider">): string => (provider ? t("start.harness.named", { harness: harnessWords(runtime), profile: providerWords(provider) }) : harnessWords(runtime));
const speedWords = (tier: string): string => (tier === CODEX_STANDARD_SERVICE_TIER ? t("composer.speed.standard") : ["fast", "priority"].includes(tier) ? t("composer.speed.fast") : tier);

/** What the harness of the form lists. It is read as that is picked. */
function useListOfForm({ runtime, provider }: Of): NativeModels {
  const native = runtime === "native";
  const own = useHarnessModels(runtime, native ? undefined : null), listed = useProviderModels(provider, "models.own", native);
  return native ? listed : own;
}

/** One of several values, as a field of the form. */
function Pick({ id, hook, label, value, options, off, onPick }: {
  readonly id: string; readonly hook: string; readonly label: string; readonly value: string; readonly off: boolean;
  readonly options: readonly { readonly value: string; readonly words: string }[];
  readonly onPick: (value: string) => void;
}) {
  const [open, setOpen] = useState(false);
  return (
    <Picker hook={hook} data={{ "data-tb-value": value }} look={body.picker} labelledBy={`${id} ${id}v`} listName={label} open={open} onOpen={setOpen} off={off ? "" : null}
      options={options.map(option => ({ value: option.value, checked: option.value === value, hook: "settings.option", data: { "data-tb-value": option.value }, children: option.words }))} onPick={next => { onPick(next); return false; }}>
      <span id={`${id}v`}>{options.find(option => option.value === value)?.words ?? value}</span>
      <CaretDownIcon aria-hidden="true" focusable="false" />
    </Picker>
  );
}

function Form({ form, labelledBy }: { readonly form: OwnForm; readonly labelledBy?: string | undefined }) {
  const settings = useSettings(shown => shown);
  const id = useId(), box = useRef<HTMLFormElement>(null);
  const { of, runtime, provider, name, thinking, speed, price, priced, pressed } = form, typed = form.id.trim(), named = provider ? providerWords(provider) : harnessWords(runtime);
  const key = of ?? ownKey({ ...form, id: typed }), save = ownSave(key);
  const failure = useStore(settingsValues.store, state => state.failed[save] ?? null), saving = useStore(settingsValues.store, state => state.saving[save] !== undefined);
  const slow = useSlow(saving);
  useEffect(() => settingsValues.show(save), [save]);
  const choices = useHarnessChoices(), list = useListOfForm(form), { state } = list.state;
  const model: NativeModel | undefined = list.models.find(each => each.id === typed), listed = state === "ready" ? model !== undefined && model.row["custom"] !== true : null;
  const known = useMemo(() => list.models.filter(({ row }) => row["custom"] !== true).map(each => ({ value: each.id, name: each.label })), [list]);
  const other = typed !== "" && ownKey({ ...form, id: typed }) !== of ? entryOf(settings, ownKey({ ...form, id: typed })) : null;
  const says: readonly [string, StringId] | null = typed === "" || state === "loading" ? null
    : other && (other.added !== false || nameGiven(other)) ? ["on-list", "models.own.onList"] : listed === true ? ["listed", "models.own.listed"] : ["unlisted", "models.own.unlisted"];
  const wrong = pressed ? wrongIn(form) : null, idWrong: StringId | null = wrong === "id" ? "models.own.noId" : wrong === "needs-provider" ? "models.own.needsProvider" : null;
  const advertised = model ? (supportedReasoningEfforts("codex", null, typed, model.row) as readonly string[]) : [], levels = advertised.length > 0 ? advertised : CODEX_LEVELS;
  const tiers = model ? (codexServiceTierOptions(model.row) as readonly { readonly id: string; readonly label: string }[]) : [];
  const field = (which: string): HTMLElement | null => box.current?.querySelector<HTMLElement>(`[data-tb-field="${which}"], [data-tb="${which}"]`) ?? null;
  // The first field takes the keyboard as the form opens.
  useLayoutEffect(() => { field(of === null ? "models.ownOf" : "name")?.focus(); }, [of]);
  // What was refused comes into view with room under what is said of it, and the keyboard goes there.
  const [refusals, setRefusals] = useState(0);
  useLayoutEffect(() => {
    if (refusals === 0) return;
    const at = wrongIn(ownForm.getState().form ?? form), into = field(at === "needs-provider" ? "id" : at === "price" ? "newInput" : (at ?? "name"));
    into?.focus({ preventScroll: true });
    (into?.parentElement?.querySelector('[data-tb="settings.fieldError"]') ?? into)?.scrollIntoView({ block: "nearest" });
  }, [refusals]);
  const send = (): void => {
    if (saving) return;
    const at = wrongIn(form);
    if (at !== null) {
      changeOwn({ pressed: true, priced: priced || !["id", "needs-provider"].includes(at) });
      setRefusals(count => count + 1);
    } else if (!saveOwn(settings, listed)) {
      // Nothing is changed: a model that is only opened closes again, and one its harness lists needs a name to stand here.
      if (of !== null) leave();
      else field("name")?.focus();
    }
  };
  const back = useRef<HTMLElement | null>(null);
  useLayoutEffect(() => { back.current = box.current!.closest('[data-tb="settings.list"]'); }, []);
  const leave = (): void => {
    closeOwn();
    queueMicrotask(() => { if (document.activeElement === document.body) back.current?.querySelector<HTMLElement>(of === null ? '[data-tb="settings.add"]' : `[data-tb-entry="${CSS.escape(of)}"] > button`)?.focus(); });
  };
  const label = (which: string, words: StringId) => <label id={`${id}${which}`} htmlFor={`${id}${which}i`}>{t(words)}</label>;
  const Caret = priced ? CaretDownIcon : CaretRightIcon;
  const harnesses = choices.flatMap(({ harness }): readonly { readonly value: string; readonly words: string }[] => (harness === "native"
    ? Object.keys(PROVIDER_NAMES).map(each => ({ value: `native:${each}`, words: ofWords({ runtime: "native", provider: each }) })) : [{ value: harness, words: harnessWords(harness) }]));
  return (
    <form ref={box} className={styles.form} data-tb="settings.form" aria-labelledby={labelledBy} aria-label={labelledBy === undefined ? t("models.own.add") : undefined} onSubmit={event => { event.preventDefault(); send(); }} onKeyDown={event => {
      if (event.key !== "Escape" || event.nativeEvent.isComposing) return;
      event.preventDefault();
      event.stopPropagation();
      if (!event.repeat) leave();
    }}>
      <div className={styles.lines}>
        {of === null && (
          <div>
            {label("of", "start.harness")}
            <Pick id={`${id}of`} hook="models.ownOf" label={t("start.harness")} value={provider ? `native:${provider}` : runtime} options={harnesses} off={saving} onPick={next => {
              const [harness, its = null] = next.split(":") as [ComposerRuntime, string?];
              changeOwn({ runtime: harness, provider: its, thinking: "", speed: "" });
            }} />
          </div>
        )}
        <div>
          {label("id", "models.own.id")}
          <Suggested id={`${id}idi`} hook="settings.field" data={{ "data-tb-field": "id" }} value={form.id} options={known} name={t("models.own.id")} describedBy={`${id}ids`} invalid={idWrong !== null} readOnly={saving} onChange={next => changeOwn({ id: next })} />
          <div id={`${id}ids`} role="status">
            {idWrong !== null ? <p className={styles.wrong} data-tb="settings.fieldError" data-tb-field="id">{t(idWrong)}</p> : says && <p data-tb="models.idSays" data-tb-why={says[0]}>{t(says[1], { harness: named })}</p>}
          </div>
        </div>
        <div>
          {label("name", "settings.field.name")}
          <input id={`${id}namei`} type="text" autoComplete="off" spellCheck={false} maxLength={120} data-tb="settings.field" data-tb-field="name" value={name} readOnly={saving} onChange={event => changeOwn({ name: event.currentTarget.value })} />
        </div>
        {runtime === "codex" && (
          <>
            <div>
              {label("thinking", "composer.thinking")}
              <Pick id={`${id}thinking`} hook="models.ownThinking" label={t("composer.thinking")} value={thinking} off={saving} onPick={next => changeOwn({ thinking: next })}
                options={[{ value: "", words: t("composer.option.default") }, ...[...levels, ...(thinking && !levels.includes(thinking) ? [thinking] : [])].map(level => ({ value: level, words: levelWords(level) }))]} />
            </div>
            <div>
              {label("speed", "composer.speed")}
              <Pick id={`${id}speed`} hook="models.ownSpeed" label={t("composer.speed")} value={speed} off={saving} onPick={next => changeOwn({ speed: next })}
                options={[{ value: "", words: t("composer.option.default") }, { value: CODEX_STANDARD_SERVICE_TIER, words: t("composer.speed.standard") },
                  ...(tiers.length > 0 ? tiers.map(tier => ({ value: tier.id, words: tier.label })) : [{ value: "fast", words: t("composer.speed.fast") }]),
                  ...(speed && speed !== CODEX_STANDARD_SERVICE_TIER && !tiers.some(tier => tier.id === speed) && !(tiers.length === 0 && speed === "fast") ? [{ value: speed, words: speedWords(speed) }] : [])]} />
            </div>
          </>
        )}
      </div>
      <button type="button" className={styles.fold} data-tb="models.ownPrice" aria-expanded={priced} onClick={pressOnce(() => changeOwn({ priced: !priced }))}><Caret aria-hidden="true" focusable="false" />{t("models.own.price")}</button>
      {priced && <PriceFields id={id} fields={price} readOnly={saving} onType={next => changeOwn({ price: next })} />}
      {priced && wrong === "price" && <p className={styles.wrong} role="status" data-tb="settings.fieldError" data-tb-field="price">{t("models.price.empty")}</p>}
      {failure && <SaveFailed failure={failure} onRetry={() => settingsValues.retry(save)} />}
      <div className={styles.buttons}>
        <button type="submit" className={styles.save} data-tb="settings.formSave" aria-disabled={saving || undefined} onClick={pressOnce(() => {})}>{t(slow ? "action.save.doing" : "action.save")}</button>
        <button type="button" className={body.back} data-tb="settings.formCancel" onClick={pressOnce(leave)}>{t("action.cancel")}</button>
        {of !== null && <button type="button" className={`${body.back} ${styles.last}`} data-tb="settings.remove" aria-disabled={saving || undefined} onClick={pressOnce(() => {
          const entry = entryOf(settings, of);
          if (saving || entry === null) return;
          leave();
          removeOwn(entry);
        })}>{t("action.remove")}</button>}
      </div>
    </form>
  );
}

function Entry({ entry, form, stop }: { readonly entry: OwnModel; readonly form: OwnForm | null; readonly stop: boolean }) {
  const id = useId(), key = ownKey(entry), save = ownSave(key), name = nameGiven(entry), price = priceIn(entry), opened = form !== null;
  const failure = useStore(settingsValues.store, state => state.failed[save] ?? null);
  const marked = useContext(MarkedContext) === save;
  useEffect(() => settingsValues.show(save), [save]);
  const takes = entry.runtime === "codex" ? [entry.effort && levelWords(entry.effort), entry.serviceTier && speedWords(entry.serviceTier)].filter(Boolean) as string[] : [];
  return (
    <li className={styles.price} data-tb="settings.entry" data-tb-entry={key} data-tb-setting={save} data-tb-state={entry.added === false ? "named" : "added"} data-tb-marked={marked || undefined}>
      <button type="button" className={`${styles.priced} ${styles.whole}`} tabIndex={stop ? 0 : -1} aria-expanded={opened} onClick={pressOnce(() => { if (opened) closeOwn(); else openOwn(entry); })}>
        <span id={`${id}n`} className={styles.name}><span data-tb-data="">{name ?? entry.id}</span>{name !== null && <small data-tb-data="">{entry.id}</small>}</span>
        <span>{ofWords(entry)}</span>
        <span>{takes.map(words => <span key={words}>{words}</span>)}{price && <span>{shortWords(price)}</span>}</span>
      </button>
      {failure && !opened && <SaveFailed failure={failure} onRetry={() => settingsValues.retry(save)} />}
      {opened && <Form form={form} labelledBy={`${id}n`} />}
    </li>
  );
}

export function OwnModels({ labelledBy }: OwnControl) {
  const settings = useSettings(shown => shown), read = useStore(settingsValues.store, state => state.shown !== null);
  const form = useStore(ownForm, state => state.form);
  const entries = useMemo(() => ownModels(settings), [settings]);
  const add = useRef<HTMLButtonElement>(null);
  const { stop, list } = useEntryKeys(entries.map(ownKey), add);
  return (
    <div className={styles.prices} data-tb="settings.list" data-tb-setting="models.own">
      {read && entries.length === 0 && <p className={body.quiet} data-tb="settings.empty">{t("models.own.none")}</p>}
      {entries.length > 0 && <ul {...list} className={body.plain} aria-labelledby={labelledBy}>{entries.map(entry => <Entry key={ownKey(entry)} entry={entry} form={form?.of === ownKey(entry) ? form : null} stop={stop === ownKey(entry)} />)}</ul>}
      {form !== null && form.of === null && <Form form={form} />}
      <button ref={add} type="button" className={styles.save} data-tb="settings.add" hidden={form !== null && form.of === null} onClick={pressOnce(() => openOwn(null, { runtime: "native", provider: pickedProvider(settings) }))}>{t("models.own.add")}</button>
    </div>
  );
}
