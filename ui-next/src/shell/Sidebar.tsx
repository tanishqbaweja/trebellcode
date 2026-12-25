import { PlusIcon } from "@phosphor-icons/react/dist/csr/Plus";
import { SidebarSimpleIcon } from "@phosphor-icons/react/dist/csr/SidebarSimple";
import { XIcon } from "@phosphor-icons/react/dist/csr/X";
import { useRef, useState, type ReactNode } from "react";
import { useStore } from "zustand";
import { togglePalette } from "../palette/Palette";
import { TrebellMark } from "../brand/TrebellMark";
import { useCommandKey, type CommandId } from "../keys/commands";
import { useRegionDraw } from "../perf";
import { pressOnce } from "../press/press-once";
import { HarnessTip } from "../harness/about";
import { useStatus } from "../harness/status";
import { openProvider, openSettings } from "../settings/open";
import { clearFailure } from "../sidebar/actions";
import { FailureLine } from "../sidebar/Feedback";
import { appSidebarSource } from "../sidebar/app-source";
import { toggleSidebar, useSidebarShown } from "../sidebar/layout";
import { harnessName } from "../sidebar/rows";
import { setup } from "../socket/bootstrap";
import { selectConnectionStatus, useTrebellStore } from "../store/store";
import { NARROW_NARROW } from "./sizes";
import { SidebarList, ThreadsHeading } from "../sidebar/SidebarList";
import { useSidebarSource } from "../sidebar/source";
import { TipKey, TipLine, useTooltip } from "../sidebar/Tooltip";
import { t, type StringId } from "../strings/strings";
import { openUsage } from "../usage/open";
import { WidthResizer } from "./Resizer";
import styles from "./Sidebar.module.css";

/** A button at the sidebar's top: an icon named by its string, with its command's key in its tooltip (SIDEBAR-TOP-01). */
function TopButton({ hook, name, command, onPress, children }: { readonly hook: string; readonly name: StringId; readonly command: CommandId; readonly onPress: () => void; readonly children: ReactNode }) {
  const key = useCommandKey(command);
  const { handlers, tip } = useTooltip(() => (
    <>
      <TipLine>{t(name)}</TipLine>
      {key ? <TipKey>{key}</TipKey> : null}
    </>
  ));
  return (
    <>
      <button type="button" className={styles.topButton} data-tb={hook} data-tb-shortcut={command} aria-label={t(name)} onClick={pressOnce(onPress)} {...handlers}>
        {children}
      </button>
      {tip}
    </>
  );
}

const CONNECTION_WORDS = {
  starting: "sidebar.harness.starting",
  connecting: "sidebar.harness.connecting",
  disconnected: "sidebar.harness.disconnected",
  connected: "sidebar.harness.connected",
} as const;

/** The footer names the active harness, not the open thread's. A ready socket alone cannot make a harness ready. */
export function HarnessButton() {
  const source = useSidebarSource(appSidebarSource);
  const socket = useTrebellStore(source.store, selectConnectionStatus);
  const { harness, profile, status, provider, providerName, ...told } = useStore(setup);
  // What is known of the harness now counts over what the app's start said of it.
  const known = useStatus(profile), knows = known !== null && known.state !== "checking";
  const ready = knows ? known.state === "ready" : told.ready, starting = knows ? known.state === "starting" : told.starting;
  const state = !harness ? "starting" : socket === "dropped" || socket === "stopped" ? "disconnected"
    : socket !== "ready" || starting ? "connecting" : ready ? "connected" : "disconnected";
  const word = t(CONNECTION_WORDS[state]);
  const name = harness && harnessName(harness);
  const label = name ? "data" in name ? name.data : t(name.id) : null;
  const native = harness === "native";
  const detail = native ? providerName ?? provider : t("sidebar.harness.agent");
  const { handlers, tip } = useTooltip(() => <>
    <TipLine>{word}</TipLine>
    {!ready && (knows && label ? <HarnessTip status={known} harness={label} /> : status && <TipLine data>{status}</TipLine>)}
    {native && detail && <TipLine data>{detail}</TipLine>}
    {label && <TipLine>{t("sidebar.harness.configure", { harness: label })}</TipLine>}
  </>);
  return <>
    <button className={styles.harness} type="button" data-tb="sidebar.harness" data-tb-state={state} disabled={!harness} aria-haspopup="dialog"
      onClick={pressOnce(() => { if (native) openProvider(); else openSettings(`harnesses.${harness}`); })} {...handlers}>
      {label ? <>
        <span className={styles.identity}>
          <span data-tb-data={name && "data" in name ? "" : undefined}>{label}</span>
          {detail && <span className={styles.provider} data-tb-data={native ? "" : undefined}>{detail}</span>}
        </span>
        <span className={styles.hiddenWord}>{word}</span>
      </> : word}
    </button>
    {tip}
  </>;
}

