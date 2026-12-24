import assert from "node:assert/strict";
import test, { type TestContext } from "node:test";
import { removal } from "../../app/undo";
import type { ColourTheme } from "../../appearance/colours";
import { themesOf } from "../../appearance/look";
import { SETTINGS, isChanged, type ValueSetting } from "../table";
import { valueWords } from "../value-words";
import { settingsValues, type Settings } from "../values";
import { answer, bringIn, brought } from "./bring";
import { addFrom, addThemes, librarySearch, renewAll, renewFrom, searchLibrary } from "./open-vsx";
import { deleteTheme, keepTheme, ownThemes, showTheme } from "./own";
import { movedColours } from "./roles";
import { themeGroups } from "./themes";

// The person's themes as Settings keeps them (SETTINGS-LOOK-01, SETTINGS-THEMES-01, SETTINGS-LIBRARY-01). The server here keeps what it is sent
// and answers with all of its settings, as Trebell Code's does.
interface Server {
  settings: Record<string, unknown>;
  readonly posts: Record<string, unknown>[];
  /** What it says is wrong with the next change, or null. */
  refuses: string | null;
  readonly library: Record<string, unknown>;
}
function server(t: TestContext, settings: Record<string, unknown> = {}): Server {
  const held: Server = { settings, posts: [], refuses: null, library: {} };
  const answers = (body: unknown, status = 200): Response => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
  t.mock.method(globalThis, "fetch", async (url: string, init?: { readonly body?: string }) => {
    if (String(url).startsWith("/api/themes/library")) {
      const at = init?.body === undefined ? new URL(url, "http://here").searchParams.get("q")! + "@" + new URL(url, "http://here").searchParams.get("from")! : (JSON.parse(init.body) as { id: string }).id;
      return at in held.library ? answers(held.library[at]) : answers({ error: "The library did not answer in time.", code: "away" }, 502);
    }
    const patch = JSON.parse(init!.body!) as Record<string, unknown>;
    held.posts.push(patch);
    if (held.refuses !== null) return answers({ error: held.refuses }, 500);
    const { nextUi, ...rest } = patch as { nextUi?: Record<string, unknown> }, next = { ...(held.settings["nextUi"] as object | undefined), ...nextUi };
    held.settings = { ...held.settings, ...rest, nextUi: Object.fromEntries(Object.entries(next).filter(([, value]) => value !== null)) };
    return answers(held.settings);
  });
  settingsValues.reading()(settings);
  t.after(() => settingsValues.reading()({}));
  return held;
}
const theme = (id: string, name: string, more: Partial<ColourTheme> = {}): ColourTheme => ({ id, name, appearance: "dark", canvas: "#1d2021", ...more });
const names = (settings: Settings = settingsValues.store.getState().shown ?? {}): readonly string[] => themesOf(settings["customThemes"]).map(({ name }) => name);
const settle = async (): Promise<void> => { do await new Promise(resolve => setTimeout(resolve)); while (Object.keys(settingsValues.store.getState().saving).length > 0); };
const setting = (id: string): ValueSetting => SETTINGS.find(each => each.id === id) as ValueSetting;

test("SETTINGS-LOOK-01 b, LEDGER-SET-27: a mode's theme counts as changed once the person picked one, and Put back names what the classic UI shows on this computer", () => {
  const [dark, light] = [setting("look.dark"), setting("look.light")], classic = { appearance: "midnight" };
  assert.deepEqual([isChanged(dark, classic), valueWords(dark, dark.came, classic), valueWords(light, light.came, classic), valueWords(dark, dark.came, {})], [false, "Midnight", "Cool grey", "Trebell"]);
  const change = dark.change("black"), patch = (typeof change === "function" ? change : () => change)({ nextUi: { themes: { light: "black" }, clock: "24h" } });
  assert.deepEqual(patch, { nextUi: { themes: { light: "black", dark: "black" } } });
  assert.equal(isChanged(dark, { ...classic, ...patch }), true);
  const back = dark.change(dark.came);
  assert.deepEqual((typeof back === "function" ? back : () => back)({ nextUi: { themes: { dark: "black" } } }), { nextUi: { themes: null } });
  assert.equal(valueWords(dark, "a", { customThemes: [theme("a", "Evening")] }), "Evening");
});

