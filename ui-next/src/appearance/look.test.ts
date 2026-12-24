import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { contrast, inkOn, luminance, mix, themeColours, withContrast, type ColourTheme, type Mode, type Tokens } from "./colours";
import { classicPick, OWN_THEMES, ownTheme, pickOf, themeFor, themesOf, tokensOf, typeTokens, unreadable, workOut, type Settings } from "./look";

// The person's look, worked out from the settings (SETTINGS-LOOK-01, SETTINGS-TYPE-01). The look's own values are read from the tokens file, as
// the page reads them.
const css = readFileSync(new URL("../theme/tokens.css", import.meta.url), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
const block = (selector: string): Tokens => {
  const from = css.indexOf("{", css.indexOf(selector)) + 1, values: Record<string, string> = {};
  for (const [, name, value] of css.slice(from, css.indexOf("}", from)).matchAll(/--([\w-]+):\s*([^;]+);/g)) values[name!] = value!.trim();
  // The page has one token's value where another names it.
  for (const [name, value] of Object.entries(values)) values[name] = value.replace(/^var\(--([\w-]+)\)$/, (whole, other: string) => values[other] ?? whole);
  return values;
};
const shared = block(":root,\n[data-tb-own]");
const OWN: Readonly<Record<Mode, Tokens>> = { dark: { ...shared, ...block(':root,\n[data-theme="dark"]') }, light: { ...shared, ...block('[data-theme="light"]') } };
const MODES = ["dark", "light"] as const;
const theme = (canvas: string, more: Partial<ColourTheme> = {}): ColourTheme => ({ id: "t", name: "T", appearance: luminance(canvas) > 0.42 ? "light" : "dark", canvas, ...more });
const hsl = (hue: number, saturation: number, lightness: number): string => {
  const part = (at: number): string => {
    const k = (at + hue / 30) % 12, a = saturation * Math.min(lightness, 1 - lightness);
    return Math.round(255 * (lightness - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)))).toString(16).padStart(2, "0");
  };
  return `#${part(0)}${part(8)}${part(4)}`;
};

test("SETTINGS-LOOK-01 d, LEDGER-SET-45: text reads in every theme, in both modes and at every contrast, whatever background and accent it names", () => {
  let looked = 0;
  for (let hue = 0; hue < 360; hue += 9) {
    const pair = theme(hsl(hue, 0.6, hue % 27 === 0 ? 0.92 : hue % 18 === 0 ? 0.5 : 0.12), { accent: hsl((hue + 140) % 360, 0.8, 0.5), colors: { foreground: hsl(hue, 0.3, 0.5), error: "#ff0000", warning: "#808080" }, roles: { sidebar: "#777777", card: hsl(hue, 0.5, 0.6), raised: "#888888", "text-3": "#777777" } });
    for (const mode of MODES) for (const strength of [0, 50, 100]) {
      assert.deepEqual(unreadable(withContrast(themeColours(pair, mode, OWN[mode]), strength, mode)), [], `${pair.canvas} in ${mode} at ${String(strength)}`);
      looked++;
    }
  }
  assert.equal(looked, 240);
  for (const mode of MODES) for (const id of OWN_THEMES) for (const strength of [0, 50, 100]) {
    const own = ownTheme(id, mode);
    assert.deepEqual(unreadable(withContrast(own ? themeColours(own, mode, OWN[mode]) : OWN[mode], strength, mode)), [], `${id} in ${mode} at ${String(strength)}`);
  }
});

test("SETTINGS-LOOK-01 c: a theme shown in the mode it was not made for gets a background of that mode, and one shown in its own keeps the colours it names", () => {
  const light = theme("#f4f1e8", { colors: { foreground: "#5a6b7c" }, roles: { sidebar: "#dedbd2", border: "#c0bdb4" } });
  const turned = themeColours(light, "dark", OWN.dark);
  assert.ok(luminance(turned["canvas"]!) <= 0.0201 && contrast(turned["text"]!, turned["canvas"]!) >= 7);
  assert.notEqual(turned["sidebar"], "#dedbd2");
  const own = themeColours(light, "light", OWN.light);
  assert.deepEqual([own["canvas"], own["sidebar"], own["border"], own["card"]], ["#f4f1e8", "#dedbd2", "#c0bdb4", "#ffffff"]);
  assert.equal(themeColours(theme("#102030"), "light", OWN.light)["canvas"], mix("#102030", "#ffffff", 0.9));
  // What a theme does not name is worked out from its background and its text, and its accent and states are the look's where it names none.
  const plain = themeColours(theme("#000000", { colors: { foreground: "#ffffff" } }), "dark", OWN.dark);
  assert.deepEqual([plain["border"], plain["raised"], plain["accent"]?.toLowerCase(), plain["primary-fg"], plain["accent-soft"]], ["#1c1c1c", "#141414", "#5fbf85", "#000000", "rgba(95, 191, 133, 0.14)"]);
  assert.deepEqual([inkOn("#ffff00"), inkOn("#123456")], ["#000000", "#ffffff"]);
});

