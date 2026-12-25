import assert from "node:assert/strict";
import test from "node:test";
import { findSettings } from "../search";
import { EVERY_SECTION, SECTIONS, sectionOf, sectionsWith } from "../sections";
import { isChanged, SETTINGS } from "../table";
import { withPatch, type Patch, type Settings } from "../values";
import { inLabs, LABS } from "./table";

const quick = inLabs("quickThing", "settings.section.labs", "settings.section.labs.about", "soon");
const patchOf = (settings: Settings, on: boolean): Patch => {
  const change = quick.change(on);
  return typeof change === "function" ? change(settings) : change;
};

test("SETTINGS-LABS-01 a: Settings has a section Labs only while something is being tested, where it is off as it comes and found like any setting", () => {
  assert.deepEqual([sectionsWith([]).some(({ id }) => id === "labs"), sectionsWith([quick]).map(({ id }) => id).slice(-2)], [false, ["labs", "about"]]);
  assert.equal(SECTIONS.some(({ id }) => id === "labs"), LABS.length > 0);
  assert.deepEqual([quick.read({}), isChanged(quick, {}), sectionOf(quick.id)], [false, false, "labs"]);
  assert.deepEqual(findSettings("soon", [...SETTINGS, quick], EVERY_SECTION).map(({ id }) => id), ["labs.quickThing"]);
});

test("SETTINGS-LABS-01 b: a thing switched on counts as changed and leaves the others as they are, and one put back or gone leaves nothing", () => {
  const other = { nextUi: { clock: "24", labs: { gone: true } } }, on = withPatch(other, patchOf(other, true));
  assert.deepEqual(on, { nextUi: { clock: "24", labs: { gone: true, quickThing: true } } });
  assert.deepEqual([quick.read(on), isChanged(quick, on), isChanged(quick, other)], [true, true, false]);
  assert.deepEqual(withPatch(on, patchOf(on, false)), other);
  const alone = { nextUi: { labs: { quickThing: true } } };
  assert.deepEqual(withPatch(alone, patchOf(alone, false)), { nextUi: {} });
});
