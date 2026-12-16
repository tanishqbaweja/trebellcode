// The part of the thread list that is drawn (SIDEBAR-LIST-01): only the entries within a view's height of the visible part. Every entry's
// height is known before it is drawn (rows are the row token's height, headings the heading token's), so the list knows its whole height,
// its scrollbar is true, and End reaches the last row.

/** The top of each entry and, last, the list's whole height: offsets[i] is entry i's top, offsets[n] the height. */
export function entryOffsets(heights: readonly number[]): readonly number[] {
  const offsets = [0];
  let top = 0;
  for (const height of heights) {
    top += height;
    offsets.push(top);
  }
  return offsets;
}

/** The first entry whose bottom is below y: the entry y falls in, or the count when y is past the end. */
function entryAt(offsets: readonly number[], y: number): number {
  let low = 0;
  let high = offsets.length - 1;
  while (low < high) {
    const middle = (low + high) >> 1;
    if ((offsets[middle + 1] ?? Infinity) <= y) low = middle + 1;
    else high = middle;
  }
  return low;
}

/**
 * The entries to draw, from start up to end (not included), for a view of viewHeight scrolled to scrollTop: those that show and those
 * within a view's height above and below them.
 */
export function drawnRange(offsets: readonly number[], scrollTop: number, viewHeight: number): { readonly start: number; readonly end: number } {
  const count = offsets.length - 1;
  if (count <= 0) return { start: 0, end: 0 };
  const view = Math.max(0, viewHeight);
  const start = Math.min(count - 1, entryAt(offsets, Math.max(0, scrollTop - view)));
  const end = Math.min(count, entryAt(offsets, scrollTop + 2 * view) + 1);
  return { start, end: Math.max(start + 1, end) };
}

/** The scroll that shows an entry whole, moving as little as it can: null when it shows already. */
export function scrollToShow(offsets: readonly number[], index: number, scrollTop: number, viewHeight: number): number | null {
  const top = offsets[index];
  const bottom = offsets[index + 1];
  if (top === undefined || bottom === undefined) return null;
  if (top < scrollTop) return top;
  if (bottom > scrollTop + viewHeight) return Math.max(0, bottom - viewHeight);
  return null;
}
