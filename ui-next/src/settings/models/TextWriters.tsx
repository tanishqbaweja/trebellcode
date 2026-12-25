import { useCallback, useEffect, useId, useState } from "react";
import { CaretDownIcon } from "@phosphor-icons/react/dist/csr/CaretDown";
import { useStore } from "zustand";
import { readProviderModels, useListOf, useOtherLists } from "../../app/provider-models";
import { Picker } from "../../composer/Picker";
import { ModelPicker } from "../../composer/Pickers";
import { durationText, underSecond } from "../../format/durations";
import { providerWords } from "../../format/names";
import { pressOnce } from "../../press/press-once";
import { readKeys, setup } from "../../socket/bootstrap";
import { t } from "../../strings/strings";
import { Choice } from "../controls";
import { openProvider } from "../open";
import type { PickControl } from "../parts";
import { placeKey } from "../places";
import { useSlow } from "../read";
import { useScope, useShown } from "../scope";
import type { Option, SettingValue } from "../table";
import { halfFilled } from "../window";
import { shortWords } from "./price-list";
import { askProgram, kindOfWriter, programs, tryWriter, typedWriters, typeWriter, writerOf, type TextWriter, type Tried, type TypedWriter, type WriterCode, type WriterKind } from "./text-writer";
import body from "../SettingsBody.module.css";
import styles from "./Models.module.css";

// Who writes commit messages and pull request texts (PROVIDER-TEXTS-01): the harness in use, a model of a provider's, or one that a program on this
// computer runs. The person's changes go to whom they pick and to nobody else, so what is only half filled in counts for nothing.

const NO_ROWS = [] as const;
const EXAMPLE = "http://127.0.0.1:11434/v1";
const VALUES: readonly Option[] = [
  { value: "harness", name: "models.texts.harness", about: "models.texts.harness.about" }, { value: "provider", name: "models.texts.provider" }, { value: "program", name: "models.texts.program", about: "models.texts.program.about" },
];
const usePlace = (): string => { const { place } = useScope(); return place === null ? "" : placeKey(place); };
const useTyped = (): TypedWriter | undefined => { const place = usePlace(); return useStore(typedWriters, state => state[place]); };

export function TextsPick({ value, onChange, ...shared }: PickControl) {
  const place = usePlace(), typed = useTyped(), saved = writerOf(value);
  const pick = (next: string): void => {
    typeWriter(place, undefined);
    if (next === "harness") onChange(null);
    // Another writer counts once its model is picked. Until then the one before goes on.
    else if (kindOfWriter(saved) !== next) typeWriter(place, { kind: next as TypedWriter["kind"], address: "", model: null });
  };
  return <Choice {...shared} control={{ kind: "choice", options: VALUES }} value={typed?.kind ?? kindOfWriter(saved)} name={t("models.texts")} onChange={pick} />;
}

/** Why a writer cannot write, in the words of its code and its own. */
function Why({ code, reason, model, provider }: { readonly code: WriterCode | null; readonly reason: string | null; readonly model: string; readonly provider: string | null }) {
  const words = code === "no-key" && provider !== null ? t("models.noKey", { provider: providerWords(provider) }) : code === "no-model" ? t("models.texts.noModel", { model }) : code === "no-models" ? t("models.texts.noModels")
    : code === "empty" ? t("models.texts.empty") : code === "not-here" ? t("models.texts.notHere", { address: EXAMPLE }) : code === "refused" ? t("models.texts.refused") : t("models.texts.silent");
  return <>{words}{reason !== null && <> <span data-tb-data="">{reason}</span></>}</>;
}

