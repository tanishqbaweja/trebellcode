import { useContext, useEffect, useId, useLayoutEffect, useRef, useState, type KeyboardEvent } from "react";
import { useStore } from "zustand";
import { readProviderModels, useOtherLists } from "../../app/provider-models";
import type { ProviderRow } from "../../app/providers";
import { offerUndo } from "../../app/undo";
import { formatPrice } from "../../format/money";
import { providerWords } from "../../format/names";
import { useTimes } from "../../format/times";
import { formatTokens } from "../../format/tokens";
import { pressOnce } from "../../press/press-once";
import type { ModelPrices } from "../../protocol/wire";
import { harnessWords } from "../../sidebar/rows";
import { setup } from "../../socket/bootstrap";
import { t, type StringId } from "../../strings/strings";
import { MarkedContext } from "../marked";
import type { OwnControl } from "../parts";
import { ReadFailed, useSlow } from "../read";
import { useReads } from "../reads";
import { SaveFailed } from "../SettingRow";
import { settled } from "../settled";
import { settingsValues } from "../values";
import { findPrices, keyOf, numberIn, openPrice, PRICE_FIELDS, priceForms, prices, saveOf, savePrice, typedOf, typePrice, type Price, type PriceField, type PricedModel, type TypedPrice } from "./price-list";
import body from "../SettingsBody.module.css";
import styles from "./Models.module.css";

// What a million tokens of a model cost, with the prices of the person's own over the makers' (PROVIDER-PRICE-01).

const FIELD: Readonly<Record<PriceField, readonly [name: StringId, about: StringId]>> = {
  newInput: ["models.price.newInput", "models.price.newInput.about"], storing: ["models.price.storing", "models.price.storing.about"],
  stored: ["models.price.stored", "models.price.stored.about"], output: ["models.price.output", "models.price.output.about"],
};
/** A price in short: new input and output, as far as it names them. */
function shortWords({ newInput, output }: Pick<Price, "newInput" | "output">): string {
  if (newInput === null) return t("models.price.shortOutput", { output: formatPrice(output ?? 0) });
  return output === null ? t("models.price.shortInput", { newInput: formatPrice(newInput) }) : t("models.price.short", { newInput: formatPrice(newInput), output: formatPrice(output) });
}

