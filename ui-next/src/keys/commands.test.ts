import assert from "node:assert/strict";
import test from "node:test";
import { ruleRuns } from "../../../ui/src/keybindings.js";
import { commandOf, keyLabel, keyMatches, setCommandRules, startCommands, type KeyPress } from "./commands";

// The window's commands of the surfaces built so far (KEYS-TABLE-01) and how a key press finds its command (KEYS-MATCH-01).

const press = (key: string, patch: Partial<KeyPress> = {}): KeyPress => ({ key, code: `Key${key.toUpperCase()}`, ctrlKey: false, metaKey: false, shiftKey: false, altKey: false, ...patch });

test("COMPOSER-QUEUE-01: Ctrl+Shift+Enter means Send now in a running or held queue, never behind a dialog", () => {
  const key = press("Enter", { ctrlKey: true, shiftKey: true });
  assert.equal(commandOf(key, { threadOpen: true, queueHeld: true }), "steerQueued");
  assert.equal(commandOf(key, { threadOpen: true, running: true, textInputFocus: true }), "steerQueued");
  assert.equal(commandOf(key, { threadOpen: true, running: true, modalOpen: true }), null);
  assert.equal(commandOf(key, { threadOpen: true }), null);
});

test("PALETTE-OPEN-01: the palette follows the person's key, including the older search setting", () => {
  const ctrl = { ctrlKey: true };
  try {
    assert.equal(commandOf(press("k", ctrl)), "commandPalette");
    setCommandRules({ keyboardShortcuts: { search: "Ctrl+Alt+K" } });
    assert.equal(commandOf(press("k", ctrl)), null);
    assert.equal(commandOf(press("k", { ...ctrl, altKey: true }), { modalOpen: true }), "commandPalette");
  } finally {
    setCommandRules({});
  }
});

test("SIDEBAR-SEARCH-01: Search threads uses Mod+Shift+F outside dialogs", () => {
  const key = press("F", { metaKey: true, shiftKey: true });
  assert.equal(commandOf(key), "projectSearch");
  assert.equal(commandOf(key, { modalOpen: true }), null);
});

test("KEYS-MATCH-01: a press runs a key's command only with the key's modifiers exactly, and Mod is Ctrl or Cmd, never both", () => {
  assert.equal(keyMatches("Ctrl+B", press("b", { ctrlKey: true })), true);
  assert.equal(keyMatches("Ctrl+B", press("B", { ctrlKey: true })), true);
  assert.equal(keyMatches("Ctrl+B", press("b")), false);
  assert.equal(keyMatches("Ctrl+B", press("b", { ctrlKey: true, shiftKey: true })), false, "a modifier more");
  assert.equal(keyMatches("Ctrl+B", press("b", { metaKey: true })), false);
  assert.equal(keyMatches("Ctrl+N", press("т", { ctrlKey: true, code: "KeyN" })), true, "a layout that types another letter there");
  assert.equal(keyMatches("Mod+Alt+B", press("b", { ctrlKey: true, altKey: true })), true);
  assert.equal(keyMatches("Mod+Alt+B", press("b", { metaKey: true, altKey: true })), true);
  assert.equal(keyMatches("Mod+Alt+B", press("b", { ctrlKey: true, metaKey: true, altKey: true })), false, "Ctrl and Cmd both");
  assert.equal(keyMatches("Mod+Alt+B", press("b", { ctrlKey: true, shiftKey: true, altKey: true })), false);
  assert.equal(keyMatches("Hyper+B", press("b", { ctrlKey: true })), false, "a key that cannot be read runs nothing");
});

test("KEYS-TABLE-01: a key reads as the platform names it, ⌘ for Mod on macOS", () => {
  assert.equal(keyLabel("Ctrl+N", false), "Ctrl+N");
  assert.equal(keyLabel("Mod+Shift+F", false), "Ctrl+Shift+F");
  assert.equal(keyLabel("Mod+Shift+F", true), "⌘+Shift+F");
  assert.equal(keyLabel("Ctrl+b", true), "Ctrl+B");
});

test("KEYS-TABLE-01 d: Ctrl+N and Ctrl+B run their commands once however long the key is held, and stop the browser's own use of the key", () => {
  const listeners: ((event: KeyboardEvent) => void)[] = [];
  const target = {
    addEventListener: (_type: string, listener: (event: KeyboardEvent) => void) => listeners.push(listener),
    removeEventListener: () => listeners.splice(0),
  } as unknown as Window;
  const ran: string[] = [];
  const stop = startCommands({ newChat: () => ran.push("newChat"), sidebarToggle: () => ran.push("sidebarToggle") }, target);
  let prevented = 0;
  const key = (value: string, patch: Partial<KeyboardEvent> = {}) =>
    listeners[0]?.({ key: value, code: `Key${value.toUpperCase()}`, ctrlKey: true, metaKey: false, shiftKey: false, altKey: false, repeat: false, isComposing: false, defaultPrevented: false, preventDefault: () => (prevented += 1), ...patch } as unknown as KeyboardEvent);
  key("n");
  key("n", { repeat: true });
  key("n", { repeat: true });
  key("b");
  key("b", { isComposing: true });
  key("k");
  assert.deepEqual(ran, ["newChat", "sidebarToggle"]);
  assert.equal(prevented, 4, "the held repeats are the command's key too");
  stop();
  assert.equal(listeners.length, 0);
});

