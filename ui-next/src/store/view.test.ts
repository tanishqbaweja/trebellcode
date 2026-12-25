import assert from "node:assert/strict";
import test from "node:test";
import { AT_END } from "../list/place";
import { createTrebellStore, selectChoices, VIEW_THREADS } from "./store";

// The window's own view of the threads it showed (CONV-SCROLL-04): each thread's place and the folds the person opened or closed, kept
// for the 100 threads read last while the page is open.

test("CONV-SCROLL-04: a thread's place and its choices are its own, and a choice held already changes nothing", () => {
  const store = createTrebellStore();
  store.getState().choose("th-1", "line-a", true);
  store.getState().rememberPlace("th-1", { end: false, key: "row-7", into: 12 });
  store.getState().rememberPlace("th-2", AT_END);
  const state = store.getState();
  assert.deepEqual(selectChoices("th-1")(state), { "line-a": true });
  assert.deepEqual(selectChoices("th-2")(state), {}, "the other thread's choices are its own");
  assert.deepEqual(state.view.byThread["th-1"]?.place, { end: false, key: "row-7", into: 12 });
  assert.deepEqual(state.view.byThread["th-2"]?.place, AT_END);
  const view = state.view;
  store.getState().choose("th-1", "line-a", true);
  assert.equal(store.getState().view, view, "the same choice changes nothing");
  assert.equal(selectChoices("th-3")(state), selectChoices("th-4")(state), "a thread with no choices reads one object");
});

test("CONV-SCROLL-04 c: the window keeps the view of the 100 threads read last, and the one read longest ago goes with its place and its folds", () => {
  assert.equal(VIEW_THREADS, 100);
  const store = createTrebellStore();
  store.getState().choose("th-0", "line-a", true);
  store.getState().rememberPlace("th-0", { end: false, key: "row-7", into: 0 });
  for (let index = 1; index < VIEW_THREADS; index += 1) store.getState().readView(`th-${String(index)}`);
  assert.ok(store.getState().view.byThread["th-0"], "100 threads read: th-0 is kept");
  assert.equal(store.getState().view.order.length, VIEW_THREADS);
  // Reading th-0 again makes it the one read last, so the next thread drops th-1 instead.
  store.getState().readView("th-0");
  store.getState().readView("th-100");
  assert.ok(store.getState().view.byThread["th-0"]);
  assert.equal(store.getState().view.byThread["th-1"], undefined);
  // 100 more threads read: th-0 goes, its place and its folds with it.
  for (let index = 101; index <= 200; index += 1) store.getState().readView(`th-${String(index)}`);
  assert.equal(store.getState().view.byThread["th-0"], undefined);
  assert.deepEqual(selectChoices("th-0")(store.getState()), {});
  assert.equal(store.getState().view.order.length, VIEW_THREADS);
});

test("USAGE-TURNS-01 e: a way to one of a thread's turns is where it opens, and each way opens it anew with the folds the person left", () => {
  const store = createTrebellStore();
  store.getState().choose("th-1", "line-a", true);
  store.getState().openAtTurn("th-1", "tu-3");
  store.getState().openAtTurn("th-1", "tu-3");
  assert.deepEqual(store.getState().view.byThread["th-1"], { choices: { "line-a": true }, place: { end: false, key: null, into: 0, turnId: "tu-3" }, ways: 2 });
});
