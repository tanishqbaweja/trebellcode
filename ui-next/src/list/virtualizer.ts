import { useLayoutEffect, useReducer, useState } from "react";
import { flushSync } from "react-dom";
import { elementScroll, observeElementOffset, observeElementRect, Virtualizer, type VirtualItem, type VirtualizerOptions } from "@tanstack/react-virtual";

// The virtual list's virtualizer: TanStack Virtual's core, which @tanstack/react-virtual exports beside its own hook, kept by a hook of
// the list's own. The list moves its rows and sets its own height in the page itself, so a row measured at a new size, or the view
// following the end of a growing reply, moves what is on screen without a drawing; it draws again only when the rows it draws change:
// the rows in view and the overscan around them. The package's hook would also draw again each time the virtualizer starts or stops
// scrolling, which it does several times a second while the view follows the end of a streaming reply, and each time a row leaves the
// view for the overscan above it as the reply grows, and nothing the list draws depends on either: those drawings were commits beyond
// the one each batch of a stream makes (PERF-P2).
//
// Each row's place is written here alone, in one form: React never writes it, so a row is never placed in two forms by two writers
// taking turns (a 3D transform would also move the row into a compositor layer of its own and back).

/** The virtualizer's options, less those this hook gives: the scrolling element's observers, its scroll, and the change handler. */
export type ListVirtualizerOptions = Omit<VirtualizerOptions<HTMLDivElement, HTMLDivElement>, "observeElementRect" | "observeElementOffset" | "scrollToFn" | "onChange">;

/**
 * The virtualizer, with the ref of the element that holds the rows, whose height the list sets, and the setting of that height again
 * once the room the list keeps below its rows changes.
 */
export type ListVirtualizer = Virtualizer<HTMLDivElement, HTMLDivElement> & { readonly containerRef: (node: HTMLDivElement | null) => void; readonly placeHeight: () => void };

/** The rows a drawing draws, by their indexes: those in view and the overscan around them. */
type Shown = readonly number[];

const shownOf = (virtualizer: Virtualizer<HTMLDivElement, HTMLDivElement>): Shown => virtualizer.getVirtualIndexes();
const sameRows = (one: Shown, other: Shown): boolean => one.length === other.length && one.every((index, at) => index === other[at]);

/** The list's virtualizer and what it writes in the page: the rows' places and the height of the element that holds them. */
interface ListPlacement {
  readonly virtualizer: ListVirtualizer;
  /** The options as the virtualizer takes them, with this hook's own. */
  readonly options: (options: ListVirtualizerOptions) => VirtualizerOptions<HTMLDivElement, HTMLDivElement>;
  readonly placeHeight: () => void;
  readonly placeRows: () => void;
  /** Notes the rows a drawing draws. */
  readonly drew: () => void;
  /** Marks the hook's own drawing, while it works out the rows it draws. */
  readonly rendering: (on: boolean) => void;
}

/**
 * What the list adds to the virtualizer's placement. minHeight: the least height of the element that holds the rows, the room the list
 * keeps below its last row so a change below the view never moves it (follow.ts). placed: told after each change the virtualizer places,
 * outside a drawing, so the list can keep its view at the end or on the row it holds.
 */
export interface PlacementHooks {
  readonly minHeight: () => number;
  readonly placed: () => void;
}

