import assert from "node:assert/strict";
import test from "node:test";
import { clampSize, DEFAULT_SIZES, keyedWidth, normalizeSizes, pulledWidth, pullHides, sidebarColumn, sidebarMaximum, widthToStore, windowSize } from "./sizes";

// The sidebar's sizes (LAYOUT-SIZE-01, LAYOUT-RESIZE-01) and its column in a narrow window (LAYOUT-NARROW-01), as the classic keeps them
// (ui/src/layout-preferences.js, ui/src/App.jsx near :1827).

test("LAYOUT-SIZE-01 a, b, d: nothing stored is the defaults; a width over 420 is 420, one that is not a number takes its default", () => {
  assert.deepEqual(normalizeSizes(null), DEFAULT_SIZES);
  assert.deepEqual(DEFAULT_SIZES, { sidebarWidth: 264, rightPanelWidth: 440, terminalHeight: 330 });
  assert.equal(normalizeSizes({ sidebarWidth: 500 }).sidebarWidth, 420);
  assert.equal(normalizeSizes({ sidebarWidth: "wide" }).sidebarWidth, 264);
  assert.equal(normalizeSizes({ sidebarWidth: 100, rightPanelWidth: 9000, terminalHeight: "330" }).sidebarWidth, 210);
  assert.equal(normalizeSizes({ rightPanelWidth: 9000 }).rightPanelWidth, 820);
  assert.equal(normalizeSizes({ terminalHeight: "330" }).terminalHeight, 330);
  assert.equal(clampSize("sidebarWidth", 303.6), 304);
  assert.equal(clampSize("sidebarWidth", Number.NaN), 264);
});

test("LAYOUT-SIZE-01: the sidebar is never wider than the window less 620 px, never under 210 px, and shows smaller in a small window", () => {
  assert.equal(sidebarMaximum(1600), 420);
  assert.equal(sidebarMaximum(1000), 380);
  assert.equal(sidebarMaximum(700), 210);
  assert.deepEqual(sidebarColumn(1600, 420), { width: 420, handle: true });
  assert.deepEqual(sidebarColumn(1180, 420), { width: 420, handle: true }, "1180 less 620 is 560, so 420 fits");
  assert.deepEqual(sidebarColumn(1121, 264), { width: 264, handle: true });
});

test("LAYOUT-NARROW-01 h, LAYOUT-RESIZE-01 e: the narrow-window rules hold at their own widths, and there the sidebar has no handle", () => {
  assert.equal(windowSize(1121), "wide");
  assert.equal(windowSize(1120), "medium");
  assert.equal(windowSize(901), "medium");
  assert.equal(windowSize(900), "narrow");
  assert.equal(windowSize(820), "narrow");
  assert.equal(windowSize(819), "smallest");
  assert.deepEqual(sidebarColumn(1120, 300), { width: 224, handle: false });
  assert.deepEqual(sidebarColumn(1000, 300), { width: 224, handle: false });
  assert.deepEqual(sidebarColumn(900, 300), { width: 196, handle: false });
  assert.deepEqual(sidebarColumn(820, 300), { width: 196, handle: false });
});

test("LAYOUT-RESIZE-01 b: the arrow keys move the handle 16 px, 64 px with Shift, Home and End take it to its smallest and largest", () => {
  assert.equal(keyedWidth("ArrowRight", false, 264, 1600), 280);
  assert.equal(keyedWidth("ArrowRight", true, 280, 1600), 344);
  assert.equal(keyedWidth("ArrowLeft", false, 264, 1600), 248);
  assert.equal(keyedWidth("ArrowLeft", true, 220, 1600), 210, "never under its smallest");
  assert.equal(keyedWidth("ArrowRight", true, 400, 1600), 420, "never over its largest");
  assert.equal(keyedWidth("Home", false, 300, 1600), 210);
  assert.equal(keyedWidth("End", false, 300, 1600), 420);
  assert.equal(keyedWidth("End", false, 300, 1000), 380, "the largest the window allows");
  assert.equal(keyedWidth("Enter", false, 300, 1600), null);
});

test("LAYOUT-RESIZE-01 a, d: a pull moves the edge within the limits, and let go past half the smallest width it hides the sidebar", () => {
  assert.equal(pulledWidth(264, 40, 1600), 304);
  assert.equal(pulledWidth(264, 400, 1600), 420);
  assert.equal(pulledWidth(264, -200, 1600), 210);
  assert.equal(pullHides(90), true, "90 px from the sidebar's left edge is past half of 210");
  assert.equal(pullHides(104), true);
  assert.equal(pullHides(105), false);
  assert.equal(pullHides(210), false);
});

test("LAYOUT-SIZE-01: a key or a pull that leaves the sidebar at the width it shows keeps the stored width, for a larger window", () => {
  assert.equal(widthToStore(380, 380, 420), 420);
  assert.equal(widthToStore(364, 380, 420), 364);
});
