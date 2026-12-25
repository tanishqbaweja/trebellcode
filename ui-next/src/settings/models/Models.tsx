import { useContext, useEffect, useId, useLayoutEffect, useState, type ReactNode } from "react";
import { CaretDownIcon } from "@phosphor-icons/react/dist/csr/CaretDown";
import { CaretRightIcon } from "@phosphor-icons/react/dist/csr/CaretRight";
import { useStore } from "zustand";
import { useKnownProfiles } from "../../app/harness-choices";
import { useNativeModels } from "../../app/native-models";
import { readProviderModels, useListOf } from "../../app/provider-models";
import { pickProvider, providersRead, removeKey, saveKey, testKey, type ProviderRow } from "../../app/providers";
import { Picker, type PickerOption } from "../../composer/Picker";
import { providerWords } from "../../format/names";
import { pressOnce } from "../../press/press-once";
import { harnessWords } from "../../sidebar/rows";
import { setup } from "../../socket/bootstrap";
import { t } from "../../strings/strings";
import { Key, type HeldKey } from "../key/Key";
import { MarkedContext, markOf } from "../marked";
import { halfFilled, settingsWindow, type Way } from "../window";
import type { OwnControl, Parts, PickControl } from "../parts";
import { ReadState } from "../read";
import { useReads } from "../reads";
import { savers, settingsValues } from "../values";
import { CountAs } from "./CountAs";
import { ModelsLine, openLists } from "./List";
import { OwnModels } from "./Own";
import { Prices } from "./Prices";
import { START_PARTS } from "./Start";
import { TextsBelow, TextsPick } from "./TextWriters";
import { refreshPrices } from "./price-list";
import { pickedProvider } from "./table";
import body from "../SettingsBody.module.css";
import styles from "./Models.module.css";

// Trebell Native's provider, the key of each provider and the models it opens (PROVIDER-CHOOSE-01, PROVIDER-KEY-01, PROVIDER-MODELS-01). Prices is a file of its own.

// A pick is made by the providers' own route, whose answer brings the key's state and the models along.
savers["modelProvider"] = value => pickProvider(String(value));

/** The provider picked as the row shows it, a pick on its way included; the app's own until the settings are read. */
function useShownProvider(): string | null {
  const shown = useStore(settingsValues.store, state => (state.shown === null ? null : pickedProvider(state.shown)));
  const provider = useStore(setup, state => state.provider);
  return shown ?? provider;
}
const useRows = (): readonly ProviderRow[] | null => useStore(setup, state => state.providers);

type KeyState = "saved" | "variable" | "refused" | "none";
const keyState = ({ hasKey, keySource, test }: ProviderRow): KeyState => (!hasKey ? "none" : test?.ok === false ? "refused" : keySource === "environment" ? "variable" : "saved");
function keyWords(row: ProviderRow): string {
  switch (keyState(row)) {
    case "saved": return t("settings.key.saved");
    case "variable": return t("settings.key.variable", { name: row.keyVariable ?? "" });
    case "refused": return t("harnesses.state.keyRefused");
    case "none": return t("settings.key.none");
  }
}

function ProviderPick({ value, off, labelledBy, describedBy, onChange }: PickControl) {
  const rows = useRows();
  const [open, setOpen] = useState(false);
  const option = (row: ProviderRow): PickerOption => ({
    value: row.id, checked: row.id === value, hook: "settings.option", data: { "data-tb-value": row.id, "data-tb-key": keyState(row) },
    children: <><span data-tb-data="">{row.name}</span><small className={body.means}>{keyWords(row)}</small></>,
  });
  const all = rows ?? [];
  return (
    <Picker hook="settings.control" look={body.picker} labelledBy={`${labelledBy} ${labelledBy}v`} describedBy={describedBy} listName={t("models.provider")} open={open} onOpen={setOpen} off={off || rows === null ? "" : null}
      options={all.filter(row => row.official).map(option)}
      after={[{ name: t("models.provider.others"), heading: <>{t("models.provider.others")}<small className={body.means}>{t("models.provider.others.about")}</small></>, options: all.filter(row => !row.official).map(option) }]}
      onPick={next => { onChange(next); return false; }}>
      <span id={`${labelledBy}v`} data-tb-data="">{rows?.find(row => row.id === value)?.name ?? providerWords(String(value))}</span>
      <CaretDownIcon aria-hidden="true" focusable="false" />
    </Picker>
  );
}

