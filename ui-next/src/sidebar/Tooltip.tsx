import { useEffect, useLayoutEffect, useRef, useState, type FocusEvent, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import { createPortal } from "react-dom";
import styles from "./Tooltip.module.css";

// Tooltips (COMPONENT-TIP-01): a part whose words are cut, or that is an icon, shows its whole text or its name, with its command's key
// where it has one, after the pointer rests on it for 500 ms, or at once when the keyboard reaches it; it goes when the pointer or the
// keyboard leaves, or on Escape, which closes it and nothing under it. Each line is one of the string module's strings or words that are
// data, never pieces joined into an attribute, and the part names the same for a screen reader (its own words, or its description).

export const TOOLTIP_DELAY_MS = 500;

export interface TooltipHandlers {
  readonly onPointerEnter: (event: PointerEvent<HTMLElement>) => void;
  readonly onPointerLeave: () => void;
  readonly onFocus: (event: FocusEvent<HTMLElement>) => void;
  readonly onBlur: () => void;
  readonly onKeyDown: (event: KeyboardEvent<HTMLElement>) => void;
}

/** A part's tooltip: the handlers its element takes, and the tooltip itself while it shows, drawn over the page. */
export function useTooltip(content: () => ReactNode): { readonly handlers: TooltipHandlers; readonly tip: ReactNode } {
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const stop = (): void => {
    if (timer.current !== null) clearTimeout(timer.current);
    timer.current = null;
  };
  useEffect(() => stop, []);
  const hide = (): void => {
    stop();
    setAnchor(null);
  };
  const handlers: TooltipHandlers = {
    onPointerEnter: event => {
      const element = event.currentTarget;
      stop();
      timer.current = setTimeout(() => {
        timer.current = null;
        if (element.isConnected) setAnchor(element);
      }, TOOLTIP_DELAY_MS);
    },
    onPointerLeave: hide,
    onFocus: event => {
      // The keyboard reached it: at once. A press of the pointer gives no tooltip by itself.
      if (event.currentTarget.matches(":focus-visible")) {
        stop();
        setAnchor(event.currentTarget);
      }
    },
    onBlur: hide,
    onKeyDown: event => {
      if (event.key !== "Escape" || anchor === null) return;
      event.preventDefault();
      event.stopPropagation();
      hide();
    },
  };
  const tip = anchor !== null && typeof document !== "undefined" ? createPortal(<TooltipBox anchor={anchor}>{content()}</TooltipBox>, document.body) : null;
  return { handlers, tip };
}

/** The tooltip, under its part, or over it where the window has no room below, and whole inside the window. */
function TooltipBox({ anchor, children }: { readonly anchor: HTMLElement; readonly children: ReactNode }) {
  const box = useRef<HTMLDivElement | null>(null);
  useLayoutEffect(() => {
    const element = box.current;
    if (!element) return;
    const at = anchor.getBoundingClientRect();
    const size = element.getBoundingClientRect();
    const gap = 6;
    const below = at.bottom + gap + size.height <= window.innerHeight;
    const top = below ? at.bottom + gap : Math.max(gap, at.top - gap - size.height);
    const left = Math.max(gap, Math.min(at.left, window.innerWidth - size.width - gap));
    element.style.transform = `translate(${String(Math.round(left))}px, ${String(Math.round(top))}px)`;
    element.style.visibility = "visible";
  });
  return (
    <div ref={box} className={styles.tip} role="tooltip" data-tb="tooltip">
      {children}
    </div>
  );
}

/** A line of a tooltip. */
export function TipLine({ children, data = false }: { readonly children: ReactNode; readonly data?: boolean }) {
  return (
    <span className={styles.line} {...(data ? { "data-tb-data": "" } : {})}>
      {children}
    </span>
  );
}

/** A command's key in a tooltip, as the platform names it: a key, not a word of the UI's. */
export function TipKey({ children }: { readonly children: ReactNode }) {
  return (
    <kbd className={styles.key} data-tb-data="">
      {children}
    </kbd>
  );
}
