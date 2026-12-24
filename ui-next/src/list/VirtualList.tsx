import { useImperativeHandle, useLayoutEffect, useMemo, useRef, type ComponentType, type ReactNode, type RefObject } from "react";
import { flushSync } from "react-dom";
import type { Virtualizer } from "@tanstack/react-virtual";
import { distanceFromEnd, FollowController, type Anchor, type FollowMode, type ScrollBox } from "./follow";
import { AT_END, type ViewPlace } from "./place";
import { setEndThreshold, useListVirtualizer, type PlacementHooks } from "./virtualizer";

// The virtual list the conversation draws its rows in, TanStack Virtual, picked by U1-4's measurements (docs/ui-spec/notes/virtual-list.md).
// Only the rows near the view are drawn, each under its own key. It estimates a row it has not drawn from what the row is and measures
// it once drawn, keeping measured heights by key. Anchored to the end, it keeps the row at the top of the view in place when the rows at
// the edges change (a page of history added at the top), and while the view follows the end it stays there as the last row grows and
// follows rows added after it. When its own size changes (a narrower or shorter window, a panel docked beside it) a view at the end stays
// at the end, and the page can estimate the rows again for the new width, which keeps the view where it was. The gallery's long timeline
// and the conversation both draw in it. The rows' places and the list's height are written in the page by the list's virtualizer
// (virtualizer.ts), which draws the list again only when the rows it draws change.
//
// Whether the view follows the end is the person's (follow.ts, CONV-SCROLL-01): only their own moves stop it, and coming back to the end
// starts it again; the scroller carries the state as data-tb-follow. While the view does not follow the end, the list keeps room below
// its rows so nothing that shrinks below the view moves it, which the person's scrolling up gives back (as the classic's hold), and its
// view stays where it was on screen when its top edge moves (a notice above it). A row can be anchored near the view's top with room
// below it (CONV-SCROLL-03), until the rows after it reach the view's bottom or the row leaves the rows (a send the server refused). A
// header drawn above the rows, never virtualized, is the line above the loaded turns (CONV-HISTORY-01): the virtualizer counts it as its
// scroll margin, so a page landing under it keeps the row being read in place.

/** What the list does for its page: its scrolling element, the scrolls tests and buttons ask for, a change drawn at once, and its estimates. */
export interface VirtualListHandle {
  scroller(): HTMLElement | null;
  /** Shows the row at this index at the top of the list, and stops following the end. */
  scrollToIndex(index: number): void;
  /** Shows the end of the list, and follows it from then on. */
  scrollToEnd(): void;
  /**
   * Makes the changes change asks for and draws them before it returns (React DOM's flushSync), so changes made in two calls are two
   * drawings, as those of two messages handled one after the other between two frames are.
   */
  drawNow(change: () => void): void;
  /** Each row's height as the list gives it until it has drawn and measured the row, by the row's key. */
  estimates(): Readonly<Record<string, number>>;
  /** Where the view is now: at the end, or on the row at its top. */
  place(): ViewPlace;
  /** Whether the view follows the end, holds a row near its top, or the person reads earlier rows. */
  mode(): FollowMode;
}

/** A row to anchor near the view's top (CONV-SCROLL-03): asked once for each id. */
export interface AnchorRequest {
  readonly id: number;
  readonly key: string;
  /** How far below the view's top the row's top sits. */
  readonly gap: number;
}