test("SETTINGS-TYPE-01 d: contrast makes lines and rows softer or stronger and leaves the middle as it is, and the keyboard's mark never falls under 3 to 1", () => {
  for (const mode of MODES) {
    const own = OWN[mode], far = (strength: number, token: string): number => contrast(withContrast(own, strength, mode)[token]!, own["canvas"]!);
    assert.deepEqual(tokensOf(null, mode, own), {});
    for (const token of ["border", "border-strong", "raised"]) assert.ok(far(0, token) < contrast(own[token]!, own["canvas"]!) && far(100, token) > contrast(own[token]!, own["canvas"]!), `${token} in ${mode}`);
    assert.ok(["canvas", "sidebar", "card"].every(surface => contrast(withContrast(own, 0, mode)["focus-ring"]!, own[surface]!) >= 2.995));
    assert.deepEqual(Object.keys(tokensOf(null, mode, own, 80)).filter(name => ["canvas", "text", "accent"].includes(name)), []);
  }
});

test("SETTINGS-LOOK-01 b, LEDGER-SET-27: until something is picked the classic UI's theme shows in both modes, and a pick counts for its mode alone", () => {
  const picks = (settings: Settings) => MODES.map(mode => pickOf(settings, mode));
  assert.deepEqual([picks({}), picks({ appearance: "dark" }), picks({ appearance: "midnight" }), picks({ appearance: "custom-7" })], [["trebell", "trebell"], ["trebell", "trebell"], ["midnight", "midnight"], ["custom-7", "custom-7"]]);
  const followed = { appearance: "black", environmentThemeSelections: { local: "evening", "wsl-1": "other" } };
  assert.deepEqual([picks(followed), picks({ ...followed, nextUi: { themes: { dark: "trebell" } } }), classicPick(followed)], [["folder:evening", "folder:evening"], ["trebell", "folder:evening"], "folder:evening"]);
  const mine = themesOf([{ id: "a", name: "A", canvas: "#101010" }, { id: "broken" }, null]);
  assert.deepEqual([mine.map(({ id }) => id), themeFor("a", "dark", mine, [])?.canvas, themeFor("gone", "dark", mine, []), themeFor("trebell", "dark", mine, []), themeFor("folder:e", "dark", mine, [theme("#111111", { id: "e" })])?.canvas], [["a"], "#101010", undefined, null, "#111111"]);
});

test("SETTINGS-LOOK-01 f: a picked theme that is gone shows as Trebell and is named, a theme of the folder stays as it was until the folder is read, and only what differs from the look is kept", () => {
  const settings = { customThemes: [{ id: "a", name: "Evening", canvas: "#1d2021" }], nextUi: { themes: { dark: "a", light: "folder:day" } } }, before = { mode: "dark" } as const;
  const look = workOut(settings, null, OWN, { ...before, light: { theme: "folder:day", name: "Day", tokens: { canvas: "#fafafa" } } });
  assert.deepEqual([look.dark?.name, look.dark?.tokens["canvas"], "accent" in (look.dark?.tokens ?? {})], ["Evening", "#1d2021", false]);
  assert.deepEqual(look.light, { theme: "folder:day", name: "Day", tokens: { canvas: "#fafafa" } });
  const gone = workOut({ ...settings, customThemes: [] }, [], OWN, { ...before, ...look });
  assert.deepEqual([gone.dark, gone.light], [{ theme: "a", tokens: {}, gone: "Evening" }, { theme: "folder:day", tokens: {}, gone: "Day" }]);
  // It counts again once it is back.
  assert.equal(workOut(settings, [], OWN, { ...before, ...gone }).dark?.gone, undefined);
  assert.deepEqual(workOut({}, null, OWN, before), { dark: { theme: "trebell", tokens: {} }, light: { theme: "trebell", tokens: {} }, type: {}, density: "comfortable", width: "reading" });
});

test("SETTINGS-TYPE-01: faces, sizes, widths and the time panels take become tokens where they differ from the look, within their limits, and the look's other sizes go along", () => {
  const type = (nextUi: Settings, more: Settings = {}) => typeTokens({ ...more, nextUi }, OWN.dark);
  assert.deepEqual([type({}), type({ fonts: { interface: { size: 13.5 }, code: {} } })], [{}, {}]);
  assert.deepEqual(type({ fonts: { code: { family: 'Cascadia "Mono"', size: 14 } } }), { "font-mono": `"Cascadia \\"Mono\\"", ${OWN.dark["font-mono"]!}`, "fs-code": "14px", "code-scale": "0.933" });
  assert.deepEqual(type({ fonts: { interface: { size: 40 }, conversation: { size: 1 } } }), { "fs-ui": "20px", "fs-conv": "12px", "fs-small": "18px", "fs-brand": "22px", "fs-title": "32.5px", "sidebar-heading-h": "29px", "code-scale": "1.083" });
  assert.deepEqual([type({ fonts: { interface: { size: 20 } }, density: "compact" })["row-h"], type({ fonts: { interface: { size: 15 } } })["row-h"]], ["29px", undefined], "a row is never lower than its line of text");
  assert.deepEqual([type({ conversationWidth: "wide", embedWidth: "full" }), type({ conversationWidth: "full" }), type({ conversationWidth: "x" })], [{ "conv-w": "60rem", "embed-w": "100cqw" }, { "conv-w": "100%" }, {}]);
  assert.deepEqual([type({}, { panelAnimationMs: 200 }), type({}, { panelAnimationMs: 9_000 })], [{ "panel-animation-ms": "200ms" }, { "panel-animation-ms": "400ms" }]);
});