/** The four fields of a model's price, filled with what counts now. */
function PriceForm({ row, id, labelledBy, saving }: { readonly row: PricedModel; readonly id: string; readonly labelledBy: string; readonly saving: boolean }) {
  const typed = useStore(priceForms, state => state.typed[keyOf(row)] ?? null);
  const enter = useStore(priceForms, state => state.enter);
  const [pressed, setPressed] = useState(false);
  const slow = useSlow(saving);
  const form = useRef<HTMLFormElement>(null);
  const field = (name: PriceField): HTMLInputElement | null => form.current?.querySelector<HTMLInputElement>(`[data-tb-field="${name}"]`) ?? null;
  useLayoutEffect(() => {
    if (!enter) return;
    openPrice(keyOf(row));
    field("newInput")?.focus();
  }, [enter, row]);
  const counts = typedOf(row.price), fields = typed ?? counts, harness = harnessWords(row.harness);
  const values = { newInput: numberIn(fields.newInput), storing: numberIn(fields.storing), stored: numberIn(fields.stored), output: numberIn(fields.output) };
  const wrong = PRICE_FIELDS.find(name => values[name] === undefined), empty = values.newInput === null && values.output === null;
  const send = (): void => {
    if (saving) return;
    setPressed(true);
    if (wrong !== undefined || empty) field(wrong ?? "newInput")?.focus();
    // The person's own price as it is needs no saving. The maker's, unchanged, becomes theirs: one for every length and speed.
    else if (typed === null && row.own) openPrice(null);
    else savePrice(row, values as Price);
  };
  const leave = (): void => {
    typePrice(row, null);
    openPrice(null);
  };
  // What stands there as it counts now was not typed.
  const type = (next: TypedPrice): void => typePrice(row, PRICE_FIELDS.every(name => next[name] === counts[name]) ? null : next);
  const more = !row.own && row.public !== null ? row.public : null;
  const does: StringId = row.by === "harness" ? "models.price.harness.about" : row.oneNumber && row.by === null ? "models.price.oneNumber" : "models.price.yours.about";
  return (
    <form ref={form} id={id} className={styles.form} data-tb="settings.form" aria-labelledby={labelledBy} onSubmit={event => { event.preventDefault(); send(); }} onKeyDown={event => {
      if (event.key !== "Escape" || event.nativeEvent.isComposing) return;
      event.preventDefault();
      event.stopPropagation();
      if (!event.repeat) leave();
    }}>
      <p>{t(does, { harness })}</p>
      <fieldset className={styles.fields}>
        <legend>{t("models.price.unit")}</legend>
        {PRICE_FIELDS.map(name => {
          const [words, about] = FIELD[name], bad = values[name] === undefined;
          return (
            <div key={name}>
              <label htmlFor={`${id}${name}`}>{t(words)}</label>
              <input id={`${id}${name}`} type="text" inputMode="decimal" autoComplete="off" spellCheck={false} data-tb="models.priceField" data-tb-field={name} value={fields[name]} readOnly={saving}
                aria-invalid={bad || undefined} aria-describedby={`${id}${name}a${bad ? ` ${id}${name}w` : ""}`} onChange={event => type({ ...fields, [name]: event.currentTarget.value })} />
              <p id={`${id}${name}a`}>{t(about)}</p>
              {bad && <p id={`${id}${name}w`} className={styles.wrong} role="status" data-tb="settings.fieldError" data-tb-field={name}>{t("models.price.badNumber")}</p>}
            </div>
          );
        })}
      </fieldset>
      {empty && (typed !== null || pressed) && <p className={styles.wrong} role="status" data-tb="settings.fieldError" data-tb-field="price">{t("models.price.empty")}</p>}
      {more?.long && <p data-tb="models.priceMore" data-tb-for="long">{t("models.price.long", { tokens: formatTokens(more.long.over), newInput: formatPrice(more.long.newInput ?? 0), output: formatPrice(more.long.output ?? 0) })}</p>}
      {more?.fast && <p data-tb="models.priceMore" data-tb-for="fast">{t("models.price.fast", { newInput: formatPrice(more.fast.newInput ?? 0), output: formatPrice(more.fast.output ?? 0) })}</p>}
      <div className={styles.buttons}>
        <button type="submit" className={styles.save} data-tb="settings.formSave" aria-disabled={saving || wrong !== undefined || empty || undefined} onClick={pressOnce(() => {})}>{t(slow ? "action.save.doing" : "action.save")}</button>
        <button type="button" className={body.back} data-tb="settings.formCancel" onClick={pressOnce(leave)}>{t("action.cancel")}</button>
      </div>
    </form>
  );
}