export interface VirtualListProps<Row> {
  readonly rows: readonly Row[];
  /** A row's key: the same from the row's first frame to its last. A row whose key changes is a new row. */
  readonly rowKey: (row: Row) => string;
  /** What a row is, for its estimate: a row that becomes another kind under its key is estimated again. */
  readonly rowKind: (row: Row) => string;
  /**
   * A row's height until it is drawn and measured, worked out once, when the row comes into the list or changes its kind. A new estimate
   * function (one for a new width) estimates every row again; a row the list has measured keeps its measured height.
   */
  readonly estimate: (row: Row) => number;
  /** Told the width of the list's scrolling element, less a scrollbar, once it is laid out and each time it changes. */
  readonly onWidth?: ((width: number) => void) | undefined;
  readonly handle?: RefObject<VirtualListHandle | null> | undefined;
  /** Draws one row. */
  readonly Row: ComponentType<{ readonly row: Row }>;
  /** The class of the list's scrolling element. */
  readonly className?: string | undefined;
  /** The scrolling element's data-tb hook. */
  readonly hook: string;
  /**
   * Where the view opens: at the end, the default, or a place kept for it (CONV-SCROLL-04). Read when the list mounts: a place whose row
   * is not among the rows then opens at the end.
   */
  readonly initialPlace?: ViewPlace | undefined;
  /** Drawn above the rows inside the scrolling element, never virtualized, headerPx tall: none while it is 0. */
  readonly header?: ReactNode;
  readonly headerPx?: number | undefined;
  /** A row to anchor near the view's top (CONV-SCROLL-03). */
  readonly anchor?: AnchorRequest | null | undefined;
  /** Told how the view opens, following the end or not, and each time it starts or stops following the end or anchors a row. */
  readonly onFollow?: ((mode: FollowMode) => void) | undefined;
  /** Told after a drawing of the rows it added below the view, by their keys, while the view did not follow the end (CONV-SCROLL-02). */
  readonly onAddedBelow?: ((keys: readonly string[]) => void) | undefined;
  /** Told after each scroll where the view is: its top within the scrolling element, its height, and the header's height above the rows. */
  readonly onView?: ((top: number, height: number) => void) | undefined;
  /** Told where the view was as the list goes, as the page leaves it (CONV-SCROLL-04). */
  readonly onLeave?: ((place: ViewPlace) => void) | undefined;
}

/** The keys, kinds and estimates of the rows, in order: what the virtualizer's key and estimate functions read. */
interface RowShape {
  readonly keys: readonly string[];
  readonly kinds: readonly string[];
  readonly sizes: readonly number[];
}

/** The last shape made, with the rows it was made or checked from and the estimate function its sizes came from. */
interface CheckedShape<Row> {
  readonly rows: readonly Row[];
  readonly estimate: (row: Row) => number;
  readonly shape: RowShape;
}

/** Whether a shape holds these keys, each with this kind, in this order. */
const sameRows = (shape: RowShape, keys: readonly string[], kinds: readonly string[]): boolean =>
  shape.keys.length === keys.length && keys.every((key, index) => key === shape.keys[index] && kinds[index] === shape.kinds[index]);

/** Whether two shapes start and end with the same keys and hold as many: the virtualizer keeps the view in place only when this changes. */
const sameEdges = (one: RowShape, other: RowShape): boolean =>
  one.keys.length === other.keys.length && one.keys[0] === other.keys[0] && one.keys[one.keys.length - 1] === other.keys[other.keys.length - 1];

// The shape of these rows. It is the last one while every row keeps its key and kind, as a streamed delta changes a row's words alone,
// and a new one once a row is added, removed or replaced, with the estimates of the rows it kept. A new estimate function estimates every
// row again. The same rows are not checked twice.
function shapeOf<Row>(last: { current: CheckedShape<Row> | null }, rows: readonly Row[], props: VirtualListProps<Row>): RowShape {
  const checked = last.current;
  const sameEstimate = checked?.estimate === props.estimate;
  if (checked?.rows === rows && sameEstimate) return checked.shape;
  const kept = checked?.shape;
  const keys = rows.map(props.rowKey);
  const kinds = rows.map(props.rowKind);
  let shape: RowShape;
  if (kept && sameEstimate && sameRows(kept, keys, kinds)) shape = kept;
  else {
    const held = new Map<string, number>();
    if (sameEstimate) kept?.keys.forEach((key, index) => held.set(`${key}\n${kept.kinds[index] ?? ""}`, kept.sizes[index] ?? 0));
    const sizes = rows.map((row, index) => held.get(`${keys[index] ?? ""}\n${kinds[index] ?? ""}`) ?? props.estimate(row));
    shape = { keys, kinds, sizes };
  }
  last.current = { rows, estimate: props.estimate, shape };
  return shape;
}

/**
 * Whether the view is at the end of the rows as the virtualizer has measured them while the scrolling element reads as away from the
 * end: the mark of growth drawn but not measured yet.
 */
function endHiddenByGrowth(virtualizer: Virtualizer<HTMLDivElement, HTMLDivElement>): boolean {
  const threshold = virtualizer.options.scrollEndThreshold;
  const fromMeasuredEnd = virtualizer.getTotalSize() - (virtualizer.scrollRect?.height ?? 0) - (virtualizer.scrollOffset ?? 0) + virtualizer.options.scrollMargin;
  return fromMeasuredEnd <= threshold && !virtualizer.isAtEnd(threshold);
}

