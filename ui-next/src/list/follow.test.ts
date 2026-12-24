import assert from "node:assert/strict";
import test from "node:test";
import { distanceFromEnd, END_PX, FollowController, type FollowMode, type ScrollBox } from "./follow";

// Whether the list's view follows its end (CONV-SCROLL-01, CONV-SCROLL-03): only the person's own moves toward earlier rows stop it, and
// coming back to the end, by a move that does not go up, starts it again; a row the person just sent is held near the view's top until
// the rows after it reach the view's bottom.

/** A list 5,000 px tall seen through a view of 800 px, scrolled to top. */
const box = (scrollTop: number, contentHeight = 5000, clientHeight = 800): ScrollBox => ({ scrollTop, clientHeight, contentHeight });
const END = 4200;
const FIELD = { editable: false, control: false } as const;

function controller(mode: FollowMode = "follow"): { follow: FollowController; changes: FollowMode[] } {
  const changes: FollowMode[] = [];
  const follow = new FollowController(mode, next => changes.push(next));
  // The view's place before the person's move: its first scroll gives the controller where it is.
  follow.scrolled(box(mode === "follow" ? END : 1000));
  return { follow, changes };
}

test("CONV-SCROLL-01: the view is at the end within 48 px of it, the classic's measure", () => {
  assert.equal(END_PX, 48);
  assert.equal(distanceFromEnd(box(END)), 0);
  assert.equal(distanceFromEnd(box(END - 48)), 48);
});

test("CONV-SCROLL-01 b: the wheel turned up stops following, even when the browser has already scrolled the view to the top; turned down it does not", () => {
  const { follow, changes } = controller();
  follow.wheel(120, box(END));
  assert.equal(follow.mode, "follow");
  follow.wheel(-200, box(0));
  assert.equal(follow.mode, "free");
  assert.deepEqual(changes, ["free"]);
  // A list that fits in its view cannot go anywhere: the wheel stops nothing.
  const short = controller();
  short.follow.wheel(-200, box(0, 600));
  assert.equal(short.follow.mode, "follow");
});

test("CONV-SCROLL-01: Up, Page Up, Home and Shift+Space stop following; a key typed into a field, Shift+Space on a control, or one at the top does not", () => {
  for (const key of ["ArrowUp", "PageUp", "Home"]) {
    const { follow } = controller();
    follow.key(key, false, FIELD, box(END));
    assert.equal(follow.mode, "free", key);
  }
  const space = controller();
  space.follow.key(" ", true, FIELD, box(END));
  assert.equal(space.follow.mode, "free", "Shift+Space");
  const typed = controller();
  typed.follow.key("ArrowUp", false, { editable: true, control: false }, box(END));
  typed.follow.key(" ", true, { editable: false, control: true }, box(END));
  typed.follow.key("ArrowDown", false, FIELD, box(END));
  typed.follow.key("ArrowUp", false, FIELD, box(0));
  assert.equal(typed.follow.mode, "follow");
});

test("CONV-SCROLL-01: a view that follows the end and goes up away from it was moved by the person (the scrollbar, a selection, a find), and stops following", () => {
  const { follow } = controller();
  follow.scrolled(box(END - 300));
  assert.equal(follow.mode, "free");
});

test("CONV-SCROLL-01: rows growing, shrinking under a view at the end (a fold pressed shut) or the view shrinking never stop following", () => {
  const { follow, changes } = controller();
  // The rows grew: the view is carried down to the end.
  follow.scrolled(box(END + 500, 5500));
  // A fold pressed shut at the end: the rows got shorter and the browser keeps the view at the end, which goes up with them, a pointer
  // still down on the line pressed.
  follow.hold(true);
  follow.scrolled(box(END - 200, 4800));
  follow.hold(false);
  // The view got shorter (the draft grew): the list keeps it at the end.
  follow.scrolled(box(4400, 4800, 400));
  assert.equal(follow.mode, "follow");
  assert.deepEqual(changes, []);
});

