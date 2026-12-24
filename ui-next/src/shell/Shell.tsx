import type { ReactNode } from "react";
import type { ConnectionStatus, PanelState } from "../store/store";
import { t } from "../strings/strings";
import { Notices } from "./Notices";
import { useWindowWidth } from "../sidebar/layout";
import { useLaneWidth } from "./lane";
import { NARROW_NARROW } from "./sizes";
import { Header } from "./Header";
import { RightPanel } from "./RightPanel";
import styles from "./Shell.module.css";
import { Sidebar } from "./Sidebar";

export interface ShellProps {
  readonly panel: PanelState;
  readonly connection: ConnectionStatus;
  readonly onTogglePanel: () => void;
  /**
   * How the screen fills the main column: a page, which the lane scrolls with the composer's place docked under it (Home); or a
   * conversation, which scrolls inside itself and docks its own composer under it (a thread's screen).
   */
  readonly screen?: "page" | "conversation";
  /** What the conversation lane shows for the route: Home, a thread, a page. */
  readonly children: ReactNode;
}

/**
 * The window's regions (LAYOUT-SHELL-01), in three columns: the sidebar, the main column (header, notices lane, conversation lane,
 * the composer docked at the lane's foot, and the terminal drawer's place under it), and the right panel. Their sizes are the
 * tokens' (LAYOUT-SIZE-01). Regions never overlap, and the page never scrolls as a whole: the lane scrolls inside itself. The main
 * column is a size container, so the composer measures its chips against its height (--composer-chips-max). A conversation fills the
 * lane's whole region with its own scroller, its scrollbar at the main column's edge, and docks its composer under it in that region.
 */
export function Shell({ panel, connection, onTogglePanel, screen = "page", children }: ShellProps) {
  const narrow = useWindowWidth() <= NARROW_NARROW;
  const width = useLaneWidth();
  const overlay = panel !== "closed" && narrow;
  return (
    <div className={styles.shell} data-tb="layout.shell" data-tb-connection={connection}>
      <Sidebar />
      <div className={styles.main} inert={overlay || panel === "maximized"}>
        <Header panel={panel} onTogglePanel={onTogglePanel} />
        {/* The notices lane takes no room while it has no notice (LAYOUT-NOTICES-01). */}
        <div className={styles.notices} data-tb="layout.notices"><Notices /></div>
        {screen === "conversation" ? (
          <div className={styles.conversation} data-tb-area="conversation" tabIndex={-1} aria-label={t("lane.label")} role="region">
            {children}
          </div>
        ) : (
          <>
            {/* The lane's scroller spans the main column, so its scrollbar sits at the column's edge and a wheel beside the lane scrolls it. */}
            <div className={styles.scroller} data-tb-area="conversation" tabIndex={-1} aria-label={t("lane.label")} role="region">
              <div className={styles.lane} data-tb="layout.lane" data-tb-width={width}>
                {children}
              </div>
            </div>
            <div className={styles.composerDock}>
              {/* The composer's place, docked at the lane's foot and as wide as the lane; what it holds is the composer's own item. */}
              <div className={styles.composer} data-tb="layout.composer" data-tb-state="docked" data-tb-area="composer" />
            </div>
          </>
        )}
        {/* The terminal drawer's place, under the composer (LAYOUT-TERMINAL-01): closed, taking no room and shown to no one until the
            drawer and its button come (M4). */}
        <div className={styles.terminal} data-tb="layout.terminal" data-tb-state="closed" data-tb-area="terminal" hidden />
      </div>
      <RightPanel state={overlay ? "overlay" : panel} onClose={onTogglePanel} />
    </div>
  );
}
