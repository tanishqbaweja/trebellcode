import { useEffect, useLayoutEffect, useRef, type KeyboardEvent } from "react";
import { createPortal } from "react-dom";
import { useCommandKey } from "../keys/commands";
import { watchMenu } from "../keys/focus";
import { pressOnce } from "../press/press-once";
import type { ThreadFeedRecord } from "../protocol/wire";
import { t, type StringId } from "../strings/strings";
import styles from "./RowMenu.module.css";
import type { MenuAction } from "./source";

// A thread row's menu (SIDEBAR-MENU-01, COMPONENT-MENU-01): opened from the row's menu button, a right click on the row, or the menu key
// or Shift+F10 with the keyboard on it. It is drawn over the page, so it lies whole over the sidebar, also on the last rows above the
// footer: under where it opened, or over it where the window has no room below. The keyboard starts on its first item; ArrowUp and
// ArrowDown move, Home and End go to the first and the last. Picking an item runs it once and closes the menu; Escape, Tab or a press
// outside closes it with nothing done; closing gives the keyboard back to the row it opened from, except after a press outside, which
// put it where it went. A press on the row's menu button is the button's own: it closes the menu (SidebarList), so the press is not one
// outside that would close it first and let the button open it again. The browser's own context menu never opens over the menu, as the
// desktop app pops none. One row's menu is open at a time: the list holds which one.

const LABELS: Readonly<Record<MenuAction, StringId | null>> = {
  pin: "sidebar.menu.pin",
  unpin: "sidebar.menu.unpin",
  snooze: "sidebar.menu.snooze",
  wake: "sidebar.menu.wake",
  settle: "sidebar.menu.settle",
  unsettle: "sidebar.menu.unsettle",
  fork: "sidebar.menu.fork",
  copyId: "sidebar.menu.copyId",
  archive: "sidebar.menu.archive",
  delete: "sidebar.menu.delete",
};

/** Where a menu opens: the box it opens from (its button, or the row) or the point a right click pressed. */
export interface MenuAnchor {
  readonly left: number;
  readonly top: number;
  readonly bottom: number;
}

export interface RowMenuProps {
  /** The menu's element id, which the row's menu button names in aria-controls while the menu is open. */
  readonly id: string;
  readonly record: ThreadFeedRecord;
  readonly actions: readonly MenuAction[];
  readonly anchor: MenuAnchor;
  readonly onPick: (action: MenuAction) => void;
  /** Closes the menu; back: give the keyboard back to the row (Escape, a pick), as a press outside leaves it where it went. */
  readonly onClose: (back: boolean) => void;
}

export function RowMenu({ id, record, actions, anchor, onPick, onClose }: RowMenuProps) {
  const pin = useCommandKey("threadPin");
  const settle = useCommandKey("threadSettle");
  const menu = useRef<HTMLDivElement | null>(null);
  const latestClose = useRef(onClose);
  latestClose.current = onClose;

  // Placed under where it opened, or over it with no room below, whole inside the window; the keyboard on its first item.
  useLayoutEffect(() => {
    const element = menu.current;
    if (!element) return;
    const size = element.getBoundingClientRect();
    const gap = 4;
    const below = anchor.bottom + gap + size.height <= window.innerHeight - gap;
    const top = below ? anchor.bottom + gap : Math.max(gap, anchor.top - gap - size.height);
    const left = Math.max(gap, Math.min(anchor.left, window.innerWidth - size.width - gap));
    element.style.transform = `translate(${String(Math.round(left))}px, ${String(Math.round(top))}px)`;
    element.style.visibility = "visible";
    element.querySelector<HTMLElement>('[role="menuitem"]')?.focus({ preventScroll: true });
  }, [anchor]);

  // A press outside closes it, and the keyboard stays where that press put it. A press on the button that controls it is that button's.
  useEffect(() => watchMenu(
    target => !!menu.current?.contains(target) || !!target.closest(`[aria-controls="${CSS.escape(id)}"]`),
    () => latestClose.current(false),
  ), [id]);

  const move = (event: KeyboardEvent<HTMLDivElement>): void => {
    const items = [...(menu.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? [])];
    const at = items.indexOf(document.activeElement as HTMLElement);
    let next: number | null = null;
    if (event.key === "ArrowDown") next = at < 0 ? 0 : (at + 1) % items.length;
    else if (event.key === "ArrowUp") next = at < 0 ? items.length - 1 : (at - 1 + items.length) % items.length;
    else if (event.key === "Home") next = 0;
    else if (event.key === "End") next = items.length - 1;
    else if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      onClose(true);
      return;
    } else if (event.key === "Tab") {
      // Tab closes it with nothing picked, and the keyboard goes back to the row rather than on from the menu (COMPONENT-MENU-01).
      event.preventDefault();
      onClose(true);
      return;
    }
    if (next === null) return;
    event.preventDefault();
    items[next]?.focus();
  };

  if (typeof document === "undefined") return null;
  return createPortal(
    <div
      ref={menu}
      id={id}
      className={styles.menu}
      role="menu"
      aria-label={t("sidebar.row.menu")}
      data-tb="sidebar.menu"
      data-tb-thread-id={record.id}
      data-tb-layer="menu"
      onKeyDown={move}
      // The menu key and Shift+F10 that opened it also send the browser's context menu event, which lands on the menu's first item.
      onContextMenu={event => event.preventDefault()}
    >
      {actions.map(action => {
        const label = LABELS[action];
        if (label === null) return null;
        const command = action === "pin" || action === "unpin" ? "threadPin" : action === "settle" || action === "unsettle" ? "threadSettle" : null;
        const key = command === "threadPin" ? pin : command === "threadSettle" ? settle : null;
        return (
          <button
            key={action}
            type="button"
            role="menuitem"
            tabIndex={-1}
            className={styles.item}
            data-tb="sidebar.menu.item"
            data-tb-action={action}
            data-tb-shortcut={command ?? undefined}
            onClick={pressOnce(() => onPick(action))}
          >
            {t(label)}{key && <kbd data-tb-data="">{key}</kbd>}
          </button>
        );
      })}
    </div>,
    document.body,
  );
}

/** Whether the menu has an item for an action: those whose words and flows are built. */
export const menuHasItem = (action: MenuAction): boolean => LABELS[action] !== null;
