import { test } from "@playwright/test";

// Counting rule: a test declared in a loop is one declared test, and in a run one test per pass of every loop around it,
// counted from the list the loop walks when the file writes it out.
const MODES = ["dark", "light"];
const SIZES = { small: [390, 844], large: [1600, 980] };
const MORE_MODES = [...MODES, "system"];

for (const mode of MODES) test(`follows the ${mode} mode`, async () => {});
for (const mode of MODES) for (const width of [700, 900, 1280]) test(`fits ${width} wide in ${mode}`, async () => {});
for (let pass = 0; pass < 3; pass++) {
  test(`pass ${pass}`, async () => {});
}
["first", "second"].forEach((name) => test(`the ${name} case`, async () => {}));
for (const [name, [width]] of Object.entries(SIZES)) test(`the ${name} size is ${width} wide`, async () => {});
for (const key in SIZES) test(`a key ${key}`, async () => {});
MORE_MODES.map((mode) => test(`spread list ${mode}`, async () => {}));
for (const mode of MODES) {
  test.describe(`in ${mode} mode`, () => {
    test("draws the header", async () => {});
    test("draws the footer", async () => {});
  });
}
for (const item of listFromDisk()) test(`a case read at run time: ${item}`, async () => {});
let round = 0;
while (round < 2) {
  test(`round ${round}`, async () => {});
  round++;
}
function listFromDisk() {
  return [];
}