/** A model with what it costs and who says so. alike: another one of the list has its name, so its ID stands with it. stop: Tab comes to it. */
function Entry({ row, asOf, alike, opened, stop }: { readonly row: PricedModel; readonly asOf: string; readonly alike: boolean; readonly opened: boolean; readonly stop: boolean }) {
  const id = useId(), save = saveOf(row), times = useTimes();
  const failure = useStore(settingsValues.store, state => state.failed[save] ?? null);
  const saving = useStore(settingsValues.store, state => state.saving[save] !== undefined);
  const marked = useContext(MarkedContext) === save;
  useEffect(() => settingsValues.show(save), [save]);
  const { harness, provider, by, price, own } = row, named = harnessWords(harness), tab = stop ? 0 : -1;
  const act = (hook: string, words: StringId, press: () => void) => <button type="button" className={`${body.back} ${styles.act}`} data-tb={hook} tabIndex={tab} aria-describedby={`${id}n`} onClick={pressOnce(press)}>{t(words)}</button>;
  const takeBack = (): void => {
    savePrice(row, null);
    void settled(settingsValues, save).then(gone => { if (gone) offerUndo(t("models.price.removed"), () => savePrice(row, price)); });
  };
  return (
    <li className={styles.price} data-tb="settings.entry" data-tb-entry={keyOf(row)} data-tb-setting={save} data-tb-state={by ?? "none"} data-tb-marked={marked || undefined}>
      <button type="button" className={styles.priced} tabIndex={tab} aria-expanded={opened} aria-controls={opened ? `${id}f` : undefined} onClick={pressOnce(() => openPrice(opened ? null : keyOf(row)))}>
        <span id={`${id}n`} className={styles.name}><span data-tb-data="">{row.name}</span>{alike && <small data-tb-data="">{row.id}</small>}</span>
        <span>{provider === null ? named : t("start.harness.named", { harness: named, profile: providerWords(provider) })}</span>
        <span>
          {price !== null && (own || by !== "harness") && <span>{shortWords(price)}</span>}
          {by === "public" && row.public && <small>{t("models.price.public", { provider: providerWords(row.public.maker), date: times.date(Date.parse(`${asOf}T00:00:00`), Date.now()) })}</small>}
          {(by === "yours" || own) && <small>{t("models.price.yours")}</small>}
          {by === "harness" && (own ? <small>{t("models.price.byHarness", { harness: named })}</small> : <span>{t("models.price.byHarness", { harness: named })}</span>)}
          {by === null && <span>{t("models.price.none")}</span>}
        </span>
      </button>
      {own ? act(row.public ? "settings.putBack" : "settings.remove", row.public ? "action.putBack" : "action.remove", takeBack) : by === null && act("models.setPrice", "models.price.set", () => openPrice(keyOf(row), true))}
      {failure && <SaveFailed failure={failure} onRetry={() => settingsValues.retry(save)} />}
      {opened && <PriceForm row={row} id={`${id}f`} labelledBy={`${id}n`} saving={saving} />}
    </li>
  );
}

const FIND_MS = 150;
const NO_ROWS: readonly ProviderRow[] = [];
interface Found {
  readonly letters: string;
  readonly answer: ModelPrices | null;
  readonly failed: string | null;
}
/** What the letters find. The lists of the providers with a key that the window has not read are asked for as the first ones are typed. after: something changed that an answer hangs on. */
function useFound(letters: string, after: unknown): Found | null {
  const [found, setFound] = useState<Found | null>(null);
  const rows = useStore(setup, state => state.providers) ?? NO_ROWS, picked = useStore(setup, state => state.provider), finds = letters !== "";
  const lists = useOtherLists(rows, null), read = lists.filter(({ models }) => models.state.state === "ready").length;
  // The one that is picked has its list read by its key's row.
  useEffect(() => { if (finds) for (const { id, models } of lists) if (id !== picked && models.state.state === "loading") void readProviderModels(id); }, [finds, lists, picked]);
  const last = useRef("");
  useEffect(() => {
    if (letters === "") {
      last.current = "";
      return setFound(null);
    }
    let gone = false;
    const look = (): void => {
      last.current = letters;
      findPrices(letters).then(answer => { if (!gone) setFound({ letters, answer, failed: null }); }, (error: unknown) => { if (!gone) setFound(before => ({ letters, answer: before?.answer ?? null, failed: error instanceof Error ? error.message : String(error) })); });
    };
    // Letters still being typed wait a moment. The same ones once more, as a price was saved or a list came, do not.
    const timer = setTimeout(look, last.current === letters ? 0 : FIND_MS);
    return () => {
      gone = true;
      clearTimeout(timer);
    };
  }, [letters, read, after]);
  return letters === "" ? null : found;
}

const entriesIn = (list: Element | null): readonly HTMLElement[] => [...(list?.querySelectorAll<HTMLElement>(":scope > li > button[aria-expanded]") ?? [])];

