import { useLayoutEffect, useRef, type FocusEvent } from "react";

/**
 * Hands the keyboard on when what held it in a part goes, as Cancel does at a job's end: it never falls to the page (KEYS-RETURN-01). to: what takes it.
 * Gives what the part's onFocus calls. The part itself can be what goes.
 */
export function useKeepsKeyboard(to: () => HTMLElement | null | undefined): (event: FocusEvent) => void {
  const held = useRef<Element | null>(null);
  useLayoutEffect(() => {
    if (held.current === null || held.current.isConnected) return;
    held.current = null;
    if (document.activeElement === document.body) to()?.focus({ preventScroll: true });
  });
  return event => { held.current = event.target; };
}
