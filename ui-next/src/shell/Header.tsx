import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { MinusIcon } from "@phosphor-icons/react/dist/csr/Minus";
import { SquareIcon } from "@phosphor-icons/react/dist/csr/Square";
import { CopySimpleIcon } from "@phosphor-icons/react/dist/csr/CopySimple";
import { XIcon } from "@phosphor-icons/react/dist/csr/X";
import { recordFolder } from "../app/new-draft";
import { useProjectName } from "../app/projects";
import { folderName } from "../sidebar/rows";
import { RpcAnswerError } from "../socket/agent-socket";
import { appTimeline } from "../socket/connection";
import { changesThread, useTrebellStore, type PanelState } from "../store/store";
import { desktopWindow } from "./desktop";
import { SidebarSimpleIcon } from "@phosphor-icons/react/dist/csr/SidebarSimple";
import { useCommandKey } from "../keys/commands";
import { useRegionDraw } from "../perf";
import { pressOnce } from "../press/press-once";
import { appSidebarSource } from "../sidebar/app-source";
import { toggleSidebar, useSidebarShown } from "../sidebar/layout";
import { useSidebarSource } from "../sidebar/source";
import { TipKey, TipLine, useTooltip } from "../sidebar/Tooltip";
import { t } from "../strings/strings";
import styles from "./Header.module.css";

export interface HeaderProps {
  readonly panel: PanelState;
  readonly onTogglePanel: () => void;
}

/**
 * The header's sidebar button, while the sidebar is hidden (LAYOUT-HEADER-01): it shows the sidebar again, as Ctrl+B does, at its stored
 * width, and the keyboard goes to the sidebar's Hide button.
 */
function SidebarToggle() {
  const source = useSidebarSource(appSidebarSource);
  const shown = useSidebarShown(source.store);
  const key = useCommandKey("sidebarToggle");
  const { handlers, tip } = useTooltip(() => (
    <>
      <TipLine>{t("header.showSidebar")}</TipLine>
      {key ? <TipKey>{key}</TipKey> : null}
    </>
  ));
  if (shown.state !== "hidden") return null;
  return (
    <>
      <button
        type="button"
        className={styles.button}
        data-tb="header.sidebarToggle"
        data-tb-shortcut="sidebarToggle"
        aria-label={t("header.showSidebar")}
        onClick={pressOnce(() => {
          toggleSidebar(source.store, shown.windowWidth);
          requestAnimationFrame(() => document.querySelector<HTMLElement>('[data-tb="sidebar.hide"]')?.focus());
        })}
        {...handlers}
      >
        <SidebarSimpleIcon className={styles.icon} aria-hidden="true" focusable="false" />
      </button>
      {tip}
    </>
  );
}

/**
 * A rename is tied to its own thread. Changing the route drops the edit, and only the feed changes the title shown.
 */
function Title({ threadId, title, editable }: { readonly threadId: string; readonly title: string; readonly editable: boolean }) {
  const [edit, setEdit] = useState<string | null>(null);
  // Why the last rename did not go: the server's reason, or none when the connection was down. The next edit or a new title ends it.
  const [failure, setFailure] = useState<{ readonly reason: string | null } | null>(null);
  useEffect(() => setFailure(null), [title]);
  const button = useRef<HTMLButtonElement>(null);
  const field = useRef<HTMLInputElement>(null);
  const returning = useRef(false);
  const { tip, handlers } = useTooltip(() => <><TipLine data>{title}</TipLine>{editable && <TipLine>{t("header.rename")}</TipLine>}</>);
  const editing = edit !== null;
  useLayoutEffect(() => {
    if (editing) {
      field.current?.focus();
      field.current?.select();
    } else if (returning.current) {
      returning.current = false;
      button.current?.focus();
    }
  }, [editing]);
  if (edit !== null) return (
    <input ref={field} className={styles.edit} data-tb="header.titleEdit" data-tb-layer="rename" aria-label={t("header.titleInput")} value={edit}
      onChange={event => setEdit(event.target.value)} onBlur={() => setEdit(null)} onKeyDown={event => {
        if (event.nativeEvent.isComposing || (event.key !== "Enter" && event.key !== "Escape")) return;
        event.preventDefault();
        event.stopPropagation();
        if (event.repeat) return;
        const name = edit.trim();
        if (event.key === "Enter" && name && name !== title) {
          const sent = appTimeline()?.rename(threadId, name) ?? Promise.reject(new Error());
          sent.catch((error: unknown) => setFailure({ reason: error instanceof RpcAnswerError ? error.message : null }));
        }
        returning.current = true;
        setEdit(null);
      }} />
  );
  return <>
    <button ref={button} type="button" data-tb="header.title" data-tb-data="" disabled={!editable} className={styles.title} {...handlers}
      onClick={pressOnce(() => { handlers.onBlur(); setFailure(null); setEdit(title); })}>{title}</button>
    {failure && <span role="alert" className={styles.failure} data-tb="header.renameFailed"
      title={failure.reason === null ? t("header.renameOffline") : `${t("header.renameFailed")} ${failure.reason}`}>
      {failure.reason === null ? t("header.renameOffline") : <>{t("header.renameFailed")} <span data-tb-data="" dir="auto">{failure.reason}</span></>}
    </span>}
    {tip}
  </>;
}