const heldOf = (row: ProviderRow, unreadable: string | null): HeldKey => ({
  from: !row.hasKey ? null : row.keySource === "environment" ? "variable" : "here",
  variable: row.keyVariable,
  refused: row.hasKey ? (row.test?.ok === false ? (row.test.reason ?? "") : null) : row.keyCheck?.code === "key-refused" ? (row.keyCheck.reason ?? "") : null,
  untestable: row.fixedModels && row.test?.ok === null && (row.test.status === 404 || row.test.status === 405),
  unreadable,
});
/** The way to a provider's key: the section's own row for the one that is picked, else its row among the others. */
const wayTo = (provider: string) => (): Way => ({ setting: "models.key", focus: true, provider: provider === pickedProvider(settingsValues.store.getState().shown ?? {}) ? null : provider });

/** The harness profiles on a key, by their names: one of several of a harness with its own. */
function useProfileNames(profiles: readonly string[]): string {
  const known = useKnownProfiles(profiles.length > 0);
  return profiles.map(id => {
    const profile = known.find(each => each.id === id);
    if (!profile) return id;
    const harness = harnessWords(profile.harness);
    return known.some(each => each !== profile && each.harness === profile.harness) ? t("start.harness.named", { harness, profile: profile.name }) : harness;
  }).join("; ");
}

/** Who stands on a key beside Trebell Native. */
function UsedBy({ row }: { readonly row: ProviderRow }) {
  const names = useProfileNames(row.usedBy.profiles);
  return row.usedBy.profiles.length === 0 && !row.usedBy.shortTexts ? null : (
    <p className={body.quiet} data-tb="models.keyUsedBy">
      {row.usedBy.profiles.length > 0 && t("models.key.usedBy", { names })} {row.usedBy.shortTexts && t("models.key.usedForTexts")}
    </p>
  );
}

/** What stops with a key, or the variable whose key counts then. */
function Stops({ row }: { readonly row: ProviderRow }) {
  const { profiles, shortTexts, threads } = row.usedBy;
  const names = useProfileNames(profiles);
  if (row.variableBehind !== null) return <p>{t("models.key.remove.variable", { name: row.variableBehind })}</p>;
  return (
    <>
      <p>{t("models.key.remove.native", { provider: providerWords(row.id) })}</p>
      {profiles.length > 0 && <p>{t("models.key.remove.harnesses", { names })}</p>}
      {shortTexts && <p>{t("models.key.remove.texts")}</p>}
      {threads > 0 && <p>{t("harnesses.key.stops", { count: threads })}</p>}
    </>
  );
}

function ProviderKey({ row, labelledBy, describedBy, off }: OwnControl & { readonly row: ProviderRow }) {
  const unreadable = useStore(providersRead.store, state => state.answer?.unreadable ?? null);
  const provider = providerWords(row.id);
  return (
    <Key id={row.id} service={provider} held={heldOf(row, unreadable)} way={wayTo(row.id)} name={() => ({ id: "harnesses.key", values: { provider } })} data={{ "data-tb-provider": row.id }}
      labelledBy={labelledBy} describedBy={describedBy} off={off} onSave={key => saveKey(row.id, key)} onTest={() => testKey(row.id)} onAsk={() => void providersRead.read()} onRemove={() => removeKey(row.id)}
      question={{ heading: t("models.key.remove", { provider }), children: <Stops row={row} /> }} />
  );
}

