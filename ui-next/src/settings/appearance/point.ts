import { fieldOf, TOKENS, type ThemeColour } from "./roles";

// Which of a theme's colours is seen at a point of the window (SETTINGS-THEMES-01, "Point at a colour"). An element is given a colour of its own
// for each token, for no longer than it takes to read what it shows in, so the page never draws them: the one it reads as names the token.

const MARKS = TOKENS.map((token, at) => ({ token, value: `rgb(${String(at + 1)}, 2, 3)` }));
const clear = (colour: string): boolean => colour === "transparent" || /^rgba\(.*, 0\)$/.test(colour);

/** The token an element's own style takes a colour from, or null. */
function tokenOf(element: HTMLElement, read: () => string): string | null {
  const before = MARKS.map(({ token }) => element.style.getPropertyValue(`--${token}`));
  for (const { token, value } of MARKS) element.style.setProperty(`--${token}`, value);
  const seen = read();
  for (const [at, { token }] of MARKS.entries()) {
    if (before[at]) element.style.setProperty(`--${token}`, before[at]);
    else element.style.removeProperty(`--${token}`);
  }
  // Read once more, so the element has its colours back before anything can move from one to the other.
  read();
  return MARKS.find(({ value }) => value === seen)?.token ?? null;
}
/** Whether a letter stands at the point, and not only the space of its line. */
function overText(x: number, y: number): boolean {
  const range = document.caretRangeFromPoint?.(x, y), node = range?.startContainer;
  if (!range || node?.nodeType !== Node.TEXT_NODE) return false;
  const around = document.createRange(), at = range.startOffset, length = node.textContent!.length;
  around.setStart(node, Math.max(0, at - 1));
  around.setEnd(node, Math.min(length, at + 1));
  return [...around.getClientRects()].some(({ left, right, top, bottom }) => x >= left - 1 && x <= right + 1 && y >= top && y <= bottom);
}

export interface Seen {
  readonly colour: ThemeColour;
  /** The part of the window it is the colour of. */
  readonly box: DOMRect;
}
const EDGE = 3;
export function colourAt(x: number, y: number): Seen | null {
  const root = document.documentElement, was = root.hasAttribute("data-theme-switching");
  root.setAttribute("data-theme-switching", "");
  try {
    const found = document.elementFromPoint(x, y), hit = found instanceof SVGElement ? found.closest("svg")?.parentElement : found;
    if (!(hit instanceof HTMLElement)) return null;
    const up = [hit];
    while (up.at(-1)!.parentElement && up.at(-1) !== document.body) up.push(up.at(-1)!.parentElement!);
    const seen = (element: HTMLElement, read: () => string): Seen | null => {
      const token = tokenOf(element, read);
      return token === null ? null : { colour: fieldOf(token), box: element.getBoundingClientRect() };
    };
    if (found instanceof SVGElement || overText(x, y)) {
      const style = getComputedStyle(hit);
      for (const element of up) {
        const text = seen(element, () => style.color);
        if (text) return { ...text, box: hit.getBoundingClientRect() };
      }
    }
    for (const element of up) {
      const style = getComputedStyle(element), { left, right, top, bottom } = element.getBoundingClientRect();
      const side = y - top <= EDGE ? "Top" : bottom - y <= EDGE ? "Bottom" : x - left <= EDGE ? "Left" : right - x <= EDGE ? "Right" : null;
      if (side !== null && parseFloat(style[`border${side}Width`]) > 0 && !clear(style[`border${side}Color`])) {
        const line = seen(element, () => style[`border${side}Color`]);
        if (line) return line;
      }
      // A mark is drawn before the element it belongs to.
      const mark = getComputedStyle(element, "::before");
      if (element === hit && mark.content !== "none" && !clear(mark.backgroundColor)) {
        const drawn = seen(element, () => mark.backgroundColor);
        if (drawn) return drawn;
      }
      if (clear(style.backgroundColor)) continue;
      const ground = seen(element, () => style.backgroundColor);
      if (ground) return ground;
    }
    return null;
  } finally {
    if (!was) root.removeAttribute("data-theme-switching");
  }
}
