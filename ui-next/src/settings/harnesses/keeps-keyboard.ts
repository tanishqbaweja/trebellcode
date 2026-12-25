import { useLayoutEffect, useRef, type FocusEvent } from "react";

/**
 * Hands the keyboard on when what held it in a part goes, as Cancel does at a job's end: it never falls to the page (KEYS-RETURN-01). to: what takes it.
 * Gives what the part's onFocus calls. The part itself can be what goes. It is looked at each time the part is drawn.
 */
export function useKeepsKeyboard(to: () => HTMLElement | null | undefined): (event: FocusEvent) => void {
  const held = useRef<Element | null>(null);
  const part = useRef<Element | null>(null);
  useLayoutEffect(() => {
    const now = document.activeElement;
    // A question that closes gives the keyboard back while the page is drawn, when React tells nobody of it.
    if (part.current?.contains(now)) held.current = now;
    if (held.current === null || held.current.isConnected) return;
    held.current = null;
    if (now === document.body) to()?.focus({ preventScroll: true });
  });
  return event => {
    held.current = event.target;
    part.current = event.currentTarget;
  };
}