test("KEYS-TABLE-01, COMPOSER-MODEL-01: Mod+Shift+M runs modelPicker with Ctrl or Cmd, once while held, and the key of a command the window does not run goes on to the page", () => {
  assert.equal(keyLabel("Mod+Shift+M", false), "Ctrl+Shift+M");
  const listeners: ((event: KeyboardEvent) => void)[] = [];
  const target = { addEventListener: (_type: string, listener: (event: KeyboardEvent) => void) => listeners.push(listener), removeEventListener: () => {} } as unknown as Window;
  const ran: string[] = [];
  startCommands({ newChat: () => ran.push("newChat"), modelPicker: () => ran.push("modelPicker") }, target);
  const pressKey = (patch: Partial<KeyboardEvent>): boolean => {
    let prevented = false;
    listeners[0]?.({ key: "M", code: "KeyM", ctrlKey: true, metaKey: false, shiftKey: true, altKey: false, repeat: false, isComposing: false, defaultPrevented: false, preventDefault: () => (prevented = true), ...patch } as unknown as KeyboardEvent);
    return prevented;
  };
  assert.equal(pressKey({}), true);
  assert.equal(pressKey({ repeat: true }), true, "a held key's repeats are the command's key too");
  assert.equal(pressKey({ ctrlKey: false, metaKey: true }), true, "Cmd is Mod too");
  assert.equal(pressKey({ ctrlKey: true, metaKey: true }), false, "never Ctrl and Cmd both");
  assert.equal(pressKey({ shiftKey: false, key: "m" }), false, "Ctrl+M is no command's");
  assert.deepEqual(ran, ["modelPicker", "modelPicker"]);
  // The window runs no sidebarToggle here: Ctrl+B goes on to the page, as a key with no rule does.
  assert.equal(pressKey({ key: "b", code: "KeyB", shiftKey: false }), false);
  assert.deepEqual(ran, ["modelPicker", "modelPicker"]);
});

/** Starts the window's commands on a stand-in for the window and gives the way to press a key on it, with what ran and what was stopped. */
function commandWindow() {
  const listeners: ((event: KeyboardEvent) => void)[] = [];
  const target = { addEventListener: (_type: string, listener: (event: KeyboardEvent) => void) => listeners.push(listener), removeEventListener: () => {} } as unknown as Window;
  const ran: string[] = [];
  startCommands({ newChat: () => ran.push("newChat"), sidebarToggle: () => ran.push("sidebarToggle") }, target);
  const pressKey = (patch: Partial<KeyboardEvent>): { ran: string[]; prevented: boolean } => {
    ran.length = 0;
    let prevented = false;
    listeners[0]?.({ ctrlKey: true, metaKey: false, shiftKey: false, altKey: false, repeat: false, isComposing: false, defaultPrevented: false, preventDefault: () => (prevented = true), ...patch } as unknown as KeyboardEvent);
    return { ran: [...ran], prevented };
  };
  return { pressKey, listener: () => listeners[0] };
}

test("KEYS-MATCH-01: a Latin layout that puts its letters elsewhere runs the command of the letter typed, and the key's place counts only where no Latin letter is typed", () => {
  const { pressKey } = commandWindow();
  // Dvorak types b where a US keyboard has N, and x where it has B.
  assert.deepEqual(pressKey({ key: "b", code: "KeyN" }), { ran: ["sidebarToggle"], prevented: true }, "Dvorak Ctrl+B hides the sidebar");
  assert.deepEqual(pressKey({ key: "x", code: "KeyB" }), { ran: [], prevented: false }, "Dvorak Ctrl+X is the page's cut, untouched");
  // Colemak types k where a US keyboard has N.
  assert.deepEqual(pressKey({ key: "k", code: "KeyN" }), { ran: [], prevented: false }, "Colemak Ctrl+K runs no command");
  // A Cyrillic layout types no Latin letter: the key's place says which letter it is.
  assert.deepEqual(pressKey({ key: "т", code: "KeyN" }), { ran: ["newChat"], prevented: true }, "Cyrillic Ctrl+N starts a new thread");
  assert.deepEqual(pressKey({ key: "и", code: "KeyB" }), { ran: ["sidebarToggle"], prevented: true });
  assert.equal(keyMatches("Ctrl+N", press("b", { ctrlKey: true, code: "KeyN" })), false, "a Latin letter is matched by itself, never by its place");
});

