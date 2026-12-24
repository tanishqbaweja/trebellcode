import assert from "node:assert/strict";
import test from "node:test";
import { KEYBINDING_COMMANDS, ruleRuns, shortcutProblem, whenProblem as classicWhenProblem } from "../../../../ui/src/keybindings.js";
import { commandOf, setCommandRules } from "../../keys/commands";
import { rulesOf } from "../../keys/rules";
import { t } from "../../strings/strings";
import { findSettings } from "../search";
import { SECTIONS } from "../sections";
import { isChanged, SETTINGS, type ValueSetting } from "../table";
import { valueWords } from "../value-words";
import { clashesOf } from "./clashes";
import { COMMANDS } from "./commands";
import { keyProblem, shortcutOf, whenProblem, type Pressed, type Problem } from "./problems";

// Shortcuts in Settings (SETTINGS-KEYS-01): what a key press is recorded as, what is refused and with which words, and which of several rules
// runs. The classic's own checks are the measure: a rule that runs in one UI runs in the other.
const press = (key: string, code: string, held: string = "", altGraph = false): Pressed => ({ key, code, ctrlKey: held.includes("c"), metaKey: held.includes("m"), altKey: held.includes("a"), shiftKey: held.includes("s"), getModifierState: name => name === "AltGraph" && altGraph });
const said = (problem: Problem | null): string => (problem ? t(problem.id, problem.values) : "");
const at = (command: string, key: string, when = "!modalOpen") => ({ command, key, when });

test("SETTINGS-KEYS-01: every command of the table stands once in the list, with a name of its own", () => {
  assert.deepEqual(COMMANDS.map(({ id }) => id).sort(), KEYBINDING_COMMANDS.map(({ id }: { readonly id: string }) => id).sort());
  const names = COMMANDS.map(({ name, number }) => t(name, number === undefined ? undefined : { number }));
  assert.equal(new Set(names).size, names.length);
});

test("SETTINGS-KEYS-01, KEYS-MATCH-01: a press is stored as the page sees it, with Ctrl as Mod, a letter by its place where no Latin one is typed, and runs what it was recorded for", () => {
  const recorded = (each: Pressed, mac = false) => shortcutOf(each, mac);
  assert.deepEqual([recorded(press("k", "KeyK", "c")), recorded(press("K", "KeyK", "cs")), recorded(press("F2", "F2")), recorded(press(" ", "Space", "ca")), recorded(press("л", "KeyK", "c")), recorded(press("ArrowUp", "ArrowUp", "a")), recorded(press("!", "Digit1", "cs"))],
    ["Mod+K", "Mod+Shift+K", "F2", "Mod+Alt+Space", "Mod+K", "Alt+ArrowUp", "Mod+Shift+!"]);
  assert.deepEqual([recorded(press("k", "KeyK", "m"), true), recorded(press("k", "KeyK", "c"), true), recorded(press("k", "KeyK", "m")), recorded(press("k", "KeyK", "cm"))], ["Mod+K", "Ctrl+K", "Cmd+K", "Ctrl+Cmd+K"]);
  for (const key of ["Control", "Shift", "AltGraph", "Dead", "Process"]) assert.equal(recorded(press(key, "")), null, key);
  for (const each of [press("K", "KeyK", "cs"), press("л", "KeyL", "ca"), press("F9", "F9", "s"), press("[", "BracketLeft", "c")]) {
    setCommandRules({ keybindingRules: [at("threadPin", recorded(each) as string, "")] });
    assert.equal(commandOf(each, {}, id => id === "threadPin"), "threadPin", each.key);
  }
  setCommandRules({});
});

test("SETTINGS-KEYS-01 c: a key typed with AltGr and the + key are refused by name", () => {
  assert.equal(said(shortcutOf(press("@", "KeyQ", "", true), false) as Problem), "This types “@” on your keyboard, so it cannot be a shortcut.");
  assert.equal(said(shortcutOf(press("+", "Equal", "cs"), false) as Problem), "The + key cannot be part of a shortcut.");
});