/** The key of the provider that is picked, and the models it opens. */
function PickedKey(control: OwnControl) {
  const provider = useShownProvider();
  const row = useRows()?.find(each => each.id === provider);
  return row ? <ProviderKey key={row.id} row={row} {...control} /> : null;
}
function PickedUsedBy(): ReactNode {
  const provider = useShownProvider();
  const row = useRows()?.find(each => each.id === provider);
  return row ? <UsedBy row={row} /> : null;
}
function UnderKey() {
  const provider = useShownProvider();
  const rows = useRows();
  // The app has its list already, unless no composer has needed one yet.
  useNativeModels("settings");
  const row = rows?.find(each => each.id === provider);
  if (!row) return null;
  return (
    <>
      <ModelsLine key={row.id} row={row} />
      <OtherKeys rows={rows!.filter(each => each !== row)} />
    </>
  );
}

function OtherKeys({ rows }: { readonly rows: readonly ProviderRow[] }) {
  const go = useStore(settingsWindow, state => state.open?.go ?? null);
  const wanted = go?.setting === "models.key" && rows.some(row => row.id === go.provider);
  // It opens by itself for a key that was typed and not sent, and for a way to one of them, and the person can close it again.
  const [open, setOpened] = useState(() => rows.some(({ id }) => halfFilled.has(id)));
  useLayoutEffect(() => { if (wanted) setOpened(true); }, [go, wanted]);
  const list = useId();
  const saved = rows.filter(row => row.keySource === "settings").length;
  const Caret = open ? CaretDownIcon : CaretRightIcon;
  return (
    <>
      <button type="button" className={styles.fold} data-tb="models.otherKeys" data-tb-count={saved} aria-expanded={open} aria-controls={open ? list : undefined} onClick={pressOnce(() => setOpened(!open))}>
        <Caret aria-hidden="true" focusable="false" />
        <span>{t("models.otherKeys")}</span>{saved > 0 && <span className={styles.count}>{t("models.otherKeys.count", { count: saved })}</span>}
      </button>
      {open && (
        <div id={list} className={styles.others}>
          <p className={body.quiet}>{t("models.otherKeys.about")}</p>
          <ul className={body.plain}>{rows.map(row => <OtherKey key={row.id} row={row} />)}</ul>
        </div>
      )}
    </>
  );
}
function OtherKey({ row }: { readonly row: ProviderRow }) {
  const words = useId();
  const marked = useContext(MarkedContext) === markOf("models.key", row.id);
  const listed = useListOf(row.id).models.state.state !== "loading";
  return (
    <li className={styles.other} data-tb-setting="models.key" data-tb-provider={row.id} data-tb-marked={marked || undefined}>
      <p id={words}>{t("harnesses.key", { provider: providerWords(row.id) })}</p>
      <UsedBy row={row} />
      <ProviderKey row={row} labelledBy={words} off={false} />
      {listed && <ModelsLine row={row} />}
    </li>
  );
}

/** The section's own read: the providers with the state of their keys, and with Refresh the lists that show and the prices. */
export function ModelsHead() {
  const read = useReads(providersRead);
  const provider = useStore(setup, state => state.provider);
  // One that was picked in another window shows here too.
  useEffect(() => {
    const { shown, saving } = settingsValues.store.getState();
    if (provider !== null && shown !== null && saving["models.provider"] === undefined && pickedProvider(shown) !== provider) settingsValues.reading()({ ...shown, modelProvider: provider });
  }, [provider]);
  const refresh = (): void => {
    void providersRead.read();
    void refreshPrices();
    // What shows is read again: how many models the picked one's key opens, and the lists that are open.
    if (read.failed === null) for (const each of new Set([...(provider === null ? [] : [provider]), ...openLists])) void readProviderModels(each, true);
  };
  return <ReadState read={read} words={{ reading: t("models.reading"), failed: t("models.readFailed") }} onRead={refresh} />;
}

export const MODELS_PARTS: Readonly<Record<string, Parts>> = {
  "models.provider": { Pick: ProviderPick },
  "models.key": { Line: PickedUsedBy, Own: PickedKey, Below: UnderKey },
  "models.start": START_PARTS,
  "models.shortTexts": { Pick: TextsPick, Below: TextsBelow },
  "models.own": { Own: OwnModels },
  "models.prices": { Own: Prices },
  "models.countAs": { Own: CountAs },
};