test("SETTINGS-LOOK-01: a mode's picker offers Trebell Code's own first, then the person's and the folder's, and those made for the other mode last", () => {
  const settings = { customThemes: [theme("d", "Dusk"), theme("n", "Noon", { appearance: "light", canvas: "#ffffff" })] }, folder = [theme("evening", "Evening"), theme("day", "Day", { appearance: "light", canvas: "#fafafa" })];
  const listed = (mode: "dark" | "light") => themeGroups(mode, settings, folder).map(({ heading, choices }) => [heading, ...choices.map(({ id, name }) => `${id} ${name}`)]);
  assert.deepEqual(listed("dark"), [[null, "trebell Trebell", "midnight Midnight", "black Black"], ["settings.look.group.yours", "d Dusk"], ["settings.look.group.folder", "folder:evening Evening"], ["settings.look.madeForLight", "n Noon", "folder:day Day"]]);
  assert.deepEqual(listed("light").map(([heading, ...choices]) => [heading, choices.length]), [[null, 3], ["settings.look.group.yours", 1], ["settings.look.group.folder", 1], ["settings.look.madeForDark", 2]]);
});

test("SETTINGS-THEMES-01 h, LEDGER-SET-20: a theme that was deleted in use comes back to its place, what was picked or added meanwhile stays, and an Undo that fails says so", async t => {
  const held = server(t, { customThemes: [theme("a", "Afternoon"), theme("b", "Evening"), theme("c", "Night")], nextUi: { themes: { dark: "b" } } });
  deleteTheme(ownThemes()[1]!);
  assert.deepEqual([names(), removal.getState().last?.words], [["Afternoon", "Night"], "Theme “Evening” deleted"]);
  await settle();
  assert.deepEqual(held.posts, [{ customThemes: [theme("a", "Afternoon"), theme("c", "Night")] }], "the pick is left as it is, so it counts again with the theme");
  settingsValues.save("look.dark", { nextUi: { themes: { dark: "black" } } }, "settings.look.dark");
  keepTheme(theme("d", "Dawn"));
  removal.getState().last!.undo();
  await settle();
  assert.deepEqual([names(held.settings), (held.settings["nextUi"] as { themes: unknown }).themes], [["Afternoon", "Evening", "Night", "Dawn"], { dark: "black" }]);
  deleteTheme(ownThemes()[1]!);
  await settle();
  held.refuses = "The disk is full";
  removal.getState().last!.undo();
  await settle();
  const failed = settingsValues.store.getState().failed["look.own"]!;
  assert.deepEqual([failed.fails, failed.reason, names()], [{ id: "settings.look.own.undoFailed", values: { theme: "Evening" } }, "The disk is full", ["Afternoon", "Night", "Dawn"]]);
  held.refuses = null;
  settingsValues.retry("look.own");
  await settle();
  assert.deepEqual(names(), ["Afternoon", "Evening", "Night", "Dawn"]);
  removal.setState({ last: null });
});

test("SETTINGS-THEMES-01 d and e: each file says how it went, one whose name is taken asks once, and Renew it keeps the theme in use where Keep both numbers the other", async t => {
  const held = server(t, { customThemes: [theme("a", "Evening")], nextUi: { themes: { dark: "a" } } });
  const file = (name: string, text: string): File => new File([text], name);
  await bringIn([
    file("Dusk.json", '// made for an editor\n{"name":"Dusk","include":"./base.json","colors":{"editor.background":"#101820","sideBar.background":"#0c1218",},"tokenColors":[{"scope":"comment","settings":{"foreground":"#667788"}}]}'),
    file("Big.json", "x".repeat(2 * 1024 * 1024)), file("notes.txt", "nothing"), file("Plain.json", '{"name":"Plain","colors":{}}'),
  ]);
  const lines = () => brought.getState().lines.map(({ file: name, state, why, theme: its, missing }) => [name, state, why ?? its?.name ?? null, missing ?? null]);
  assert.deepEqual(lines(), [["Dusk.json", "done", "Dusk", "./base.json"], ["Big.json", "refused", "too-large", null], ["notes.txt", "refused", "not-json", null], ["Plain.json", "refused", "no-background", null]]);
  const dusk = ownThemes()[1]!;
  assert.deepEqual([names(), dusk.roles, dusk.code, (held.settings["nextUi"] as { themes: unknown }).themes], [["Evening", "Dusk"], { sidebar: "#0c1218" }, { comment: "#667788" }, { dark: "a" }]);
  const evening = (canvas: string) => file("evening.json", `{"name":"evening","canvas":"${canvas}"}`);
  await bringIn([evening("#000011"), evening("#000022")]);
  assert.deepEqual(lines().map(([, state]) => state), ["asks", "asks"], "nothing is kept while they ask");
  assert.deepEqual(names(), ["Evening", "Dusk"]);
  const [first, second] = brought.getState().lines;
  await answer(first!.key, "renew", false);
  assert.deepEqual([ownThemes()[0]!.id, ownThemes()[0]!.canvas, names().length], ["a", "#000011", 2]);
  await answer(second!.key, "both", true);
  assert.deepEqual([names(), ownThemes()[2]!.canvas], [["evening", "Dusk", "evening 2"], "#000022"]);
  await bringIn([evening("#000033"), evening("#000044")]);
  await answer(brought.getState().lines[0]!.key, "skip", true);
  assert.deepEqual([names().length, brought.getState().lines], [3, []]);
});