// Where the view is, among the rows as the virtualizer has placed them so far: at the end when it follows the end, else on the row at
// its top. The element's own scroll position is read rather than the virtualizer's, which a scroll it has just written reaches only with
// the scroll's event.
function viewPlace(virtualizer: Virtualizer<HTMLDivElement, HTMLDivElement>, element: HTMLElement | null, mode: FollowMode, box: ScrollBox | null): ViewPlace | null {
  if (!element || !box) return null;
  if (mode !== "free" || distanceFromEnd(box) <= 1) return AT_END;
  const top = element.scrollTop;
  const item = virtualizer.getVirtualItemForOffset(top);
  return item ? { end: false, key: String(item.key), into: top - item.start } : null;
}

// Whether a key goes to a field or a control: a key typed into a field scrolls nothing, and Space on a control presses it.
function keyTarget(target: EventTarget | null): { readonly editable: boolean; readonly control: boolean } {
  const element = target instanceof Element ? target : null;
  const editable = element !== null && (element.closest("input, textarea, select, [contenteditable='true'], [contenteditable='']") !== null);
  const control = element !== null && element.closest("button, a[href], [role='button']") !== null;
  return { editable, control };
}

/**
 * What is being read while every row takes a new height: the first row that begins in the upper half of the view, by how far below the top it
 * does (ahead), or else the one the view's top cuts, by how much of it stands above the view (share).
 */
interface Reading {
  readonly key: string;
  readonly share: number;
  readonly ahead: number;
  /** When its rows have surely taken their new heights. */
  readonly until: number;
}
/** How long rows go on taking new heights after they were estimated again: the drawn ones are measured within a frame or two, and a font may still load. */
const TAKES_MS = 1_000;
function readingAt(virtualizer: Virtualizer<HTMLDivElement, HTMLDivElement>, place: ViewPlace | null, height: number): Reading | null {
  if (!place || place.end) return null;
  const items = virtualizer.measurementsCache, at = items.findIndex(item => item.key === place.key), cut = items[at];
  if (!cut?.size) return null;
  const top = cut.start + place.into, until = performance.now() + TAKES_MS, next = items[at + 1];
  if (place.into > 0 && next && next.start - top <= height / 2) return { key: String(next.key), share: 0, ahead: next.start - top, until };
  return { key: place.key, share: Math.min(1, Math.max(0, place.into / cut.size)), ahead: 0, until };
}

/** Where a list opens: at the place given while its row is among the rows, else at the end, never at the top of rows that lack it. */
const openingOf = (place: ViewPlace | undefined, shape: RowShape): ViewPlace => (place && !place.end && shape.keys.includes(place.key) ? place : AT_END);

/** The scroll positions of the rows' starts, from the shape's estimates: what the virtualizer places rows at before it measures any. */
function estimatedStart(shape: RowShape, index: number, headerPx: number): number {
  let start = headerPx;
  for (let at = 0; at < index; at += 1) start += shape.sizes[at] ?? 0;
  return start;
}

