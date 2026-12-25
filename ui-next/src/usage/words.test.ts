import assert from "node:assert/strict";
import test from "node:test";
import type { UsageSums } from "../protocol/wire";
import { costWords, figuresOf, joined, sharesWords, shareWords } from "./words";

const NONE = { newInput: 0, storing: 0, stored: 0, output: 0, whole: 0, thinking: 0 };
const model = (name: string | null) => ({ harness: "native", provider: "hcnsec", id: name, name });
const sums = (more: Partial<UsageSums> = {}): UsageSums => ({
  time: "30d", fromMs: 0, toMs: 1, by: "day", turns: 3, chatsOutside: 0, tokens: NONE, cost: { amount: 0, about: false, onPlans: 0, onPlansAbout: false }, saved: { amount: null, unknown: [] },
  records: { count: 3, firstAtMs: 0, keepDays: null }, noPrice: { turns: 0, models: [] }, oneNumber: { turns: 0, harnesses: [] }, noThinking: [], places: [], pricesAsOf: "2026-12-25", bars: [], models: [], ...more,
});
/** A figure's value, with its lines. */
const reads = (id: string, more: Partial<UsageSums>): readonly string[] => { const figure = figuresOf(sums(more)).find(each => each.id === id)!; return [figure.value, ...figure.lines.map(({ words }) => words)]; };

test("USAGE-USED-01, PROVIDER-PRICE-01: a cost worked out from prices reads About, one below a cent says so, and one nobody can know is no 0", () => {
  assert.deepEqual([[12.4, true], [12.4, false], [0, false], [0.004, true], [null, false]].map(([amount, about]) => costWords({ amount: amount as number | null, about: about as boolean })), ["About $12.40", "$12.40", "$0.00", "Under $0.01", "No price"]);
});

test("USAGE-USED-01 d and e: under the cost stands what plans cover and which models have no price, three by name", () => {
  assert.deepEqual(reads("cost", { cost: { amount: 12.4, about: true, onPlans: 9.1, onPlansAbout: false } }), ["About $12.40", "Your plans cover $9.10 of it."]);
  assert.deepEqual(reads("cost", { cost: { amount: 12.4, about: true, onPlans: 9.1, onPlansAbout: true }, noPrice: { turns: 1, models: [model("glm-5.3")] } }), ["About $12.40", "Your plans cover about $9.10 of it.", "1 turn has no price: glm-5.3"]);
  assert.deepEqual(reads("cost", { cost: { amount: null, about: false, onPlans: 0, onPlansAbout: false }, noPrice: { turns: 12, models: ["glm-5.3", "qwen4", "local-small", "a", null, "a"].map(model) } }), ["No price", "12 turns have no price: glm-5.3, qwen4, local-small and 2 more"]);
  assert.equal(joined(["Opus (1M context)", "one, two"]), "Opus (1M context); one, two");
});

test("USAGE-USED-01 c and h, LEDGER-USAGE-1, LEDGER-USAGE-28: every kind of tokens has its figure, new input counts what was kept for later, and thinking that is not said is not counted as none", () => {
  const tokens = { ...NONE, newInput: 6, storing: 2000, stored: 30_000, output: 800 };
  assert.deepEqual(["tokens", "newInput", "stored", "output"].map(id => reads(id, { tokens })), [["32.8k"], ["2.0k", "2.0k of it kept for later requests"], ["30.0k"], ["800"]]);
  assert.deepEqual(reads("tokens", { tokens: { ...NONE, whole: 12_000 }, oneNumber: { turns: 3, harnesses: ["cursor"] } }), ["12.0k", "3 turns came with one number, so they are in no other figure: Cursor"]);
  assert.deepEqual(reads("output", { tokens: { ...tokens, thinking: 300 } }), ["800", "300 of it thinking"]);
  assert.deepEqual(reads("output", { tokens: { ...tokens, thinking: 300 }, noThinking: ["claude"] }), ["800", "300 of it thinking, not counting Claude Code"]);
  assert.deepEqual([["claude"], ["claude", "cursor"]].map(noThinking => reads("output", { tokens, noThinking })[1]), ["Claude Code does not say how much of it was thinking.", "These do not say how much of it was thinking: Claude Code, Cursor."]);
  assert.deepEqual(reads("turns", { turns: 1204 }), ["1,204"]);
});

test("USAGE-SAVED-01, P-263: the line under stored input says what it saved, that it saved nothing yet, or for whom that cannot be known", () => {
  const tokens = { ...NONE, stored: 1000, storing: 10 }, line = (saved: UsageSums["saved"], used = tokens): readonly string[] => { const [found] = figuresOf(sums({ tokens: used, saved })).find(({ id }) => id === "stored")!.lines; return found ? [found.state!, found.words] : []; };
  assert.deepEqual(line({ amount: 31.2, unknown: [] }), ["saved", "It saved about $31.20."]);
  assert.deepEqual([line({ amount: -0.4, unknown: [] }), line({ amount: 0.001, unknown: [model("x")] })], [["none", "It has saved nothing yet."], ["none", "It has saved nothing yet."]]);
  assert.deepEqual(line({ amount: 31.2, unknown: [model("glm-5.3")] }), ["part", "It saved about $31.20, not counting glm-5.3."]);
  assert.deepEqual(line({ amount: null, unknown: [model("glm-5.3")] }), ["unknown", "What it saved cannot be known without a price: glm-5.3"]);
  assert.deepEqual(line({ amount: null, unknown: [] }, NONE), []);
});

test("PROVIDER-LOOK-01: a share is a whole percentage, and a small one is not 0%", () => {
  assert.deepEqual([[38, 100], [1, 1000], [0, 10], [5, 0], [999, 1000]].map(([part, all]) => shareWords(part!, all!)), ["38%", "Under 1%", "0%", "0%", "100%"]);
  const all = sums({ tokens: { ...NONE, newInput: 1000 }, cost: { amount: 100, about: true, onPlans: 0, onPlansAbout: false } }), of = (newInput: number, amount: number | null): string => sharesWords({ tokens: { ...NONE, newInput }, cost: { amount, about: true, tokens: newInput, kinds: null } }, all);
  assert.deepEqual([of(380, 61), of(300, 0.4), of(4, 61), of(380, null)], ["38% of all tokens, 61% of all cost", "30% of all tokens, under 1% of all cost", "Under 1% of all tokens, 61% of all cost", "38% of all tokens"]);
});
