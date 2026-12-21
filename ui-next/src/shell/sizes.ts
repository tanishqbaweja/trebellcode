// The regions' sizes (LAYOUT-SIZE-01) and the sidebar's column in a window of a given width (LAYOUT-RESIZE-01, LAYOUT-NARROW-01). Each
// region keeps the size the person last gave it, within its limits, in the new UI's own key (trebell-next:layout, never the classic's
// trebell-layout-v1); a window too small for that size shows it smaller and gives it back once the window grows. The numbers are the
// classic's (ui/src/layout-preferences.js, ui/src/App.jsx near :1827 and :1835-1861) and match the tokens of the same names
// (src/theme/tokens.css), which draw the regions before any size is read.

export interface LayoutSizes {
  readonly sidebarWidth: number;
  readonly rightPanelWidth: number;
  readonly terminalHeight: number;
}

export type SizeName = keyof LayoutSizes;

export const DEFAULT_SIZES: LayoutSizes = Object.freeze({ sidebarWidth: 264, rightPanelWidth: 440, terminalHeight: 330 });
export const SIZE_LIMITS: Readonly<Record<SizeName, readonly [number, number]>> = Object.freeze({
  sidebarWidth: [210, 420],
  rightPanelWidth: [340, 820],
  terminalHeight: [190, 620],
});

/** The main column's room beside the sidebar: the sidebar is never wider than the window less this. */
export const SIDEBAR_WINDOW_ROOM = 620;
/** A handle's step from the keyboard, and with Shift. */
export const KEY_STEP = 16;
export const KEY_STEP_LARGE = 64;

/** The narrow window's widths (LAYOUT-NARROW-01): at or below the first two the column is fixed; below the third the sidebar starts hidden. */
export const NARROW_MEDIUM = 1120;
export const NARROW_NARROW = 900;
export const NARROW_HIDDEN = 820;
export const SIDEBAR_MEDIUM_WIDTH = 224;
export const SIDEBAR_NARROW_WIDTH = 196;

/** A size within its limits: one that is not a number takes its default, one outside the limits is brought within them. */
export function clampSize(name: SizeName, value: unknown): number {
  const [min, max] = SIZE_LIMITS[name];
  const numeric = typeof value === "number" ? value : typeof value === "string" && value.trim() !== "" ? Number(value) : Number.NaN;
  if (!Number.isFinite(numeric)) return DEFAULT_SIZES[name];
  return Math.max(min, Math.min(max, Math.round(numeric)));
}

/** The sizes stored, each brought within its limits, from whatever the key held. */
export function normalizeSizes(value: unknown): LayoutSizes {
  const held = value !== null && typeof value === "object" ? (value as Record<string, unknown>) : {};
  return {
    sidebarWidth: clampSize("sidebarWidth", held["sidebarWidth"]),
    rightPanelWidth: clampSize("rightPanelWidth", held["rightPanelWidth"]),
    terminalHeight: clampSize("terminalHeight", held["terminalHeight"]),
  };
}

/** The widest the sidebar may be in a window this wide: 420 px, and never more than the window less 620 px, never under 210 px. */
export function sidebarMaximum(windowWidth: number): number {
  const [min, max] = SIZE_LIMITS.sidebarWidth;
  return Math.max(min, Math.min(max, Math.floor(windowWidth) - SIDEBAR_WINDOW_ROOM));
}

/** How the narrow-window rules take the sidebar in a window this wide (LAYOUT-NARROW-01). */
export type WindowSize = "wide" | "medium" | "narrow" | "smallest";

/** The window's size by the narrow-window rules, which hold at their own widths: 1120 px is medium, 900 px narrow, 819 px smallest. */
export function windowSize(windowWidth: number): WindowSize {
  if (windowWidth < NARROW_HIDDEN) return "smallest";
  if (windowWidth <= NARROW_NARROW) return "narrow";
  if (windowWidth <= NARROW_MEDIUM) return "medium";
  return "wide";
}

/**
 * The sidebar's column in a window this wide: the stored width or the widest the window allows, whichever is smaller, with a handle;
 * or the width the narrow-window rules fix, with none (LAYOUT-RESIZE-01: a handle shows only where it moves something).
 */
export function sidebarColumn(windowWidth: number, storedWidth: number): { readonly width: number; readonly handle: boolean } {
  switch (windowSize(windowWidth)) {
    case "wide":
      return { width: Math.min(clampSize("sidebarWidth", storedWidth), sidebarMaximum(windowWidth)), handle: true };
    case "medium":
      return { width: SIDEBAR_MEDIUM_WIDTH, handle: false };
    case "narrow":
    case "smallest":
      return { width: SIDEBAR_NARROW_WIDTH, handle: false };
  }
}

/**
 * The width a handle's key takes its pane to from the width it shows, or null for a key the handle does not use: the arrow keys move
 * it 16 px, 64 px with Shift, Home and End take it to its smallest and largest.
 */
export function keyedWidth(key: string, shift: boolean, shown: number, windowWidth: number, panelMaximum?: number): number | null {
  const [min] = panelMaximum === undefined ? SIZE_LIMITS.sidebarWidth : SIZE_LIMITS.rightPanelWidth;
  const max = panelMaximum ?? sidebarMaximum(windowWidth);
  const step = (panelMaximum === undefined ? 1 : -1) * (shift ? KEY_STEP_LARGE : KEY_STEP);
  const target = key === "ArrowRight" ? shown + step : key === "ArrowLeft" ? shown - step : key === "Home" ? min : key === "End" ? max : null;
  return target === null ? null : Math.max(min, Math.min(max, target));
}

/** Whether a pull that ends with the pointer this far from the sidebar's left edge hides it: past half its smallest width. */
export const pullHides = (fromLeftEdge: number): boolean => fromLeftEdge < SIZE_LIMITS.sidebarWidth[0] / 2;

/**
 * The right panel grows to the left, the sidebar to the right. Both stop at their limits in this window.
 */
export function pulledWidth(startWidth: number, moved: number, windowWidth: number, panelMaximum?: number): number {
  const [min] = panelMaximum === undefined ? SIZE_LIMITS.sidebarWidth : SIZE_LIMITS.rightPanelWidth;
  const next = panelMaximum === undefined ? startWidth + moved : startWidth - moved;
  return Math.max(min, Math.min(panelMaximum ?? sidebarMaximum(windowWidth), Math.round(next)));
}

/**
 * The width to store after a key or a pull: one that leaves the sidebar at the width it shows keeps the stored width, so a larger window
 * shows it again (LEDGER-PANEL-132).
 */
export const widthToStore = (next: number, shown: number, stored: number): number => (next === shown ? stored : next);
