import assert from "node:assert/strict";
import test from "node:test";
import { writeClipboardText } from "./clipboard";

// The classic window's clipboard helper (ui/src/clipboard.js) carried over with its tests (tests/clipboard.test.mjs).

test("clipboard helper uses the modern Clipboard API when available", async () => {
  let copied = "";
  const navigatorObj = {
    clipboard: {
      writeText: async (text: string) => {
        copied = text;
      },
    },
  };
  assert.equal(await writeClipboardText("hello", { navigatorObj, documentObj: null }), true);
  assert.equal(copied, "hello");
});

test("clipboard helper falls back to execCommand when Clipboard API is missing", async () => {
  let appended: unknown = null;
  let command = "";
  let removed = false;
  let selected = false;
  const input = {
    value: "",
    style: {},
    setAttribute() {},
    focus() {},
    select() {
      selected = true;
    },
    remove() {
      removed = true;
    },
  };
  const documentObj = {
    body: {
      appendChild(node: unknown) {
        appended = node;
      },
    },
    createElement(tag: string) {
      assert.equal(tag, "textarea");
      return input;
    },
    execCommand(value: string) {
      command = value;
      return true;
    },
  };
  assert.equal(await writeClipboardText("fallback", { navigatorObj: {}, documentObj }), true);
  assert.equal(appended, input);
  assert.equal(input.value, "fallback");
  assert.equal(command, "copy");
  assert.equal(selected, true);
  assert.equal(removed, true);
});

test("clipboard helper reports failure when no copy mechanism exists", async () => {
  assert.equal(await writeClipboardText("nope", { navigatorObj: {}, documentObj: null }), false);
  assert.equal(await writeClipboardText("", { navigatorObj: {}, documentObj: null }), false);
});

test("the execCommand fallback gives the keyboard back to the control that had it", async () => {
  const focused: unknown[][] = [];
  const owner = {
    isConnected: true,
    focus(options?: { preventScroll?: boolean }) {
      focused.push(["owner", options]);
    },
  };
  const input = {
    value: "",
    style: {},
    setAttribute() {},
    focus() {
      focused.push(["field"]);
    },
    select() {},
    remove() {},
  };
  const documentObj = { activeElement: owner, body: { appendChild() {} }, createElement: () => input, execCommand: () => false };
  assert.equal(await writeClipboardText("refused", { navigatorObj: {}, documentObj }), false);
  assert.deepEqual(focused, [["field"], ["owner", { preventScroll: true }]]);
  // A control that went away meanwhile is not focused.
  focused.length = 0;
  owner.isConnected = false;
  assert.equal(await writeClipboardText("refused", { navigatorObj: {}, documentObj }), false);
  assert.deepEqual(focused, [["field"]]);
});