export function VirtualList<Row>(props: VirtualListProps<Row>) {
  // The virtualizer is one object that changes inside itself, so memoizing what is drawn from it would keep stale rows on screen: this
  // component is left to React's own drawing, and this says so where it is read (the virtual list's note).
  "use no memo";
  const { rows, handle, Row, className, hook, onWidth, header } = props;
  const headerPx = props.headerPx ?? 0;
  const scroller = useRef<HTMLDivElement>(null);
  const earlier = useRef<Virtualizer<HTMLDivElement, HTMLDivElement> | null>(null);
  // The latest callbacks, for the listeners the list adds once.
  const latest = useRef(props);
  latest.current = props;
  // The virtualizer works out what a change of the rows did (rows added at the top or at the end, the row to keep in place) by reading
  // the rows as they were through the key function it was given before the change, also when it has measured a row since and must
  // place the rows again first. So its key and estimate functions read one fixed shape of the rows, and new ones come only with a new
  // shape: functions that read the newest rows would show it the new keys at the old places. A streamed delta keeps the shape and the
  // functions, so it does not make the virtualizer work out every row's place again.
  const checkedShape = useRef<CheckedShape<Row> | null>(null);
  const before = checkedShape.current?.shape ?? null;
  const shape = shapeOf(checkedShape, rows, props);
  // The place the list opens at, read once.
  const opening = useRef<ViewPlace | null>(null);
  const opened = (opening.current ??= openingOf(props.initialPlace, shape));
  // Whether the view follows the end, holds a row near its top, or is the person's; the list carries out each change of it.
  const modeChanged = useRef<(mode: FollowMode) => void>(() => {});
  const follow = useRef<FollowController | null>(null);
  follow.current ??= new FollowController(opened.end ? "follow" : "free", mode => modeChanged.current(mode));
  const controller = follow.current;
  // The room kept below the rows while the view does not follow the end: the least scroll height of the rows' element, from the view's
  // bottom, which a change below the view never takes away and the person's scrolling up gives back.
  const floor = useRef(0);
  // An anchor asked for in this drawing, taken in before the virtualizer works out the drawing, so it does not follow the end meanwhile;
  // what the change does to the view waits for the drawing's layout effect (modeChanged).
  const anchored = useRef<number | null>(null);
  const drawing = useRef(false);
  const modeWaits = useRef(false);
  const request = props.anchor ?? null;
  drawing.current = true;
  if (request && request.id !== anchored.current) {
    anchored.current = request.id;
    controller.anchorRow({ key: request.key, gap: request.gap });
  }
  drawing.current = false;
  // The same rows estimated again (a new width) move every row below one whose estimate changed, and the virtualizer keeps the view in
  // place only when rows come or go at the edges. So the list notes where the view is before the virtualizer takes the new estimates,
  // and puts the view back there once they are drawn: at the end, or with the row at its top where it was. The rows drawn take their new
  // heights only after that. Until they have, the row that is being read keeps its place, unless the person moves.
  const reestimated = useRef<ViewPlace | null>(null);
  const reading = useRef<Reading | null>(null);
  const box = (): ScrollBox | null => {
    const element = scroller.current;
    const virtualizer = earlier.current;
    if (!element || !virtualizer) return null;
    return { scrollTop: element.scrollTop, clientHeight: element.clientHeight, contentHeight: virtualizer.options.scrollMargin + virtualizer.getTotalSize() };
  };
  if (before !== null && shape !== before && sameRows(before, shape.keys, shape.kinds) && earlier.current) {
    reestimated.current = viewPlace(earlier.current, scroller.current, controller.mode, box());
    reading.current = readingAt(earlier.current, reestimated.current, scroller.current?.clientHeight ?? 0);
  }
  // The header's height is the virtualizer's scroll margin. A change of it that comes with no change at the rows' edges moves every row,
  // which the virtualizer does not make up for: the list moves the view with them once they are drawn.
  const drawnHeader = useRef(headerPx);
  const headerShift = useRef(0);
  if (headerPx !== drawnHeader.current) {
    if (before !== null && sameEdges(before, shape)) headerShift.current += headerPx - drawnHeader.current;
    drawnHeader.current = headerPx;
  }
  const { getItemKey, estimateSize } = useMemo(
    () => ({
      getItemKey: (index: number) => shape.keys[index] ?? index,
      estimateSize: (index: number) => shape.sizes[index] ?? 40,
    }),
    [shape],
  );
  // The virtualizer follows a row added at the end only when it finds its view at the end, and it reads that from how far the
  // scrolling element can still scroll. A row that grew in an earlier drawing of the same frame has already stretched that, before the
  // frame's resize observers let the virtualizer measure the growth, so the virtualizer would count itself away from the end, leave
  // the new row below the view and from then on follow nothing. So before a drawing that changes the last row's key, the list checks
  // whether its view is at the end of the rows as measured, which growth not measured yet does not change, while the scrolling
  // element reads as away from it; if so, it shows the end itself once the drawing is done. Every other drawing is the virtualizer's.
  const lastKey = shape.keys[shape.keys.length - 1];
  const drawnLastKey = useRef<string | undefined>(undefined);
  const showEnd = useRef(false);
  const lastKeyChanges = drawnLastKey.current !== undefined && lastKey !== drawnLastKey.current;
  showEnd.current = controller.mode === "follow" && lastKeyChanges && earlier.current !== null && endHiddenByGrowth(earlier.current);
  // What the list adds to the virtualizer's placement: the room below the rows, and after each change it places, the view kept at the end
  // or on the row it holds.
  const hooks = useRef<PlacementHooks>({ minHeight: () => 0, placed: () => {} });
  // A row measured at a new size, or a scroll, moves the rows and the list's height in the page itself, and the list draws again only
  // when the rows it draws change (those in view and the overscan around them): a reply growing as it streams costs its own commit a
  // frame, where a drawing of the list for each measurement, each scroll to the end and each start and stop of scrolling nearly doubled
  // the commits (PERF-P2). The virtualizer counts its view as at the end, and so follows growth and rows added at the end, only while the
  // view follows the end.
  const place = opened;
  const virtualizer = useListVirtualizer(
    {
      count: rows.length,
      getScrollElement: () => scroller.current,
      getItemKey,
      estimateSize,
      overscan: 4,
      anchorTo: "end",
      followOnAppend: true,
      scrollEndThreshold: controller.mode === "follow" ? 1 : -1,
      scrollMargin: headerPx,
      initialOffset: () => {
        if (place.end) return 0;
        const index = shape.keys.indexOf(place.key);
        return index < 0 ? 0 : estimatedStart(shape, index, headerPx) + place.into;
      },
    },
    hooks,
  );
  earlier.current = virtualizer;

  // The view at the end of what the scrolling element holds, the virtualizer's own end too: it only ever moves the view down, so it never
  // pulls the view back from growth the virtualizer has not measured yet.
  const toEnd = (): void => {
    const element = scroller.current;
    if (!element) return;
    const end = element.scrollHeight - element.clientHeight;
    if (element.scrollTop < end - 1) element.scrollTop = end;
  };
  // The anchored row near the view's top, with the room below it that it needs: once the rows after it reach the view's bottom, the
  // view follows the end. It reads the rows as the virtualizer last took them, as the list's listeners call it between drawings. A row
  // that left the rows (a send the server refused, or whose submission failed or was lost before its turn) leaves nothing to hold: the
  // view follows the end again, and the room goes with the anchoring.
  const holdAnchor = (anchor: Anchor): void => {
    const element = scroller.current;
    if (!element) return;
    const index = checkedShape.current?.shape.keys.indexOf(anchor.key) ?? -1;
    if (index < 0) {
      controller.follow();
      return;
    }
    const item = virtualizer.measurementsCache[index];
    if (!item) return;
    const target = Math.max(0, item.start - anchor.gap);
    const rowsEnd = virtualizer.options.scrollMargin + virtualizer.getTotalSize();
    if (rowsEnd >= target + element.clientHeight) {
      controller.filled();
      return;
    }
    floor.current = target + element.clientHeight - virtualizer.options.scrollMargin;
    virtualizer.placeHeight();
    if (Math.abs(element.scrollTop - target) >= 1) element.scrollTop = target;
    controller.anchoredAt(element.scrollTop, element.clientHeight);
  };
  const holdReading = ({ key, share, ahead, until }: Reading): void => {
    const element = scroller.current, index = checkedShape.current?.shape.keys.indexOf(key) ?? -1, item = virtualizer.measurementsCache[index];
    if (!element || !item || performance.now() > until) {
      reading.current = null;
      return;
    }
    const target = item.start + share * item.size - ahead;
    if (Math.abs(element.scrollTop - target) >= 1) element.scrollTop = target;
  };
  // After each change the virtualizer places: the view kept at the end while it follows it, on its anchored row, or on what is being read.
  hooks.current = {
    minHeight: () => (controller.mode === "follow" ? 0 : floor.current),
    placed: () => {
      if (controller.mode === "follow") toEnd();
      else if (controller.mode === "anchored" && controller.anchor) holdAnchor(controller.anchor);
      else if (reading.current) holdReading(reading.current);
    },
  };
  // A change of whether the view follows the end: the virtualizer's own following, the scroller's mark, the room and the view. One that
  // comes while the list draws is carried out once the drawing is done.
  modeChanged.current = mode => {
    if (drawing.current) {
      modeWaits.current = true;
      return;
    }
    setEndThreshold(virtualizer, mode === "follow" ? 1 : -1);
    scroller.current?.setAttribute("data-tb-follow", mode === "follow" ? "true" : mode === "anchored" ? "anchored" : "false");
    const element = scroller.current;
    if (mode === "follow") {
      floor.current = 0;
      virtualizer.placeHeight();
      toEnd();
    } else if (mode === "free" && element) floor.current = Math.max(0, element.scrollTop + element.clientHeight - virtualizer.options.scrollMargin);
    else if (mode === "anchored" && controller.anchor) holdAnchor(controller.anchor);
    // Holding the row can end the anchoring at once, its row gone; that change was carried out and told on its own.
    if (controller.mode !== mode) return;
    latest.current.onFollow?.(mode);
  };

  const placeNow = (): ViewPlace => viewPlace(virtualizer, scroller.current, controller.mode, box()) ?? AT_END;
  useImperativeHandle(handle, () => ({
    scroller: () => scroller.current,
    scrollToIndex: index => {
      controller.release();
      virtualizer.scrollToIndex(index, { align: "start" });
    },
    scrollToEnd: () => {
      controller.follow();
      virtualizer.scrollToEnd();
    },
    drawNow: change => flushSync(change),
    estimates: () => {
      const held = checkedShape.current?.shape;
      return Object.fromEntries((held?.keys ?? []).map((key, index) => [key, held?.sizes[index] ?? 0]));
    },
    place: placeNow,
    mode: () => controller.mode,
  }));

  // The list opens at its end, as a conversation does, or at the place kept for it, the virtualizer having started there; the place is
  // put right once the rows around it are measured. The page is told how the view opened, and where the view was as the list goes.
  useLayoutEffect(() => {
    const element = scroller.current;
    element?.setAttribute("data-tb-follow", controller.mode === "follow" ? "true" : controller.mode === "anchored" ? "anchored" : "false");
    if (opened.end) virtualizer.scrollToEnd();
    else if (element) {
      const index = checkedShape.current?.shape.keys.indexOf(opened.key) ?? -1;
      const start = index < 0 ? undefined : virtualizer.measurementsCache[index]?.start;
      if (start !== undefined && Math.abs(element.scrollTop - (start + opened.into)) >= 1) element.scrollTop = start + opened.into;
      floor.current = Math.max(0, element.scrollTop + element.clientHeight - virtualizer.options.scrollMargin);
    }
    latest.current.onFollow?.(controller.mode);
    return () => latest.current.onLeave?.(placeNow());
    // Once, as the list mounts and goes: the view's later places are the person's.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [virtualizer]);

  // After every drawing, once the virtualizer has done its own part of it: the end the check above asked for, the view put back where it
  // was before the rows were estimated again or the header changed, the view kept at the end or on its anchored row, and the rows the
  // drawing added below a view that does not follow the end.
  const drawnShape = useRef<RowShape | null>(null);
  useLayoutEffect(() => {
    drawnLastKey.current = lastKey;
    if (modeWaits.current) {
      modeWaits.current = false;
      modeChanged.current(controller.mode);
    }
    const element = scroller.current;
    const shift = headerShift.current;
    headerShift.current = 0;
    const kept = reestimated.current;
    reestimated.current = null;
    const drawnBefore = drawnShape.current;
    drawnShape.current = shape;
    if (!element) return;
    // A view that follows the end is the virtualizer's to keep there as it measures what a drawing grew, and the list's own check above
    // covers a row added before that: the list does not move it here, which would follow growth before it is measured. Rows that come
    // above the last one (a step over the live tool line, a fold opened at the end) are the list's: measured as they are attached, at the
    // very height they were estimated at, they tell the virtualizer of no change, and the end would stay below the view by their height.
    if (controller.mode === "follow") {
      if (showEnd.current || kept?.end) {
        showEnd.current = false;
        virtualizer.scrollToEnd();
      } else if (drawnBefore !== null && drawnBefore !== shape) toEnd();
      return;
    }
    showEnd.current = false;
    if (controller.mode === "anchored" && controller.anchor) holdAnchor(controller.anchor);
    else if (kept && !kept.end) {
      const index = shape.keys.indexOf(kept.key);
      const start = index < 0 ? undefined : virtualizer.getOffsetForIndex(index, "start")?.[0];
      if (start !== undefined && Math.abs(start + kept.into - element.scrollTop) >= 1) virtualizer.scrollToOffset(start + kept.into);
    } else if (shift !== 0 && element.scrollTop >= virtualizer.options.scrollMargin - shift) element.scrollTop += shift;
    // The rows the drawing added that start below the view, which the page counts as new (CONV-SCROLL-02).
    if (controller.mode === "free" && drawnBefore && drawnBefore !== shape && latest.current.onAddedBelow) {
      const was = new Set(drawnBefore.keys);
      const bottom = element.scrollTop + element.clientHeight;
      const below = shape.keys.filter((key, index) => !was.has(key) && (virtualizer.measurementsCache[index]?.start ?? 0) >= bottom - 1);
      if (below.length > 0) latest.current.onAddedBelow(below);
    }
  });

  // The list's own size, and the person's moves. A view that follows the end stays at the end when the list changes size, where the
  // browser would keep its distance from the top instead and so leave the end below the view; one anchored keeps its row; any other
  // stays where it was on screen when the list's top edge moves (a notice above it, LAYOUT-NOTICES-01). Each new width goes to onWidth.
  // Each scroll tells the controller, before the virtualizer reads it (a capturing listener runs first on its element), so a scroll of the
  // person's stops following before the virtualizer would carry the view back to the end.
  useLayoutEffect(() => {
    const element = scroller.current;
    if (!element) return;
    let width = 0;
    let top = element.getBoundingClientRect().top;
    const resized = (): void => {
      const nextTop = element.getBoundingClientRect().top;
      const moved = nextTop - top;
      top = nextTop;
      if (controller.mode === "follow") {
        if (element.scrollHeight - element.clientHeight - element.scrollTop > 1) virtualizer.scrollToEnd();
      } else if (controller.mode === "anchored" && controller.anchor) holdAnchor(controller.anchor);
      else if (Math.abs(moved) >= 1) {
        floor.current = Math.max(floor.current, element.scrollTop + moved + element.clientHeight - virtualizer.options.scrollMargin);
        virtualizer.placeHeight();
        element.scrollTop += moved;
      }
      if (element.clientWidth > 0 && element.clientWidth !== width) {
        width = element.clientWidth;
        latest.current.onWidth?.(width);
      }
    };
    const scrolled = (): void => {
      const current = box();
      if (!current) return;
      controller.scrolled(current);
      if (controller.mode === "free") {
        // Scrolling up gives back the room below the view; scrolling down never grows it.
        const bottom = Math.max(0, current.scrollTop + current.clientHeight - virtualizer.options.scrollMargin);
        if (bottom < floor.current) {
          floor.current = bottom;
          virtualizer.placeHeight();
        }
      }
      latest.current.onView?.(current.scrollTop, current.clientHeight);
    };
    const wheeled = (event: WheelEvent): void => {
      reading.current = null;
      const current = box();
      if (current) controller.wheel(event.deltaY, current);
    };
    const keyed = (event: KeyboardEvent): void => {
      reading.current = null;
      const current = box();
      if (current) controller.key(event.key, event.shiftKey, keyTarget(event.target), current);
    };
    const held = (): void => {
      reading.current = null;
      controller.hold(true);
    };
    const released = (): void => controller.hold(false);
    resized();
    const observer = new ResizeObserver(resized);
    observer.observe(element);
    element.addEventListener("scroll", scrolled, { passive: true, capture: true });
    element.addEventListener("wheel", wheeled, { passive: true });
    element.addEventListener("keydown", keyed);
    element.addEventListener("pointerdown", held);
    element.addEventListener("touchstart", held, { passive: true });
    window.addEventListener("pointerup", released);
    window.addEventListener("pointercancel", released);
    window.addEventListener("touchend", released);
    window.addEventListener("touchcancel", released);
    return () => {
      observer.disconnect();
      element.removeEventListener("scroll", scrolled, { capture: true });
      element.removeEventListener("wheel", wheeled);
      element.removeEventListener("keydown", keyed);
      element.removeEventListener("pointerdown", held);
      element.removeEventListener("touchstart", held);
      window.removeEventListener("pointerup", released);
      window.removeEventListener("pointercancel", released);
      window.removeEventListener("touchend", released);
      window.removeEventListener("touchcancel", released);
    };
  }, [virtualizer, controller]);

  return (
    <div ref={scroller} className={className} data-tb={hook}>
      {headerPx > 0 && (
        <div data-tb-list-header="" style={{ height: headerPx }}>
          {header}
        </div>
      )}
      {/* The virtualizer gives this element its height and each row its place (virtualizer.ts), so neither is in their style. */}
      <div ref={virtualizer.containerRef} style={{ position: "relative" }}>
        {virtualizer.getVirtualItems().map(item => {
          const row = rows[item.index];
          return row !== undefined ? (
            <div key={item.key} ref={virtualizer.measureElement} data-index={item.index} style={{ position: "absolute", top: 0, left: 0, width: "100%" }}>
              <Row row={row} />
            </div>
          ) : null;
        })}
      </div>
    </div>
  );
}