function Heading() {
  useRegionDraw("headerRenders");
  const source = useSidebarSource(appSidebarSource);
  const id = source.useCurrentThread();
  const record = useTrebellStore(source.store, state => id ? state.feed.records[id] : null);
  const stored = useTrebellStore(source.store, state => id && !record ? state.threads.byId[id] : undefined);
  const editable = useTrebellStore(source.store, state => id !== null && changesThread(state, id));
  const folder = record ? record.project : recordFolder(stored) ?? null;
  const projectName = useProjectName(folder);
  if (!id) return <span className={styles.title} data-tb="header.title">{t("header.newThread")}</span>;
  if (!record && !stored) return null;
  const title = (record ? record.title : stored?.name || stored?.preview) || t("sidebar.row.untitled");
  return <>
    <span className={styles.project} data-tb="header.project" data-tb-data="" title={folder?.path}>{folder ? projectName ?? folderName(folder.path) : t("header.general")}</span>
    <Title key={id} threadId={id} title={title} editable={editable} />
  </>;
}

function WindowButtons() {
  const bridge = desktopWindow();
  const [maximized, setMaximized] = useState(false);
  useEffect(() => {
    if (!bridge) return;
    let fresh = true;
    const stop = bridge.onMaximized(value => { fresh = false; setMaximized(value); });
    void bridge.maximized().then(value => { if (fresh) setMaximized(value); }).catch(() => {});
    return () => { fresh = false; stop(); };
  }, [bridge]);
  if (!bridge) return null;
  const actions = [
    ["minimize", t("window.minimize"), MinusIcon],
    ["maximize", t(maximized ? "window.restore" : "window.maximize"), maximized ? CopySimpleIcon : SquareIcon],
    ["close", t("window.close"), XIcon],
  ] as const;
  return actions.map(([control, name, Icon]) => (
    <button key={control} type="button" className={styles.button} aria-label={name} title={name} data-tb="header.window" data-tb-control={control} onClick={pressOnce(() => bridge[control]())}>
      <Icon className={styles.icon} aria-hidden="true" />
    </button>
  ));
}

/** Electron supplies native dragging and double-click maximize on the unused part of the header. */
export function Header({ panel, onTogglePanel }: HeaderProps) {
  useRegionDraw("headerRenders");
  const open = panel !== "closed";
  const key = useCommandKey("rightPanelToggle");
  const label = t(open ? "header.panelHide" : "header.panelShow");
  const { tip, handlers } = useTooltip(() => <><TipLine>{label}</TipLine>{key && <TipKey>{key}</TipKey>}</>);
  return (
    <header className={styles.header} data-tb="layout.header">
      <SidebarToggle />
      <div className={styles.start}><Heading /></div>
      <button type="button" className={styles.button} data-tb="header.panelToggle" data-tb-shortcut="rightPanelToggle"
        aria-label={label} aria-expanded={open} aria-controls="tb-right-panel" onClick={pressOnce(onTogglePanel)} {...handlers}>
        <SidebarSimpleIcon className={styles.icon} mirrored aria-hidden="true" focusable="false" />
      </button>
      {tip}
      <WindowButtons />
    </header>
  );
}