/** Has a writer write a few words, and says how that went. writer: null while there is none to try. */
function Test({ writer }: { readonly writer: TextWriter }) {
  const [tried, setTried] = useState<Tried | null>(null);
  const key = JSON.stringify(writer), slow = useSlow(tried?.state === "testing");
  // What was said of another one is not about this one.
  useEffect(() => setTried(null), [key]);
  const press = (): void => {
    if (writer === null || tried?.state === "testing") return;
    setTried({ state: "testing" });
    void tryWriter(writer).then(setTried);
  };
  const provider = writer !== null && "provider" in writer ? writer.provider : null;
  return (
    <div className={styles.tried}>
      <button type="button" className={body.link} data-tb="models.textsTest" data-tb-state={tried?.state ?? "idle"} data-tb-code={tried?.state === "failed" ? (tried.code ?? "") : undefined} aria-disabled={writer === null || tried?.state === "testing" || undefined} onClick={pressOnce(press)}>{t(slow ? "action.test.doing" : "action.test")}</button>
      <span role="status" data-tb="models.textsTried">
        {tried?.state === "answered" && (underSecond(tried.ms) ? t("models.texts.answeredUnderSecond") : t("models.texts.answered", { duration: durationText(tried.ms) }))}
        {tried?.state === "failed" && writer !== null && <Why code={tried.code} reason={tried.reason} model={writer.model} provider={provider} />}
      </span>
    </div>
  );
}

function OfProvider({ saved, onSave }: { readonly saved: { readonly provider: string; readonly model: string } | null; readonly onSave: (writer: NonNullable<TextWriter>) => void }) {
  const picked = useStore(setup, state => state.provider), rows = useStore(setup, state => state.providers) ?? NO_ROWS, inUse = saved?.provider ?? picked;
  const { models } = useListOf(inUse ?? ""), others = useOtherLists(rows, inUse);
  const [open, setOpen] = useState(false), id = useId();
  const label = saved === null ? null : (models.models.find(({ id }) => id === saved.model)?.label ?? saved.model);
  const look = useCallback(() => {
    void readKeys();
    if (inUse !== null) void readProviderModels(inUse);
  }, [inUse]);
  const keyless = saved !== null && rows.find(({ id }) => id === saved.provider)?.hasKey === false;
  return (
    <>
      <div className={styles.picks}>
        <span id={`${id}m`} className={styles.named}>{t("models.model")}</span>
        <ModelPicker models={models} others={others} choice={{ id: saved?.model ?? null, label, source: "picked" }} harness={t("models.model")} asking={false} open={open} onOpen={setOpen} onLook={look} onRead={id => void readProviderModels(id)}
          setting={{ hook: "models.textsModel", data: { "data-tb-provider": saved?.provider ?? "" }, look: body.picker, labelledBy: `${id}m ${id}v`, words: <span id={`${id}v`}>{label === null ? t("composer.model.choose") : <span data-tb-data="">{label}</span>}</span>,
            note: (model, { prices }) => (prices?.[model] ? shortWords(prices[model]) : null) }}
          onPick={(model, of) => {
            const provider = of ?? inUse;
            if (provider !== null) onSave({ provider, model });
            return false;
          }} />
        {saved !== null && <Test writer={saved} />}
      </div>
      {keyless ? <p className={styles.unusable} role="status" data-tb="models.unusable" data-tb-why="no-key">{t("models.noKey", { provider: providerWords(saved.provider) })} <button type="button" className={body.link} onClick={pressOnce(() => openProvider(saved.provider))}>{t("action.open")}</button></p>
        : saved !== null && <p className={body.quiet}>{t("models.texts.provider.about", { provider: providerWords(saved.provider) })}</p>}
    </>
  );
}

