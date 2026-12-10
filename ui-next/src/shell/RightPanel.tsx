import type { PanelState } from "../store/store";
import { t } from "../strings/strings";
import { EmptyState } from "./EmptyState";
import styles from "./RightPanel.module.css";

/**
 * The right panel's frame (LAYOUT-PANEL-01): closed, or docked beside the main column at its width. With no thread open it says
 * what it would show (LAYOUT-EMPTY-01); its tabs come with the panel's own item. Closed, it stays in the page, hidden, so it keeps its
 * state for when it shows again.
 */
export function RightPanel({ state }: { readonly state: PanelState }) {
  return (
    <aside id="tb-right-panel" className={styles.panel} data-tb="layout.panel" data-tb-state={state} data-tb-area="panel" aria-label={t("panel.name")} hidden={state === "closed"}>
      <EmptyState kind="panel-no-thread" body={t("panel.noThread")} />
    </aside>
  );
}