test("SETTINGS-KEYS-01 e and f, LEDGER-KEY-8: a shortcut or a condition that cannot work is refused with what would, and exactly those the classic UI refuses", () => {
  const keys: Readonly<Record<string, string>> = {
    "Ctrl+Up": "There is no key named “Up”. Use ArrowUp.", "Ctlr+B": "The key “Ctlr” is not one that is held. Use Ctrl, Alt, Shift or Mod.", "Ctrl+": "Add a key after Ctrl.", "Ctrl+Shift": "Add a key after Ctrl+Shift.",
    "Ctrl+Foo": "There is no key named “Foo”. Use a letter, a digit or a name such as F2, Enter or ArrowUp.", "Ctrl++": "The + key cannot be part of a shortcut.",
  };
  for (const [key, words] of Object.entries(keys)) assert.equal(said(keyProblem(key, false)), words, key);
  const conditions: Readonly<Record<string, string>> = {
    threadOpn: "There is no condition named “threadOpn”. Use threadOpen.", Always: "Leave the field empty to use the shortcut everywhere.", nothingLikeIt: "There is no condition named “nothingLikeIt”. The names stand below.",
    "threadOpen &&": "Add a name after “&&”.", "&& running": "Add a name before “&&”.", "(running": "Close the bracket with “)”.", "running)": "Remove the extra “)”.", "running threadOpen": "The name “threadOpen” is out of place. Join names with && or ||.",
    "running & threadOpen": "The sign “&” cannot be used here. Join names with &&, || and !.",
  };
  for (const [when, words] of Object.entries(conditions)) assert.equal(said(whenProblem(when)), words, when);
  for (const key of ["", "F2", "Ctrl+Alt+K", "mod+shift+[", "Ctrl+Space", "Shift", "Ctrl+Escape", "Ctrl+Del", "+", "Alt+é", ...Object.keys(keys)]) assert.equal(keyProblem(key, false) === null, shortcutProblem(key, false) === "", key);
  for (const when of ["", "running || !(modalOpen && desktop)", ...Object.keys(conditions)]) assert.equal(whenProblem(when) === null, classicWhenProblem(when) === "", when);
});

test("SETTINGS-KEYS-01 b and g, LEDGER-KEY-6, LEDGER-SET-25: a command runs on every key its rules give, an emptied one on none, and a saved rule that cannot be used on nothing", () => {
  const settings = { keybindingRules: [at("newChat", "Ctrl+N"), { command: "newChat", key: "F2" }, at("sidebarToggle", ""), at("commandPalette", "Ctrl+Up", "Always")], keyboardShortcuts: { threadPin: "F8", search: "Ctrl+J" } };
  setCommandRules(settings);
  const runs = (each: Pressed) => commandOf(each, { threadOpen: true });
  assert.deepEqual([runs(press("n", "KeyN", "c")), runs(press("F2", "F2")), runs(press("b", "KeyB", "c")), runs(press("ArrowUp", "ArrowUp", "c")), runs(press("F8", "F8"))], ["newChat", "newChat", null, null, "threadPin"]);
  // The rules as they were read, and the one the classic UI would run of them, agree on which can run at all.
  const rules = rulesOf(settings);
  assert.deepEqual(rules.filter(({ command }) => command === "newChat").map(({ key, when }) => [key, when]), [["Ctrl+N", "!modalOpen"], ["F2", "!modalOpen"]]);
  assert.deepEqual(rules.filter(rule => !ruleRuns(rule)).map(({ command }) => command), ["commandPalette"]);
  setCommandRules({});
});

test("SETTINGS-KEYS-01 d, LEDGER-KEY-1: a key another command takes over is told from both sides, and one of two keys of a command alone", () => {
  assert.equal(clashesOf(rulesOf({})).takenBy.size, 0, "the keys Trebell Code comes with do not clash");
  const rules = rulesOf({ keybindingRules: [at("newChat", "Mod+K"), at("newChat", "F2")] }), place = (command: string, key: string) => rules.findIndex(rule => rule.command === command && rule.key === key);
  const { takenBy, takes } = clashesOf(rules);
  assert.deepEqual([[...takenBy], [...takes]], [[[place("newChat", "Mod+K"), [place("commandPalette", "Ctrl+K")]]], [[place("commandPalette", "Ctrl+K"), [place("newChat", "Mod+K")]]]]);
});

test("SETTINGS-SEARCH-01, SETTINGS-CHANGED-01: a command is found by its name and by its keys, counts as changed once its keys are not how they came, and Put back takes its rules away alone", () => {
  const settings = { keybindingRules: [{ command: "fromLater", key: "F7", when: "" }, at("threadSettle", "Ctrl+Alt+J", "threadOpen && !terminalFocus && !modalOpen")] };
  const found = (words: string) => findSettings(words, SETTINGS, SECTIONS, settings).map(({ id }) => id);
  assert.equal(found("pin or unpin")[0], "shortcuts.threadPin");
  assert.ok(found("ctrl alt j").includes("shortcuts.threadSettle"));
  assert.ok(!found("ctrl shift s").includes("shortcuts.threadSettle"));
  const settle = SETTINGS.find(({ id }) => id === "shortcuts.threadSettle") as ValueSetting;
  assert.deepEqual([isChanged(settle, settings), isChanged(settle, {}), valueWords(settle, settle.read(settings), settings), valueWords(settle, settle.came, settings)], [true, false, "Ctrl+Alt+J", "Ctrl+Shift+S"]);
  const back = settle.change(settle.came);
  assert.deepEqual((typeof back === "function" ? back : () => back)(settings), { keybindingRules: [settings.keybindingRules[0]], keyboardShortcuts: {}, shortcutPatch: { command: "threadSettle", rules: null } });
});