test("PERF-P3, PRIN-KEYS-01: a key typed with no Ctrl, Cmd or Alt runs nothing and is never compared with the table", () => {
  const { pressKey, listener } = commandWindow();
  assert.deepEqual(pressKey({ key: "n", code: "KeyN", ctrlKey: false }), { ran: [], prevented: false });
  assert.deepEqual(pressKey({ key: "B", code: "KeyB", ctrlKey: false, shiftKey: true }), { ran: [], prevented: false });
  // The press says what it holds once, and its key and its place are not read: the table is not walked for it.
  const reads: string[] = [];
  const typed = new Proxy({ key: "n", code: "KeyN", ctrlKey: false, metaKey: false, shiftKey: false, altKey: false, repeat: false, isComposing: false, defaultPrevented: false, preventDefault: () => {} }, {
    get: (held, name) => {
      reads.push(String(name));
      return held[name as keyof typeof held];
    },
  });
  listener()?.(typed as unknown as KeyboardEvent);
  assert.equal(reads.includes("key") || reads.includes("code"), false, `the key typed was compared: ${reads.join(", ")}`);
  assert.deepEqual(reads.filter((name, index) => reads.indexOf(name) !== index), [], `a modifier was read again for each command: ${reads.join(", ")}`);
});

test("KEYS-MATCH-01: exact modifiers apply to the panel and the shifted bracket opens the next thread", () => {
  assert.equal(keyMatches("Mod+Shift+]", press("}", { ctrlKey: true, shiftKey: true })), true);
  assert.equal(keyMatches("Mod+Shift+[", press("{", { metaKey: true, shiftKey: true })), true);
  assert.equal(keyMatches("Mod+Shift+]", press("}", { ctrlKey: true, metaKey: true, shiftKey: true })), false);
});

test("KEYS-TABLE-01: a held Next follows focus into the composer, but a new press there is the field's", () => {
  const target = new EventTarget();
  let opens = 0;
  const stop = startCommands({ threadNext: () => { opens++; } }, target, () => ({ threadOpen: true, textInputFocus: opens > 0 }));
  const key = (type: "keydown" | "keyup", repeat = false) => target.dispatchEvent(Object.assign(new Event(type, { cancelable: true }), {
    ...press("}", { code: "BracketRight", ctrlKey: true, shiftKey: true }), repeat,
  }));
  key("keydown");
  assert.equal(opens, 1);
  key("keydown", true);
  key("keydown", true);
  assert.equal(opens, 3);
  key("keyup");
  assert.equal(key("keydown", true), true);
  assert.equal(key("keydown"), true);
  assert.equal(opens, 3);
  stop();
});

test("KEYS-MATCH-01, PERF-BUDGET-01: a rule the classic's checks refuse, for its key or its condition, runs nothing here either, whatever is pressed", () => {
  const refused = [["Ctlr+B", ""], ["Ctrl+Up", ""], ["Ctrl+", ""], ["Ctrl+Shift", ""], ["Shift+Control", ""], ["Mod+", ""], ["Hyper+B", ""], ["Ctrl+Del", ""], ["Ctrl+B", "!Always"], ["Ctrl+B", "threadOpen &&"], ["Ctrl+B", "(threadOpen"], ["Ctrl+B", "threadOpen = true"], ["Ctrl+B", "threadopen"], ["Ctrl+B", ")"]] as const;
  const names = ["b", "B", "ArrowUp", "Delete", "Shift", "Control", "Alt", "Meta", "+"], flags = ["ctrlKey", "metaKey", "shiftKey", "altKey"] as const;
  const presses = names.flatMap(name => Array.from({ length: 16 }, (_, bits) => press(name, Object.fromEntries(flags.map((flag, at) => [flag, Boolean(bits >> at & 1)])))));
  try {
    for (const [key, when] of refused) {
      assert.equal(ruleRuns({ key, when }), false, `the classic refuses ${key} ${when}`);
      setCommandRules({ keybindingRules: [{ command: "newChat", key, when }] });
      for (const each of presses) assert.notEqual(commandOf(each, { threadOpen: true }), "newChat", `${key} ${when} at ${JSON.stringify(each)}`);
    }
    for (const [key, when] of [["Ctrl+B", "threadOpen && !running"], ["Alt+ArrowUp", ""]] as const) {
      assert.equal(ruleRuns({ key, when }), true);
      setCommandRules({ keybindingRules: [{ command: "newChat", key, when }, { command: "sidebarToggle", key: "", when: "" }] });
      assert.ok(presses.some(each => commandOf(each, { threadOpen: true }) === "newChat"), key);
    }
  } finally {
    setCommandRules({});
  }
});
