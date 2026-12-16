import { PlusIcon } from "@phosphor-icons/react/dist/csr/Plus";
import { SidebarSimpleIcon } from "@phosphor-icons/react/dist/csr/SidebarSimple";
import type { ReactNode } from "react";
import { TrebellMark } from "../brand/TrebellMark";
import { commandKey, type CommandId } from "../keys/commands";
import { pressOnce } from "../press/press-once";
import { appSidebarSource } from "../sidebar/app-source";
import { toggleSidebar, useSidebarShown } from "../sidebar/layout";
import { SidebarList, ThreadsHeading } from "../sidebar/SidebarList";
import { useSidebarSource } from "../sidebar/source";
import { TipKey, TipLine, useTooltip } from "../sidebar/Tooltip";
import { t, type StringId } from "../strings/strings";
import { SidebarResizer } from "./Resizer";
import styles from "./Sidebar.module.css";

/** A button at the sidebar's top: an icon named by its string, with its command's key in its tooltip (SIDEBAR-TOP-01). */
function TopButton({ hook, name, command, onPress, children }: { readonly hook: string; readonly name: StringId; readonly command: CommandId; readonly onPress: () => void; readonly children: ReactNode }) {
  const key = commandKey(command);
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

/**
 * The sidebar (02-sidebar): Trebell's mark, Hide the sidebar and New thread at its top, then the list of every thread in its sections, and
 * its handle on its right edge (LAYOUT-RESIZE-01). It is as wide as its column in this window (LAYOUT-SIZE-01); hidden, it stays in the
 * page, so its list keeps its place for when it shows again. What it draws and what its presses do come from its source: the app's, or
 * one a gallery page gives around it.
 */
export function Sidebar() {
  const source = useSidebarSource(appSidebarSource);
  const shown = useSidebarShown(source.store);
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
      data-tb-state={shown.state}
      data-tb-area="sidebar"
      aria-label={t("sidebar.label")}
      hidden={shown.state === "hidden"}
    >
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
      <ThreadsHeading source={source} />
      <SidebarList source={source} shown={shown.state !== "hidden"} />
      {shown.handle && shown.state === "docked" ? (
        <SidebarResizer
          shown={shown.width}
          stored={shown.stored}
          maximum={shown.maximum}
          windowWidth={shown.windowWidth}
          onWidth={(width, store) => source.store.getState().setSidebarWidth(width, store)}
          onHide={() => source.store.getState().setSidebarHidden(true)}
        />
      ) : null}
    </nav>
  );
}
