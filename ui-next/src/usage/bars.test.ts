import assert from "node:assert/strict";
import test from "node:test";
import { amountOf, barsFor, drawBar, firstDayOf, inOrder, labelled, partOf, scaleOf, together, widthOf, type Bar } from "./bars";

const spent = (cost: number | null, tokens = 100, more = {}) => ({ tokens, cost, about: false, noPrice: cost === null ? 1 : 0, ...more });
/** So many days up to the 24th of December 2026, a Thursday, each with a dollar of Codex. */
const days = (count: number): readonly Bar[] => Array.from({ length: count }, (_, at) => ({ startMs: new Date(2026, 11, 24 - (count - 1 - at)).getTime(), harnesses: { codex: spent(1) } }));
const day = (atMs: number): string => { const at = new Date(atMs); return `${String(at.getFullYear())}-${String(at.getMonth() + 1)}-${String(at.getDate())}`; };

test("USAGE-CHART-01: the parts of a bar stand in the harnesses' usual order, with one part at the top for those the person added", () => {
  assert.deepEqual(inOrder(["zed", "muse", "claude", "acme", "native", "codex"]), ["native", "codex", "claude", "muse", "acme", "zed"]);
  assert.deepEqual(["codex", "acme"].map(partOf), ["codex", "added"]);
  assert.deepEqual(drawBar({ claude: 25, native: 50, codex: 25 }, 100, 104).map(({ part, height }) => [part, height]), [["native", 50], ["codex", 25], ["claude", 25]]);
});

test("USAGE-CHART-01: parts stand 2 px apart and add up to the bar's height, what is there is 2 px high at least, and a part with no pixel of its own is left out", () => {
  const tall = (amounts: Readonly<Record<string, number>>, top = 100, height = 160): number => { const drawn = drawBar(amounts, top, height); return drawn.reduce((sum, each) => sum + each.height, 0) + 2 * Math.max(0, drawn.length - 1); };
  assert.equal(tall({ native: 30, codex: 20, claude: 50 }), 160);
  assert.equal(tall({ native: 10, codex: 7, muse: 3 }), 32);
  assert.deepEqual(drawBar({ codex: 0.001 }, 100, 160), [{ part: "codex", height: 2 }]);
  assert.deepEqual(drawBar({ native: 0.001, codex: 0.002 }, 100, 160), [{ part: "codex", height: 2 }], "two that share 2 px read as the larger");
  assert.deepEqual(drawBar({ native: 99.9, codex: 0.1 }, 100, 160), [{ part: "native", height: 160 }]);
  for (let share = 1; share < 60; share += 3) assert.ok(tall({ native: share, codex: 1, claude: 2, cursor: share / 2, grok: 1, opencode: 3, antigravity: 1, muse: 1 }, 100, 160) <= 160);
  assert.deepEqual([drawBar({}, 100, 160), drawBar({ codex: 0 }, 100, 160), drawBar({ codex: 1 }, 0, 160)], [[], [], []]);
});

test("USAGE-CHART-01 e: a bar is 2 to 24 px wide, and days that would be narrower are added up by the week, then by the month", () => {
  assert.deepEqual([[745, 365], [745, 90], [745, 30], [745, 7], [500, 53]].map(([width, count]) => widthOf(width!, count!)), [{ place: 2, bar: 2 }, { place: 8, bar: 6 }, { place: 24, bar: 22 }, { place: 106, bar: 24 }, { place: 9, bar: 7 }]);
  const year = { by: "day" as const, bars: days(365) };
  assert.deepEqual([barsFor(year, 745, 1).by, barsFor(year, 745, 1).bars.length], ["day", 365]);
  const weeks = barsFor(year, 560, 1);
  assert.deepEqual([weeks.by, weeks.bars.length, weeks.bars.reduce((sum, { harnesses }) => sum + harnesses["codex"]!.cost!, 0)], ["week", 53, 365]);
  assert.deepEqual([day(weeks.bars[1]!.startMs), day(weeks.bars.at(-1)!.startMs), weeks.bars.at(-1)!.harnesses["codex"]!.cost], ["2025-12-29", "2026-12-21", 4], "a week begins on a Monday here");
  assert.equal(day(barsFor(year, 560, 7).bars.at(-1)!.startMs), "2026-12-20", "and on a Sunday where the region has it so");
  const months = barsFor({ by: "day", bars: days(1500) }, 400, 1);
  assert.deepEqual([months.by, day(months.bars.at(-1)!.startMs), months.bars.at(-1)!.harnesses["codex"]!.cost], ["month", "2026-12-1", 24]);
  const hours = { by: "hour" as const, bars: days(24) };
  assert.deepEqual(barsFor(hours, 10, 1), hours, "hours are always hours");
  assert.deepEqual(["en-DE", "en-US", undefined].map(firstDayOf), [1, 7, 1]);
});

test("USAGE-CHART-01: under the bars stand the first and the last day, with as many between as fit, at even steps", () => {
  assert.deepEqual([labelled(7, 106, 84), labelled(24, 31, 84), labelled(30, 24, 84), labelled(365, 2, 84)], [[0, 1, 2, 3, 4, 5, 6], [0, 5, 8, 11, 14, 17, 20, 23], [0, 5, 9, 13, 17, 21, 25, 29], [0, 70, 112, 154, 196, 238, 280, 322, 364]]);
  assert.deepEqual([labelled(0, 24, 84), labelled(1, 24, 84), labelled(2, 24, 84)], [[], [0], [0]]);
});

test("USAGE-CHART-01: the scale has three or four round numbers, the last no less than the highest bar, and no parts of a token", () => {
  assert.deepEqual([45, 99, 100, 21, 1, 0.034, 1234].map(most => scaleOf(most, false)), [[0, 25, 50], [0, 50, 100], [0, 50, 100], [0, 10, 20, 30], [0, 0.5, 1], [0, 0.02, 0.04], [0, 500, 1000, 1500]]);
  assert.deepEqual([[1, 3, 5, 18_200_000].map(most => scaleOf(most, true)), scaleOf(0, true)], [[[0, 1, 2], [0, 1, 2, 3], [0, 2, 4, 6], [0, 10_000_000, 20_000_000]], [0]]);
  for (let most = 0.0007; most < 1e9; most *= 1.37) {
    const marks = scaleOf(most, false);
    assert.ok(marks.at(-1)! >= most * (1 - 1e-6) && marks.at(-1)! <= most * 2.001 && marks.length >= 3 && marks.length <= 4, `${String(most)}: ${marks.join()}`);
  }
});

test("USAGE-CHART-01 f: what several harnesses came to has a cost as soon as one of them has, and counts the turns without one", () => {
  assert.deepEqual(together([spent(1.5), spent(null), spent(2, 50, { about: true })]), { tokens: 250, cost: 3.5, about: true, noPrice: 1 });
  assert.deepEqual([together([spent(null)]).cost, amountOf(spent(null), "cost"), amountOf(spent(null), "tokens")], [null, 0, 100]);
});