function OfProgram({ place, saved, typed, onSave }: { readonly place: string; readonly saved: { readonly address: string; readonly model: string } | null; readonly typed: TypedWriter | undefined; readonly onSave: (writer: NonNullable<TextWriter>) => void }) {
  const id = useId();
  const address = (typed?.address ?? saved?.address ?? "").trim(), model = typed === undefined ? (saved?.model ?? null) : typed.model;
  const program = useStore(programs, state => state[address]);
  const slow = useSlow(program?.state === "asking");
  const [open, setOpen] = useState(false);
  const type = (next: Partial<TypedWriter>): void => typeWriter(place, { kind: "program", address: typed?.address ?? saved?.address ?? "", model, ...next });
  const changed = typed !== undefined && (address !== (saved?.address ?? "") || model !== (saved?.model ?? null));
  useEffect(() => {
    if (!changed) return;
    halfFilled.set(`texts/${place}`, () => ({ setting: "models.shortTexts", focus: true, place: place === "" ? null : place }));
    return () => void halfFilled.delete(`texts/${place}`);
  }, [changed, place]);
  const whole = address !== "" && model !== null && program?.state !== "failed" && program?.state !== "none" ? { address, model } : null;
  const offered = program?.state === "listed" ? program.models : model === null ? [] : [model];
  return (
    <>
      <div className={styles.lines}>
        <div>
          <label htmlFor={`${id}a`}>{t("settings.field.address")}</label>
          <input id={`${id}a`} type="text" autoComplete="off" spellCheck={false} data-tb="models.textsAddress" placeholder={EXAMPLE} value={typed?.address ?? saved?.address ?? ""} aria-invalid={program?.state === "failed" || undefined} aria-describedby={`${id}s`}
            onChange={event => type({ address: event.currentTarget.value, model: null })} onBlur={() => { if (program?.state !== "listed") void askProgram(address); }}
            onKeyDown={event => {
              if (event.key !== "Enter" || event.nativeEvent.isComposing) return;
              event.preventDefault();
              void askProgram(address);
            }} />
          <div id={`${id}s`} role="status" data-tb="models.textsProgram" data-tb-state={program?.state ?? "idle"}>
            {program?.state === "asking" && slow && <p>{t("models.texts.asking")}</p>}
            {(program?.state === "failed" || program?.state === "none") && <p className={styles.wrong}><Why code={program.code} reason={program.reason} model="" provider={null} />{" "}{program.code !== "not-here" && <button type="button" className={body.link} data-tb="settings.retry" onClick={pressOnce(() => void askProgram(address))}>{t("action.retry")}</button>}</p>}
          </div>
        </div>
        <div>
          <span id={`${id}m`}>{t("models.model")}</span>
          <Picker hook="models.textsModel" data={{ "data-tb-provider": "", "data-tb-model": model ?? "", "data-tb-state": program?.state ?? "idle" }} look={body.picker} labelledBy={`${id}m ${id}v`} listName={t("models.model")} open={open}
            onOpen={next => { if (next && program === undefined) void askProgram(address); setOpen(next); }} off={offered.length === 0 ? "" : null}
            options={offered.map(each => ({ value: each, checked: each === model, hook: "settings.option", data: { "data-tb-value": each }, children: <span data-tb-data="">{each}</span> }))} onPick={next => { type({ model: next }); return false; }}>
            <span id={`${id}v`}>{model === null ? t("composer.model.choose") : <span data-tb-data="">{model}</span>}</span>
            <CaretDownIcon aria-hidden="true" focusable="false" />
          </Picker>
        </div>
      </div>
      <div className={styles.buttons}>
        {typed !== undefined && <button type="button" className={styles.save} data-tb="settings.formSave" aria-disabled={whole === null || !changed || undefined} onClick={pressOnce(() => { if (whole !== null && changed) onSave(whole); })}>{t("action.save")}</button>}
        <Test writer={whole} />
      </div>
      <p className={body.quiet}>{t("models.texts.program.about")}</p>
    </>
  );
}

export function TextsBelow() {
  const { values } = useScope(), shown = useShown(), place = usePlace(), typed = useTyped();
  if (shown === null) return null;
  const saved = writerOf(shown["shortTexts"]), kind: WriterKind = typed?.kind ?? kindOfWriter(saved);
  const save = (writer: NonNullable<TextWriter>): void => {
    typeWriter(place, undefined);
    values.save("models.shortTexts", { shortTexts: writer as unknown as SettingValue }, "models.texts");
  };
  if (kind === "harness") return <p className={body.quiet}>{t("models.texts.harness.about")}</p>;
  if (kind === "provider") return <OfProvider saved={saved !== null && "provider" in saved ? saved : null} onSave={save} />;
  return <OfProgram place={place} saved={saved !== null && "address" in saved ? saved : null} typed={typed} onSave={save} />;
}