test("SETTINGS-LIBRARY-01 b and d: a package of several themes says so before any is kept, one that was renewed keeps its id and its place, and one the person changed asks first", async t => {
  const held = server(t), from = (version: string) => ({ library: "open-vsx", id: "maker.pack", version, licence: "MIT" });
  const pack = (version: string, canvas: string) => ({ themes: [theme("maker.pack.1", "Pack Dark", { canvas, from: from(version) }), theme("maker.pack.2", "Pack Light", { appearance: "light", canvas: "#fafafa", from: from(version) })] });
  held.library["maker.pack"] = pack("1.3.0", "#101010");
  held.library["maker.one"] = { themes: [theme("maker.one.1", "Pack Dark", { from: { ...from("1.0.0"), id: "maker.one" } })] };
  await addFrom("maker.pack");
  const several = librarySearch.getState().doing["maker.pack"];
  assert.ok(several?.kind === "several" && several.themes.length === 2 && names().length === 0);
  addThemes("maker.pack", several.themes);
  await settle();
  await addFrom("maker.one");
  await settle();
  assert.deepEqual([names(), themeGroups("light", settingsValues.store.getState().shown!, [])[1]!.choices.map(({ name }) => name)], [["Pack Dark", "Pack Light", "Pack Dark 2"], ["Pack Light"]]);
  const dark = ownThemes()[0]!;
  showTheme(dark);
  held.library["maker.pack"] = pack("1.4.0", "#202020");
  await renewFrom("maker.pack");
  await settle();
  const renewed = ownThemes()[0]!;
  assert.deepEqual([renewed.id, renewed.canvas, renewed.from?.version, (held.settings["nextUi"] as { themes: unknown }).themes], [dark.id, "#202020", "1.4.0", { dark: dark.id }]);
  keepTheme({ ...renewed, canvas: "#303030", from: { ...renewed.from!, edited: true } });
  await settle();
  held.library["maker.pack"] = pack("1.5.0", "#404040");
  await renewFrom("maker.pack");
  const asks = librarySearch.getState().doing["maker.pack"];
  assert.ok(asks?.kind === "asks" && asks.edited.length === 1 && ownThemes()[0]!.canvas === "#303030");
  renewAll("maker.pack", asks.fetched, true);
  await settle();
  const all = ownThemes();
  assert.deepEqual([all[0]!.canvas, all[0]!.from, all[1]!.from?.version, all.at(-1)!.name, all.at(-1)!.canvas], ["#303030", undefined, "1.5.0", "Pack Dark 3", "#404040"]);
});

test("SETTINGS-LIBRARY-01 c: a search the library does not answer says why and keeps what was found, and its next page comes after the last without a theme twice", async t => {
  const held = server(t), item = (id: string) => ({ id, name: id, by: "maker", about: "", downloads: 1, licence: null, version: "1.0.0" });
  held.library["@0"] = { themes: [item("a.a"), item("a.b")], total: 4, next: 24 };
  held.library["@24"] = { themes: [item("a.b"), item("a.c")], total: 4, next: null };
  await searchLibrary("");
  await searchLibrary("", true);
  assert.deepEqual([librarySearch.getState().found?.themes.map(({ id }) => id), librarySearch.getState().found?.next], [["a.a", "a.b", "a.c"], null]);
  await searchLibrary("dusk");
  assert.deepEqual([librarySearch.getState().failed, librarySearch.getState().found?.themes.length], ["The library did not answer in time.", 3]);
});

test("SETTINGS-THEMES-01: a colour a theme names that shows as another one is told, and one that is worked out is not", () => {
  const own = { canvas: "#131312", text: "#ECEBE6", "text-2": "#B8B6AD", "text-3": "#8D8B83", accent: "#5FBF85", needs: "#E3A23B", fail: "#E5675A", add: "#5FBF85", del: "#E5675A", "term-blue": "#7DA7D9", "term-magenta": "#D48BA6", "term-cyan": "#5FB4B8" };
  const moved = movedColours(theme("a", "Evening", { accent: "#202080", colors: { foreground: "#ECEBE6" }, roles: { "text-3": "#a5a39b" } }), "dark", own);
  assert.deepEqual(Object.keys(moved), ["accent"]);
  assert.match(moved["accent"]!, /^#[0-9a-f]{6}$/);
});
