import { useEffect, useRef, type KeyboardEvent, type PointerEvent } from "react";
import { t } from "../strings/strings";
import styles from "./Resizer.module.css";
import { keyedWidth, pulledWidth, pullHides, SIZE_LIMITS, widthToStore } from "./sizes";

export interface WidthResizerProps {
  /** The width the sidebar shows, its stored width, and the widest it may be in this window. */
  readonly shown: number;
  readonly stored: number;
  readonly maximum: number;
  readonly panel?: boolean;
  /** A width while a pull moves it (store false), or a width to keep (store true: a key, or the end of a pull). */
  readonly onWidth: (width: number, store: boolean) => void;
  /** A pull let go past half the sidebar's smallest width hides the sidebar. */
  readonly onHide?: () => void;
}

/**
 * The sidebar and panel handles, which grow in opposite directions (LAYOUT-RESIZE-01): a separator with its smallest, largest and present widths. Pulling it moves
 * the sidebar's edge within its limits, and the width is stored when the pull ends; let go past half the smallest width, the sidebar
 * hides and keeps the width it had before the pull. From the keyboard, the arrow keys move it 16 px, 64 px with Shift, and Home and End
 * take it to its smallest and largest. A key or a pull that leaves the sidebar at the width it shows keeps the stored width.
 */
export function WidthResizer({ shown, stored, maximum, panel = false, onWidth, onHide }: WidthResizerProps) {
  const pull = useRef<{ readonly pointer: number; readonly startX: number; readonly startWidth: number; readonly left: number; width: number } | null>(null);
  const [min] = panel ? SIZE_LIMITS.rightPanelWidth : SIZE_LIMITS.sidebarWidth;
  const panelMaximum = panel ? maximum : undefined;
  useEffect(() => () => {
    if (pull.current) document.documentElement.removeAttribute("data-tb-resizing");
  }, []);

  const end = (event: PointerEvent<HTMLDivElement>, cancelled: boolean): void => {
    const held = pull.current;
    if (!held || held.pointer !== event.pointerId) return;
    pull.current = null;
    document.documentElement.removeAttribute("data-tb-resizing");
    if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
    if (cancelled) {
      onWidth(stored, false);
      return;
    }
    if (onHide && pullHides(event.clientX - held.left)) {
      // The sidebar hides, keeping the width it had before the pull.
      onWidth(stored, false);
      onHide();
      return;
    }
    onWidth(widthToStore(held.width, held.startWidth, stored), true);
  };

  return (
    <div
      className={styles.handle}
      role="separator"
      aria-orientation="vertical"
      aria-label={t(panel ? "layout.resize.panel" : "layout.resize.sidebar")}
      aria-valuemin={min}
      aria-valuemax={maximum}
      aria-valuenow={shown}
      tabIndex={0}
      data-tb="layout.resizer"
      data-tb-pane={panel ? "panel" : "sidebar"}
      onPointerDown={event => {
        if (event.button !== 0) return;
        event.preventDefault();
        const sidebar = event.currentTarget.parentElement?.getBoundingClientRect();
        pull.current = { pointer: event.pointerId, startX: event.clientX, startWidth: shown, left: sidebar?.left ?? 0, width: shown };
        event.currentTarget.setPointerCapture(event.pointerId);
        // No text is selected while the handle is pulled (LAYOUT-RESIZE-01).
        document.documentElement.setAttribute("data-tb-resizing", "");
      }}
      onPointerMove={event => {
        const held = pull.current;
        if (!held || held.pointer !== event.pointerId) return;
        const width = pulledWidth(held.startWidth, event.clientX - held.startX, window.innerWidth, panelMaximum);
        if (width === held.width) return;
        held.width = width;
        onWidth(width, false);
      }}
      onPointerUp={event => end(event, false)}
      onPointerCancel={event => end(event, true)}
      onKeyDown={(event: KeyboardEvent<HTMLDivElement>) => {
        const width = keyedWidth(event.key, event.shiftKey, shown, window.innerWidth, panelMaximum);
        if (width === null) return;
        event.preventDefault();
        onWidth(widthToStore(width, shown, stored), true);
      }}
    />
  );
}
