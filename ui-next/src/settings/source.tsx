import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { useStore } from "zustand";
import { pressOnce } from "../press/press-once";
import { Question } from "../shell/Question";
import { t } from "../strings/strings";
import { focusControl } from "./focus";
import { showSection } from "./open";
import { hasOwn, placeKey, places, type PlaceValues } from "./places";
import { useOwn, useScope } from "./scope";
import { sameValue } from "./same-value";
import { isChanged, nameOf, rowName, type Setting, type ValueSetting } from "./table";
import { valueWords } from "./value-words";
import { settingsValues, type Settings } from "./values";
import styles from "./SettingsBody.module.css";

// Where the value of a setting a project can have for itself comes from, and the places that have their own (SETTINGS-SOURCE-01).

const NONE: Settings = {};

export function Source({ setting, keys }: { readonly setting: Setting; readonly keys: readonly string[] }) {
  const { place } = useScope();
  const own = useOwn(place && placeKey(place));
  const system = useStore(places.store, state => (place?.on ? state.own[placeKey({ kind: "system", id: place.on })] : undefined));
  const known = useStore(places.store, state => state.state === "ready");
  const general = useStore(settingsValues.store, state => state.shown);
  useEffect(() => { void places.read(); }, []);
  if (general === null || (place !== null && !known)) return null;
  const from = place === null ? undefined : hasOwn(own, keys) ? place.name : hasOwn(system?.own, keys) ? system?.place.name : undefined;
  if (from !== undefined) return <p data-tb="settings.source" data-tb-source="place">{t("settings.from.place", { place: from })}</p>;
  const changed = isChanged(setting, general);
  return <p data-tb="settings.source" data-tb-source={changed ? "computer" : "trebell"}>{t(changed ? "settings.from.computer" : "settings.from.trebell")}</p>;
}

/** The places that have their own value of a setting, under its row in its own section. */
export function Differ({ setting, keys }: { readonly setting: ValueSetting; readonly keys: readonly string[] }) {
  const { place } = useScope();
  const own = useStore(places.store, state => state.own);
  const general = useStore(settingsValues.store, state => state.shown) ?? NONE;
  const [open, setOpen] = useState(false);
  const [asking, setAsking] = useState(false);
  const list = useId();
  const root = useRef<HTMLDivElement>(null);
  // Of a value that several settings share, a place differs in the settings it has otherwise.
  const differs = (each: PlaceValues): boolean => hasOwn(each.own, keys) && (!setting.follow || !sameValue(setting.read({ ...general, ...each.own }), setting.read(general)));
  const differ = place === null ? Object.values(own).filter(differs) : [];
  // A place that follows again leaves the list with its button. The keyboard goes to the line that opens the list, or to the setting's control
  // as the last one goes.
  const pressedIn = useRef<Element | null>(null);
  useLayoutEffect(() => {
    const row = pressedIn.current;
    pressedIn.current = null;
    if (!row?.isConnected || document.activeElement !== document.body) return;
    if (root.current) root.current.querySelector("button")?.focus({ preventScroll: true });
    else focusControl(row);
  }, [differ.length]);
  if (differ.length === 0) return null;
  const follow = ({ place: each, own: its }: PlaceValues): void => {
    pressedIn.current = root.current?.closest("[data-tb-setting]") ?? null;
    places.valuesOf(each).save(rowName(setting), setting.follow?.(its, general) ?? Object.fromEntries(keys.map(key => [key, undefined])), setting.name, setting.named);
  };
  const count = (kind: "project" | "system"): number => differ.filter(each => each.place.kind === kind).length;
  return (
    <div ref={root} className={styles.differ}>
      <button type="button" data-tb="settings.differ" data-tb-count={differ.length} aria-expanded={open} aria-controls={open ? list : undefined} onClick={pressOnce(() => setOpen(!open))}>
        {[count("project") > 0 && t("settings.from.differ", { count: count("project") }), count("system") > 0 && t("settings.from.differSystem", { count: count("system") })].filter(Boolean).map(line => <span key={String(line)}>{line}</span>)}
      </button>
      {open && (
        <ul id={list}>
          {differ.map(each => (
            <DifferItem key={placeKey(each.place)} setting={setting} {...each} onFollow={() => follow(each)} />
          ))}
          {differ.length > 1 && <li><button type="button" className={styles.back} data-tb="settings.useGeneralAll" onClick={pressOnce(() => setAsking(true))}>{t("settings.from.useGeneralAll")}</button></li>}
        </ul>
      )}
      {asking && (
        <Question hook="dialog.useGeneralAll" heading={t("settings.from.useGeneralAll.question", { setting: nameOf(setting) })} confirm={t("settings.from.useGeneralAll")} onCancel={() => setAsking(false)}
          onConfirm={() => {
            setAsking(false);
            for (const each of differ) follow(each);
          }}>
          <p>{t("settings.from.useGeneralAll.about", { count: differ.length })}</p>
        </Question>
      )}
    </div>
  );
}

function DifferItem({ setting, place, own, onFollow }: PlaceValues & { readonly setting: ValueSetting; readonly onFollow: () => void }) {
  const failure = useStore(places.valuesOf(place).store, state => state.failed[rowName(setting)] ?? null);
  const general = useStore(settingsValues.store, state => state.shown);
  const values = places.valuesOf(place);
  const row = rowName(setting);
  useEffect(() => values.show(row), [values, row]);
  const effective: Settings = { ...general, ...own };
  return (
    <li data-tb="settings.differItem" data-tb-project={place.kind === "project" ? place.id : undefined} data-tb-environment={place.kind === "system" ? place.id : undefined}>
      <button type="button" className={styles.link} onClick={pressOnce(() => showSection("projects", { setting: row, focus: true, place: placeKey(place) }))}>{place.name}</button>
      <span>{valueWords(setting, setting.read(effective), effective)}</span>
      <button type="button" className={styles.back} data-tb="settings.useGeneral" onClick={pressOnce(onFollow)}>{t("settings.from.useGeneral")}</button>
      {failure && <span className={styles.failure} role="alert">{t("settings.saveFailed")} <span data-tb-data="">{failure.reason}</span></span>}
    </li>
  );
}
