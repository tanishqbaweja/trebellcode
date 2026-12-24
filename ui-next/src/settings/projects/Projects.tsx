import { useLayoutEffect, useRef, useState } from "react";
import { CaretDownIcon } from "@phosphor-icons/react/dist/csr/CaretDown";
import { useStore } from "zustand";
import { readProjects, useProjects } from "../../app/projects";
import { Picker } from "../../composer/Picker";
import { pressOnce } from "../../press/press-once";
import { appSidebarSource } from "../../sidebar/app-source";
import { t } from "../../strings/strings";
import { focusControl } from "../focus";
import { closeSettings } from "../open";
import type { OwnControl, Parts } from "../parts";
import { hasOwn, placeKey, places, type Place, type PlaceKey } from "../places";
import { ScopeContext, useOwn, useScopeOf } from "../scope";
import { SettingRow } from "../SettingRow";
import type { ListProps } from "../SettingsBody";
import { present, PROJECT_SETTINGS } from "../table";
import { useSettings } from "../values";
import { placeOf, useOwnPick, usePicked, usePlaces } from "./place";
import styles from "../SettingsBody.module.css";

// What one project does its own way (SETTINGS-PROJECTS-01): the place the section is about, and under it every setting a project can have for
// itself, as the row it has in its own section. The place's own stand first.

function PlacePicker({ labelledBy }: OwnControl) {
  const { projects, systems, place } = usePlaces();
  const [open, setOpen] = useState(false);
  if (place === null) return null;
  const option = (each: Place, folder?: string) => ({
    value: placeKey(each), checked: placeKey(each) === placeKey(place), hook: "settings.option", data: { "data-tb-value": placeKey(each) },
    children: folder === undefined ? t("settings.projects.system", { system: each.name }) : <><span data-tb-data="">{each.name}</span><small className={styles.means} data-tb-data="">{folder}</small></>,
  });
  return (
    <Picker hook="projects.pick" data={{ [place.kind === "project" ? "data-tb-project" : "data-tb-environment"]: place.id }} look={styles.picker} labelledBy={`${labelledBy} ${labelledBy}v`} listName={t("settings.projects.pick")} open={open} onOpen={setOpen}
      options={[...projects.map(project => option(placeOf(project), project.path)), ...systems.map(system => option(system))]}
      onPick={key => { usePicked.setState({ key: key as PlaceKey }); return false; }}>
      <span id={`${labelledBy}v`} data-tb-data="">{place.kind === "project" ? place.name : t("settings.projects.system", { system: place.name })}</span>
      <CaretDownIcon aria-hidden="true" focusable="false" />
    </Picker>
  );
}

function PlaceSettings({ place, marked }: { readonly place: Place; readonly marked: string | null }) {
  const scope = useScopeOf(place);
  const own = useOwn(placeKey(place));
  const values = useSettings(shown => shown);
  const list = useRef<HTMLDivElement>(null);
  const all = present(PROJECT_SETTINGS, values);
  const theirs = all.filter(setting => hasOwn(own, setting.project!)), rest = all.filter(setting => !theirs.includes(setting));
  // A row that moves to the other group takes the keyboard along, also when the button that moved it is gone.
  const held = useRef<string | null>(null);
  const order = theirs.map(setting => setting.id).join(" ");
  useLayoutEffect(() => {
    if (held.current !== null && (document.activeElement === document.body || document.activeElement === null)) focusControl(list.current?.querySelector(`[data-tb-setting="${held.current}"]`));
  }, [order]);
  const rows = (some: typeof all) => some.map(setting => <SettingRow key={setting.id} setting={setting} marked={marked === setting.id} />);
  return (
    <ScopeContext.Provider value={scope}>
      <div ref={list} data-tb-place={placeKey(place)} onFocus={event => { held.current = event.target.closest("[data-tb-setting]")?.getAttribute("data-tb-setting") ?? null; }} onBlur={event => { if (event.relatedTarget) held.current = null; }}>
        {[
          ...(theirs.length > 0 ? [<h3 key="own" className={styles.group} data-tb="projects.group" data-tb-group="own">{t("settings.projects.own")}</h3>, ...rows(theirs)] : []),
          ...(rest.length > 0 ? [<h3 key="general" className={styles.group} data-tb="projects.group" data-tb-group="general">{t("settings.from.useGeneral")}</h3>, ...rows(rest)] : []),
        ]}
      </div>
    </ScopeContext.Provider>
  );
}

/** What stands under the picker: the place's settings, or why there are none. */
export function Projects({ marked }: Pick<ListProps, "marked">) {
  useOwnPick();
  const list = useProjects();
  const { place } = usePlaces();
  const known = useStore(places.store, state => state);
  if (list.state === "loading") return <p className={styles.quiet} role="status">{t("projects.loading")}</p>;
  if (list.state === "failed") return <Failed words={t("projects.failed")} reason={list.reason} onRetry={() => void readProjects()} />;
  if (place === null) {
    return (
      <p className={styles.quiet} data-tb="projects.none">
        {t("settings.projects.none")}{" "}
        <button type="button" className={styles.back} data-tb="start.openFolder" onClick={pressOnce(() => { closeSettings(); appSidebarSource().newThread("openFolder"); })}>{t("start.openFolder")}</button>
      </p>
    );
  }
  return (
    <>
      {known.state === "failed" && <Failed words={t("settings.projects.failed")} reason={known.reason} onRetry={() => void places.read()} />}
      <PlaceSettings key={placeKey(place)} place={place} marked={marked} />
    </>
  );
}

function Failed({ words, reason, onRetry }: { readonly words: string; readonly reason: string; readonly onRetry: () => void }) {
  return (
    <p className={styles.failure} role="alert" data-tb="settings.error">
      {words} <span data-tb-data="">{reason}</span>{" "}
      <button type="button" data-tb="settings.retry" onClick={pressOnce(onRetry)}>{t("action.retry")}</button>
    </p>
  );
}

export const PROJECTS_PARTS: Readonly<Record<string, Parts>> = { "projects.pick": { Own: PlacePicker } };