export function Prices({ labelledBy, describedBy }: OwnControl) {
  const { answer, reading, readAtMs, failed } = useReads(prices);
  const { letters: typed, open } = useStore(priceForms);
  const letters = typed.trim(), found = useFound(letters, readAtMs);
  const slow = useSlow(answer === null && failed === null);
  const shown = letters === "" ? answer : (found?.answer ?? null), rows = shown?.rows ?? [];
  const list = useRef<HTMLUListElement>(null), finder = useRef<HTMLInputElement>(null);
  // Which entry Tab comes to: the one the keyboard was on last.
  const [stop, setStop] = useState<string | null>(null);
  const stops = rows.some(row => keyOf(row) === stop) ? stop : rows[0] && keyOf(rows[0]);
  // Where the keyboard is in the list. What it was on can go with a price that is saved or taken back, and it goes on in its row then, else in the next one.
  const at = useRef<{ readonly key: string; readonly place: number } | null>(null);
  useLayoutEffect(() => {
    if (at.current === null || (document.activeElement !== null && document.activeElement !== document.body)) return;
    const { key, place } = at.current, entries = entriesIn(list.current);
    (entries.find(entry => entry.parentElement!.dataset["tbEntry"] === key) ?? entries[Math.min(place, entries.length - 1)] ?? finder.current)?.focus();
  });
  const keys = (event: KeyboardEvent<HTMLUListElement>): void => {
    const entries = entriesIn(list.current), on = entries.indexOf(document.activeElement as HTMLElement);
    const to = { ArrowDown: on + 1, ArrowUp: on - 1, Home: 0, End: entries.length - 1 }[event.key];
    if (to === undefined || on < 0) return;
    event.preventDefault();
    entries[Math.max(0, Math.min(entries.length - 1, to))]!.focus();
  };
  const alike = (row: PricedModel): boolean => rows.some(other => other !== row && other.name === row.name && other.harness === row.harness && other.provider === row.provider);
  const wrong = letters === "" ? failed : (found?.failed ?? null);
  return (
    <div className={styles.prices} data-tb="settings.list" data-tb-setting="models.prices">
      <input ref={finder} type="search" className={styles.find} data-tb="models.findPrice" value={typed} autoComplete="off" spellCheck={false} aria-label={t("models.prices.find")} placeholder={t("models.prices.find")} aria-describedby={describedBy}
        onChange={event => priceForms.setState({ letters: event.currentTarget.value })} onKeyDown={event => {
          if (event.key !== "Escape" || typed === "" || event.nativeEvent.isComposing) return;
          event.preventDefault();
          event.stopPropagation();
          priceForms.setState({ letters: "" });
        }} />
      {wrong !== null && <ReadFailed words={t("models.prices.failed")} reason={wrong} reading={reading} onRetry={() => void prices.read()} onward={finder} />}
      {letters === "" && answer === null && failed === null && slow && <p className={body.quiet} role="status">{t("models.prices.reading")}</p>}
      {rows.length > 0 && (
        <ul ref={list} className={body.plain} aria-labelledby={labelledBy} onKeyDown={keys} onFocus={event => {
          const entry = event.target.closest<HTMLElement>("li"), key = entry?.dataset["tbEntry"] ?? "";
          at.current = { key, place: entry ? [...entry.parentElement!.children].indexOf(entry) : 0 };
          setStop(key);
        }} onBlur={() => { at.current = null; }}>
          {rows.map(row => <Entry key={keyOf(row)} row={row} asOf={shown!.asOf} alike={alike(row)} opened={open === keyOf(row)} stop={stops === keyOf(row)} />)}
        </ul>
      )}
      {shown !== null && rows.length === 0 && <p className={body.quiet} role="status" data-tb="models.pricesNone">{letters === "" ? t("models.prices.none") : t("models.prices.noMatch", { words: found!.letters })}</p>}
      {shown !== null && shown.more > 0 && <p className={body.quiet}>{t("models.prices.more", { count: shown.more })}</p>}
    </div>
  );
}
