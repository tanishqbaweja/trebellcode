import { SidebarSimpleIcon } from "@phosphor-icons/react/dist/csr/SidebarSimple";
import { commandKey } from "../keys/commands";
import { pressOnce } from "../press/press-once";
import { appSidebarSource } from "../sidebar/app-source";
import { toggleSidebar, useSidebarShown } from "../sidebar/layout";
import { useSidebarSource } from "../sidebar/source";
import { TipKey, TipLine, useTooltip } from "../sidebar/Tooltip";
import type { PanelState } from "../store/store";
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
  const key = commandKey("sidebarToggle");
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
 * The header across the main column (LAYOUT-HEADER-01). Its empty space drags the frameless desktop window, and its buttons stay out
 * of the drag region so they take presses. The project, the title and the window's controls come with the header's own item; the
 * right panel's button is here, so the panel can show.
 */
export function Header({ panel, onTogglePanel }: HeaderProps) {
  const open = panel !== "closed";
  return (
    <header className={styles.header} data-tb="layout.header">
      <SidebarToggle />
      <div className={styles.start} />
      <button
        type="button"
        className={styles.button}
        data-tb="header.panelToggle"
        aria-label={t("panel.name")}
        title={t("panel.name")}
        aria-expanded={open}
        aria-controls="tb-right-panel"
        onClick={onTogglePanel}
      >
        <SidebarSimpleIcon className={styles.icon} mirrored aria-hidden="true" focusable="false" />
      </button>
    </header>
  );
}
