import { SidebarSimpleIcon } from "@phosphor-icons/react/dist/csr/SidebarSimple";
import type { PanelState } from "../store/store";
import { t } from "../strings/strings";
import styles from "./Header.module.css";

export interface HeaderProps {
  readonly panel: PanelState;
  readonly onTogglePanel: () => void;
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
