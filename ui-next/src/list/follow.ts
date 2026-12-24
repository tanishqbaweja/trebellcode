// Whether the list's view follows its end (CONV-SCROLL-01), and the moves of the person's own that decide it. A view follows the end
// from the list's open: it stays at the end as rows grow and are added. Only the person stops it, by a move toward earlier rows: the
// wheel or the touchpad turned up, a key that scrolls up (Up, Page Up, Home, Shift+Space), the scrollbar pulled up or a selection dragged
// above the view, or a finger. Nothing else does: rows growing, a notice, the composer growing, the window resizing or a turn folding.
// Once the view is back at the end, by a move that did not go up, it follows again. A row can be anchored near the view's top instead,
// a message the person just sent (CONV-SCROLL-03): the view holds it there with room below it, which the rows after it fill, and follows
// the end once they reach the view's bottom. The list keeps one of these per view and carries out what it says (VirtualList.tsx).

/** following: the view follows the end; anchored: it holds a row near its top; free: the person reads earlier rows. */
export type FollowMode = "follow" | "anchored" | "free";

/** The view is at the end when it is within this many px of it, the classic's measure (THREAD_SCROLL_END_THRESHOLD). */
export const END_PX = 48;

/** What the controller reads of the list: its scroll position, its view's height and how tall its rows are, header included. */
export interface ScrollBox {
  readonly scrollTop: number;
  readonly clientHeight: number;
  readonly contentHeight: number;
}

/** How far the view's bottom is from the end of the rows: 0 or less at the end, or in the room below it. */
export const distanceFromEnd = (box: ScrollBox): number => box.contentHeight - box.clientHeight - box.scrollTop;

/** Whether the list holds more than its view, so a move can take the view anywhere. */
const scrollable = (box: ScrollBox): boolean => box.contentHeight > box.clientHeight + 1;

// Keys that scroll a view up, as the browser scrolls with the keyboard in it.
const UP_KEYS: ReadonlySet<string> = new Set(["ArrowUp", "PageUp", "Home"]);

/** A row anchored near the view's top, gap px below it. */
export interface Anchor {
  readonly key: string;
  readonly gap: number;
}

export class FollowController {
  #mode: FollowMode;
  #anchor: Anchor | null = null;
  // Where the list placed the view of an anchored row, and how tall the view was then.
  #placed: { readonly top: number; readonly view: number } | null = null;
  // A pointer or a finger is down on the list: a scroll up meanwhile is the person's, a drag of the scrollbar or of a selection.
  #held = false;
  #lastTop: number | null = null;
  readonly #changed: (mode: FollowMode) => void;

  constructor(mode: FollowMode, changed: (mode: FollowMode) => void) {
    this.#mode = mode;
    this.#changed = changed;
  }

  get mode(): FollowMode {
    return this.#mode;
  }

  get anchor(): Anchor | null {
    return this.#anchor;
  }

  /** The list placed the view of the anchored row at top. An anchored view goes nowhere by itself: away from there, the person took it. */
  anchoredAt(top: number, view: number): void {
    this.#placed = { top, view };
  }

  // Rows went up out of the anchored view. The room below holds it there, so they can be scrolled to however short all the rows are together.
  #above(): boolean {
    return this.#mode === "anchored" && this.#placed !== null && this.#placed.top > 0;
  }

  /**
   * The wheel or the touchpad turned: up stops following, when the list holds more than its view or holds rows above the anchored one. The
   * browser may have scrolled already when it tells of the wheel, so where the view is then says nothing of where it was.
   */
  wheel(deltaY: number, box: ScrollBox): void {
    if (deltaY < 0 && (scrollable(box) || this.#above())) this.release();
  }

  /**
   * A key pressed with the keyboard in the list: one that scrolls up stops following, when the view can still go up. A key typed into a
   * field, or Shift+Space on a control, which presses it, scrolls nothing.
   */
  key(key: string, shift: boolean, target: { readonly editable: boolean; readonly control: boolean }, box: ScrollBox): void {
    if (target.editable || box.scrollTop <= 0 || !(scrollable(box) || this.#above())) return;
    if (UP_KEYS.has(key) || (key === " " && shift && !target.control)) this.release();
  }

  /** A pointer or a finger down on the list, or up again. */
  hold(held: boolean): void {
    this.#held = held;
  }

  /**
   * The view scrolled. A view that follows the end and goes up away from it was moved by the person: the list itself only ever takes it
   * down to the end, and rows that get shorter under it (a fold pressed shut) leave it at the end. An anchored view sits in the room below
   * its rows, so it counts as moved by the person when it goes up while a pointer or a finger is down on it (the scrollbar pulled, a
   * selection dragged above the view, a finger), away from the end, or away from where the list placed it, unless the view's height
   * changed meanwhile, which can move it too. In the person's reading, a scroll that reaches the end without going up starts following
   * again.
   */
  scrolled(box: ScrollBox): void {
    const moved = this.#lastTop === null ? 0 : box.scrollTop - this.#lastTop;
    this.#lastTop = box.scrollTop;
    const distance = distanceFromEnd(box);
    const left = this.#mode === "anchored" && this.#placed !== null && this.#placed.view === box.clientHeight && box.scrollTop < this.#placed.top - 1;
    if (left || (moved < 0 && this.#mode !== "free" && (distance > 1 || (this.#held && this.#mode === "anchored")))) {
      this.release();
      return;
    }
    if (this.#mode === "free" && distance <= END_PX && moved >= 0) this.follow();
  }

  /** Stops following and anchoring: the person reads earlier rows. */
  release(): void {
    this.#set("free", null);
  }

  /** Follows the end: the list opened at it, the view came back to it, or the person asked to go to it. */
  follow(): void {
    this.#set("follow", null);
  }

  /** Holds a row near the view's top (CONV-SCROLL-03): only a view that follows the end, or holds another row, anchors one. */
  anchorRow(anchor: Anchor): boolean {
    if (this.#mode === "free") return false;
    this.#set("anchored", anchor);
    return true;
  }

  /** The rows after the anchored row reached the view's bottom: the view follows the end from then on. */
  filled(): void {
    if (this.#mode === "anchored") this.follow();
  }

  #set(mode: FollowMode, anchor: Anchor | null): void {
    const same = this.#mode === mode && this.#anchor?.key === anchor?.key && this.#anchor?.gap === anchor?.gap;
    this.#mode = mode;
    this.#anchor = anchor;
    if (same) return;
    this.#placed = null;
    this.#changed(mode);
  }
}
