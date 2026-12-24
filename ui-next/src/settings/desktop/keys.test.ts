import assert from "node:assert/strict";
import test from "node:test";
import { acceleratorOf, keyOf, pictureKeyProblem, sameKey } from "./keys";

test("SETTINGS-DESKTOP-01: the key of a picture is stored as the desktop app writes one, and reads everywhere as the app's own do", () => {
  for (const [ours, theirs] of [["Mod+Shift+S", "CommandOrControl+Shift+S"], ["Mod+Alt+ArrowUp", "CommandOrControl+Alt+Up"], ["Cmd+Shift+P", "Super+Shift+P"], ["PrintScreen", "PrintScreen"], ["Shift+F9", "Shift+F9"], ["Alt+Space", "Alt+Space"]] as const) {
    assert.equal(acceleratorOf(ours, false), theirs);
    assert.equal(keyOf(theirs), ours);
  }
  assert.equal(acceleratorOf("Cmd+P", true), "Command+P");
  assert.deepEqual(["Control+Return", "cmdorctrl+esc"].map(keyOf), ["Ctrl+Enter", "Mod+Escape"], "as a person may have written them in the desktop's file");
});

test("SETTINGS-DESKTOP-01: a key that types or works in other programs is refused as the key of a picture", () => {
  const problem = { id: "settings.desktop.pictureKey.needsHeld" };
  assert.deepEqual(["S", "Shift+S", "Space", "Enter", "Shift+ArrowUp"].map(pictureKeyProblem), Array(5).fill(problem));
  assert.deepEqual(["Mod+S", "Alt+S", "Cmd+Shift+S", "Ctrl+Space", "F1", "F24", "PrintScreen", "Shift+PrintScreen"].map(pictureKeyProblem), Array(8).fill(null));
});

test("SETTINGS-DESKTOP-01 b: a command that has the picture's key is found by it, as commands came and as the person changed them", () => {
  const commands = (settings: object, key: string) => sameKey(settings as Readonly<Record<string, unknown>>, key).map(({ command }) => command);
  assert.deepEqual(commands({}, "CommandOrControl+Shift+S"), ["threadSettle"]);
  assert.deepEqual(commands({}, "CommandOrControl+Alt+S"), []);
  assert.deepEqual(commands({ keybindingRules: [{ command: "threadSettle", key: "Mod+Alt+S" }] }, "CommandOrControl+Shift+S"), []);
  assert.deepEqual(commands({ keybindingRules: [{ command: "threadSettle", key: "Mod+Alt+S" }] }, "Control+Alt+S").length, 1);
});