function listPlacement(draw: () => void, first: ListVirtualizerOptions, hooks: { current: PlacementHooks }): ListPlacement {
  let container: HTMLDivElement | null = null;
  // The height last set on the container, the offset last written for each row's element, and the rows the last drawing draws.
  let height: number | null = null;
  const tops = new WeakMap<Element, number>();
  let drawn: Shown = [];
  // Whether a row is being measured as React attaches it: a drawing asked for then cannot be made at once.
  let measuring = false;
  // Whether the hook is drawing: the virtualizer can tell of a change while it works out its rows for a drawing, when the list must not
  // move its view.
  let rendering = false;

  const placeHeight = (): void => {
    if (container === null) return;
    const total = Math.max(virtualizer.getTotalSize(), hooks.current.minHeight());
    if (total === height) return;
    height = total;
    container.style.height = `${String(total)}px`;
  };
  const placeRow = (item: VirtualItem, element: HTMLDivElement): void => {
    const top = item.start - virtualizer.options.scrollMargin;
    if (tops.get(element) === top) return;
    tops.set(element, top);
    element.style.transform = `translateY(${String(top)}px)`;
  };
  const placeRows = (): void => {
    if (container === null) return;
    placeHeight();
    for (const item of virtualizer.getVirtualItems()) {
      const element = virtualizer.elementsCache.get(item.key);
      if (element) placeRow(item, element);
    }
  };
  // The virtualizer tells of each change: a row measured, a scroll that moved its range, its scrolling state. The rows and the list's
  // height move in the page, and the list draws again only when the rows it would draw are no longer the ones drawn. A change found
  // while scrolling is drawn at once, before the frame is painted, unless React is attaching a row as it is told.
  const changed = (_: unknown, sync: boolean): void => {
    virtualizer.getVirtualItems();
    placeRows();
    if (!rendering) hooks.current.placed();
    const shown = shownOf(virtualizer);
    if (sameRows(shown, drawn)) return;
    drawn = shown;
    if (sync && !measuring) flushSync(draw);
    else draw();
  };
  const options = (given: ListVirtualizerOptions): VirtualizerOptions<HTMLDivElement, HTMLDivElement> => ({
    ...given,
    observeElementRect,
    observeElementOffset,
    scrollToFn: elementScroll,
    onChange: changed,
  });
  const virtualizer: ListVirtualizer = Object.assign(new Virtualizer<HTMLDivElement, HTMLDivElement>(options(first)), {
    containerRef: (node: HTMLDivElement | null): void => {
      container = node;
      height = null;
      placeRows();
    },
    placeHeight: (): void => placeHeight(),
  });
  // A row is measured as React attaches its element, and placed at once, before the frame is painted.
  const measure = virtualizer.measureElement;
  virtualizer.measureElement = (node: HTMLDivElement | null): void => {
    measuring = true;
    try {
      measure(node);
    } finally {
      measuring = false;
    }
    if (node === null || container === null) return;
    const item = virtualizer.measurementsCache[virtualizer.indexFromElement(node)];
    if (item) placeRow(item, node);
  };
  return {
    virtualizer,
    options,
    placeHeight,
    placeRows,
    drew: () => {
      drawn = shownOf(virtualizer);
    },
    rendering: (on: boolean) => {
      rendering = on;
    },
  };
}

/**
 * The list's virtualizer for a scrolling element. Its rows are placed by translateY and the element that holds them is given its height,
 * both written in the page, and the list draws again only when the rows it draws change. The rows' elements take
 * virtualizer.measureElement as their ref and the element that holds them containerRef; neither sets its place or its height in its style.
 */
export function useListVirtualizer(given: ListVirtualizerOptions, hooks: { current: PlacementHooks }): ListVirtualizer {
  // The virtualizer is one object that changes inside itself as the list draws, which the React Compiler cannot follow.
  "use no memo";
  const [, draw] = useReducer((count: number) => count + 1, 0);
  const [list] = useState(() => listPlacement(draw, given, hooks));
  const { virtualizer } = list;
  list.rendering(true);
  try {
    virtualizer.setOptions(list.options(given));
    // The rows this drawing draws: a change that keeps them draws nothing.
    virtualizer.getVirtualItems();
  } finally {
    list.rendering(false);
  }
  list.drew();
  useLayoutEffect(() => virtualizer._didMount(), [virtualizer]);
  // The list's height is set before the virtualizer reads how far its element can scroll, as it shows the end or keeps a row in place.
  useLayoutEffect(() => {
    list.placeHeight();
    virtualizer._willUpdate();
  });
  useLayoutEffect(() => {
    list.placeRows();
  });
  return virtualizer;
}

/** Sets how near the end the virtualizer counts its view as at the end, between drawings too: -1 keeps it from following the end. */
export function setEndThreshold(virtualizer: Virtualizer<HTMLDivElement, HTMLDivElement>, threshold: number): void {
  virtualizer.options.scrollEndThreshold = threshold;
}
