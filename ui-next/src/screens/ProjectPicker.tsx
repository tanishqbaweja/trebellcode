import { CaretDownIcon } from "@phosphor-icons/react/dist/csr/CaretDown";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { onFolderRequest } from "../app/new-draft";
import { openFolder, showOpenedFolder, type Project } from "../app/projects";
import { Picker, type PickerOption } from "../composer/Picker";
import { pressOnce } from "../press/press-once";
import { t } from "../strings/strings";
import styles from "./Start.module.css";

interface Props {
  readonly projects: readonly Project[];
  /** Undefined leaves every option unchecked until the person identifies a missing draft destination. */
  readonly selected: Project | null | undefined;
  readonly sending: boolean;
  readonly opening: boolean;
  readonly onOpening: (opening: boolean) => void;
  readonly onPick: (project: Project | null) => void;
}

const OPEN = "open";
const GENERAL = "general";
const valueOf = (project: Project): string => `project:${project.id}`;

/** The same menu as the composer uses, with its checked item, keyboard movement and focus return. A browser asks for a path in place. */
export function ProjectPicker({ projects, selected, sending, opening, onOpening, onPick }: Props) {
  const root = useRef<HTMLDivElement>(null);
  const [menu, setMenu] = useState(false);
  const [path, setPath] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const empty = !projects.length && !selected;
  const blocked = opening || sending;
  const focusButton = (): void => root.current?.querySelector<HTMLButtonElement>('button[data-tb="start.openFolder"], button[data-tb="start.projectPicker"]')?.focus();
  useLayoutEffect(() => {
    if (path !== null) root.current?.querySelector("input")?.focus();
  }, [path === null]);

  const accept = (project: Project | null): void => {
    setError(null);
    setPath(null);
    onPick(project);
  };
  const open = async (): Promise<void> => {
    if (blocked) return;
    const bridge = (globalThis as { readonly trebellDesktop?: { pickDirectory?: () => Promise<string | null> } }).trebellDesktop;
    setError(null);
    if (path === null && !bridge?.pickDirectory) {
      setPath("");
      return;
    }
    onOpening(true);
    try {
      const folder = path === null ? await bridge?.pickDirectory?.() : path.trim();
      if (!folder || !root.current) return;
      const added = await openFolder(folder);
      if (root.current) {
        showOpenedFolder(added);
        accept(added);
      }
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "");
    } finally {
      if (root.current) onOpening(false);
    }
  };
  // Register only while Home can honor the command. The palette follows the same availability as this picker.
  useEffect(() => {
    if (blocked) return;
    return onFolderRequest(() => {
      if (path !== null) root.current?.querySelector("input")?.focus();
      else void open();
    });
  });
  const cancel = (): void => {
    if (opening) return;
    setPath(null);
    setError(null);
    focusButton();
  };
  const pick = (value: string): boolean => {
    if (blocked) return false;
    if (value === OPEN) {
      void open();
      return false;
    }
    const project = value === GENERAL ? null : projects.find(item => valueOf(item) === value);
    if (project === undefined) return false;
    accept(project);
    return true;
  };
  const options: PickerOption[] = projects.map(project => ({
    value: valueOf(project), checked: selected?.id === project.id, hook: "start.project", data: { "data-tb-project": project.id },
    children: <span className={styles.option} data-tb-data="">{project.name}<span>{project.path}</span></span>,
  }));
  options.push({ value: OPEN, checked: false, hook: "start.openFolder", children: t("start.openFolder") }, { value: GENERAL, checked: selected === null, hook: "start.general", children: t("start.general") });
  return (
    <div ref={root} className={styles.picker} aria-busy={opening}>
      {empty ? (
        <div className={styles.actions} data-tb="start.projectPicker" role="group" aria-label={t("start.picker")}>
          <button type="button" disabled={blocked} data-tb="start.openFolder" onClick={pressOnce(() => void open())}>{t("start.openFolder")}</button>
          <button type="button" disabled={blocked} data-tb="start.general" onClick={pressOnce(() => accept(null))}>{t("start.general")}</button>
        </div>
      ) : (
        <Picker hook="start.projectPicker" listName={t("start.picker")} options={options} open={menu} onOpen={setMenu} onPick={pick} off={sending ? t("sidebar.status.sending") : opening ? t("projects.loading") : null}>
          <span className={styles.label}>{t("start.picker")}</span>
          {selected ? <span className={styles.name} data-tb-data=""><span title={selected.path}>{selected.name}</span></span> : selected === null && t("start.general")}
          <CaretDownIcon className={styles.caret} aria-hidden="true" />
        </Picker>
      )}
      {path !== null && (
        <form className={styles.actions} onSubmit={event => { event.preventDefault(); if (path.trim()) void open(); }}>
          <input
            type="text" aria-label={t("start.path")} placeholder={t("start.path")} value={path} readOnly={opening}
            onChange={event => setPath(event.currentTarget.value)}
            onKeyDown={event => {
              if (event.nativeEvent.isComposing) return;
              if (event.key === "Escape") { event.preventDefault(); event.stopPropagation(); cancel(); }
              if (event.key === "Enter" && event.repeat) event.preventDefault();
            }}
          />
          <button type="submit" disabled={!path.trim() || opening}>{t("start.pathOpen")}</button>
          <button type="button" disabled={opening} onClick={pressOnce(cancel)}>{t("action.cancel")}</button>
        </form>
      )}
      {error !== null && <div role="alert">{t("start.folderFailed")} <span data-tb-data="">{error}</span></div>}
    </div>
  );
}
