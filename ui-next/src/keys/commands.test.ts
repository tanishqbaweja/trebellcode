import assert from "node:assert/strict";
import test from "node:test";
import { keyLabel, keyMatches, startCommands, type KeyPress } from "./commands";

// The window's commands of the surfaces built so far (KEYS-TABLE-01) and how a key press finds its command (KEYS-MATCH-01).

const press = (key: string, patch: Partial<KeyPress> = {}): KeyPress => ({ key, code: `Key${key.toUpperCase()}`, ctrlKey: false, metaKey: false, shiftKey: false, altKey: false, ...patch });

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
