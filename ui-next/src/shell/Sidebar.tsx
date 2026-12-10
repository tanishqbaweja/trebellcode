import { TrebellMark } from "../brand/TrebellMark";
import { t } from "../strings/strings";
import styles from "./Sidebar.module.css";

/** The sidebar at its default width (LAYOUT-SIZE-01), with Trebell's name at its head. Its sections and rows are 02-sidebar's. */
export function Sidebar() {
  return (
    <nav className={styles.sidebar} data-tb="layout.sidebar" data-tb-state="docked" data-tb-area="sidebar" aria-label={t("sidebar.label")}>
      <div className={styles.brand}>
        <TrebellMark className={styles.mark} />
        <span>{t("app.name")}</span>
      </div>
    </nav>
  );
}
