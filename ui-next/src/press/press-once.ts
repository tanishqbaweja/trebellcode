// A press acts once (COMPONENT-PRESS-01). Once a press runs a button, the rest of that press does nothing: the second click of a double
// click and the repeats of a held Enter never run the button again, and never land on what comes under the pointer or takes the
// keyboard once the button has gone or changed (the next chip, Stop where Send was). The first press is never delayed. A new press,
// after the button or the key was let go, runs again. The rest of a press is held back on the window, before anything on the page
// sees it, until a press of its own starts: a mouse button pressed once again, or the key let go.

type MousePress = "mousedown" | "mouseup" | "click" | "dblclick";
type KeyPress = "keydown" | "keyup";

const MOUSE: readonly MousePress[] = ["mousedown", "mouseup", "click", "dblclick"];
const KEYS: readonly KeyPress[] = ["keydown", "keyup"];

// The hold on the rest of the press that ran a button last; a new press that runs one ends it first.
let release: (() => void) | null = null;

/** Holds back the rest of the press that just ran a button: from the keyboard, its repeats; from a mouse, its further clicks. */
export function ignorePressRest(keyboard: boolean): void {
  release?.();
  const types = keyboard ? KEYS : MOUSE;
  const hold = (event: Event): void => {
    const rest = keyboard ? event instanceof KeyboardEvent && event.repeat && (event.key === "Enter" || event.key === " " || event.key === "Escape") : event instanceof MouseEvent && event.detail > 1;
    if (rest) {
      event.preventDefault();
      event.stopPropagation();
    } else if (event.type === (keyboard ? "keyup" : "mousedown")) off();
  };
  const off = (): void => {
    for (const type of types) window.removeEventListener(type, hold, true);
    if (release === off) release = null;
  };
  for (const type of types) window.addEventListener(type, hold, true);
  release = off;
}

/**
 * A button's press handler that runs once a press: the click of a mouse's press (its first) or of a key (Enter or Space), never the rest
 * of the same press.
 */
export function pressOnce<E extends { readonly detail: number }>(run: (event: E) => void): (event: E) => void {
  return event => {
    if (event.detail > 1) return;
    ignorePressRest(event.detail === 0);
    run(event);
  };
}