/**
 * The sidebar (02-sidebar): Trebell's mark, Hide the sidebar and New thread at its top, then the list of every thread in its sections, and
 * its handle on its right edge (LAYOUT-RESIZE-01). It is as wide as its column in this window (LAYOUT-SIZE-01); hidden, it stays in the
 * page, so its list keeps its place for when it shows again. What it draws and what its presses do come from its source: the app's, or
 * one a gallery page gives around it.
 */
export function Sidebar() {
  useRegionDraw("sidebarRenders");
  const source = useSidebarSource(appSidebarSource);
  const shown = useSidebarShown(source.store);
  const settingsKey = useCommandKey("settings");
  const jumpKey = useCommandKey("commandPalette");
  const search = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");
  const clear = (): void => {
    setQuery("");
    search.current?.focus();
  };
  const panelOpen = useTrebellStore(source.store, state => state.layout.panel !== "closed");
  const hide = (): void => {
    toggleSidebar(source.store, shown.windowWidth);
    // The button goes with the sidebar: the keyboard goes to the header's button that shows it again.
    requestAnimationFrame(() => document.querySelector<HTMLElement>('[data-tb="header.sidebarToggle"]')?.focus());
  };
  return (
    <nav
      className={styles.sidebar}
      style={{ width: `${String(shown.width)}px` }}
      data-tb="layout.sidebar"
      onClickCapture={clearFailure}
      onContextMenuCapture={clearFailure}
      data-tb-state={shown.state}
      data-tb-area="sidebar"
      aria-label={t("sidebar.label")}
      hidden={shown.state === "hidden"}
      inert={panelOpen && shown.windowWidth <= NARROW_NARROW}
    >
      <button type="button" className={styles.jump} data-tb="sidebar.jump" data-tb-shortcut="commandPalette"
        aria-haspopup="dialog" onClick={pressOnce(togglePalette)}>
        <span>{t("sidebar.jump")}</span>{jumpKey && <TipKey>{jumpKey}</TipKey>}
      </button>
      <div className={styles.search}>
        <input ref={search} data-tb="sidebar.search" data-tb-shortcut="projectSearch" aria-label={t("sidebar.search")} placeholder={t("sidebar.search")}
          value={query} onChange={event => setQuery(event.currentTarget.value)} onKeyDown={event => {
            if (event.key !== "Escape" || event.nativeEvent.isComposing || event.keyCode === 229) return;
            event.preventDefault();
            event.stopPropagation();
            if (!event.repeat) clear();
          }} />
        {query && <button type="button" data-tb="sidebar.searchClear" aria-label={t("sidebar.searchClear")} onClick={pressOnce(clear)}>
          <XIcon className={styles.icon} aria-hidden="true" />
        </button>}
      </div>
      <div className={styles.top}>
        <div className={styles.brand}>
          <TrebellMark className={styles.mark} />
          <span>{t("app.name")}</span>
        </div>
        <TopButton hook="sidebar.hide" name="sidebar.hide" command="sidebarToggle" onPress={hide}>
          <SidebarSimpleIcon className={styles.icon} aria-hidden="true" focusable="false" />
        </TopButton>
        <TopButton hook="sidebar.newThread" name="sidebar.newThread" command="newChat" onPress={() => source.newThread()}>
          <PlusIcon className={styles.icon} aria-hidden="true" focusable="false" />
        </TopButton>
      </div>
      <FailureLine />
      <ThreadsHeading source={source} />
      <SidebarList source={source} shown={shown.state !== "hidden"} query={query} />
      <footer className={styles.footer}>
        <button type="button" data-tb="sidebar.settings" data-tb-shortcut="settings" onClick={pressOnce(() => openSettings())}>{t("sidebar.settings")}{settingsKey && <TipKey>{settingsKey}</TipKey>}</button>
        <button type="button" data-tb="sidebar.usage" onClick={pressOnce(() => openUsage())}>{t("sidebar.usage")}</button>
        <HarnessButton />
      </footer>
      {shown.handle && shown.state === "docked" ? (
        <WidthResizer
          shown={shown.width}
          stored={shown.stored}
          maximum={shown.maximum}
          onWidth={(width, store) => source.store.getState().setSidebarWidth(width, store)}
          onHide={() => source.store.getState().setSidebarHidden(true)}
        />
      ) : null}
    </nav>
  );
}