test("CONV-SCROLL-01 c: following stopped, a scroll down that reaches the end starts it again; a scroll up near the end does not", () => {
  const { follow, changes } = controller("free");
  follow.scrolled(box(END - 100));
  assert.equal(follow.mode, "free", "100 px from the end is not at it");
  follow.scrolled(box(END - 120));
  assert.equal(follow.mode, "free");
  follow.scrolled(box(END - 40));
  assert.equal(follow.mode, "follow", "within 48 px of the end, coming down");
  assert.deepEqual(changes, ["follow"]);
  // In the room under the rows after an anchored send, the wheel turned up stops it, and going on up toward the end from below it is not
  // coming back to it.
  const room = controller();
  room.follow.anchorRow({ key: "m", gap: 16 });
  room.follow.scrolled(box(END + 300));
  room.follow.wheel(-100, box(END + 300));
  room.follow.scrolled(box(END + 200));
  room.follow.scrolled(box(END + 100));
  assert.equal(room.follow.mode, "free");
});

test("CONV-SCROLL-03 d: with an anchored message whose earlier rows went above it, the wheel, a key or any other scroll up shows them, also when all the rows are shorter than the view; at the first message there is nothing above to go to", () => {
  // 600 px of rows in a view of 800 px: the message sits at the top, 380 px of rows above it and room below.
  const held = (top: number) => {
    const { follow } = controller();
    follow.anchorRow({ key: "m", gap: 16 });
    follow.anchoredAt(top, 800);
    follow.scrolled(box(top, 600));
    assert.equal(follow.mode, "anchored", "the list's own placing ends nothing");
    return follow;
  };
  const wheel = held(380);
  wheel.wheel(120, box(380, 600));
  assert.equal(wheel.mode, "anchored", "down there is only room");
  wheel.wheel(-120, box(380, 600));
  assert.equal(wheel.mode, "free");
  const key = held(380);
  key.key("PageUp", false, FIELD, box(380, 600));
  assert.equal(key.mode, "free");
  // A find in the page scrolls with neither.
  const found = held(380);
  found.scrolled(box(40, 600));
  assert.equal(found.mode, "free");
  // The view changed its height: where the browser put it meanwhile is not the person's, and the list places the row again.
  const resized = held(380);
  resized.scrolled(box(300, 600, 880));
  assert.equal(resized.mode, "anchored");
  const first = held(0);
  first.wheel(-120, box(0, 600));
  first.key("Home", false, FIELD, box(0, 600));
  assert.equal(first.mode, "anchored", "nothing is above the thread's first message");
});

test("CONV-SCROLL-03: a row is anchored only while the view follows the end; the rows after it reaching the view's bottom follow the end, and a move of the person's own ends it", () => {
  const free = controller("free");
  assert.equal(free.follow.anchorRow({ key: "m", gap: 16 }), false, "a send while the person reads earlier rows moves nothing");
  assert.equal(free.follow.mode, "free");
  const { follow, changes } = controller();
  assert.equal(follow.anchorRow({ key: "m", gap: 16 }), true);
  assert.equal(follow.mode, "anchored");
  assert.deepEqual(follow.anchor, { key: "m", gap: 16 });
  follow.filled();
  assert.equal(follow.mode, "follow");
  assert.equal(follow.anchor, null);
  follow.anchorRow({ key: "n", gap: 16 });
  // The view sits in the room below the rows: going up there with a pointer down on the scrollbar is the person's.
  follow.scrolled(box(END + 300));
  follow.hold(true);
  follow.scrolled(box(END + 250));
  assert.equal(follow.mode, "free");
  assert.deepEqual(changes, ["anchored", "follow", "anchored", "free"]);
  const wheel = controller();
  wheel.follow.anchorRow({ key: "m", gap: 16 });
  wheel.follow.wheel(-100, box(END));
  assert.equal(wheel.follow.mode, "free", "the wheel ends the anchoring");
});
