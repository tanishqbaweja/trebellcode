import type { CountableModels, LatestTurns, UsageSums } from "../../protocol/wire";

// What the gallery's page of Usage draws (10-usage): sums with everything there can be to say of them, and a turn of each kind. The numbers are made up.

const DAY = 86_400_000, NOW = new Date(2026, 11, 24, 14, 5).getTime(), midnight = (back: number): number => new Date(2026, 11, 24 - back).getTime();
const HARNESSES = ["native", "codex", "claude", "cursor", "grok", "opencode", "antigravity", "muse", "acme"];
const tokens = (newInput: number, storing: number, stored: number, output: number, whole = 0) => ({ newInput, storing, stored, output, whole });

type Model = UsageSums["models"][number];
const model = (harness: string, provider: string | null, id: string | null, name: string | null, more: Partial<Model> = {}): Model => ({
  harness, provider, id, name, turns: 12, noCost: 0, onPlan: 0, lastAtMs: NOW, tokens: tokens(200_000, 0, 2_000_000, 100_000), cost: { amount: null, about: false, tokens: 0, kinds: null }, price: null, countedIn: [], ...more,
});
export const SAMPLE_SPLIT = model("codex", null, "gpt-6-luna", "GPT-6 Luna", {
  onPlan: 5, noCost: 5, cost: { amount: 0.3, about: true, tokens: 2_300_000, kinds: { newInput: 0.05, storing: 0, stored: 0.05, output: 0.2 } }, price: { by: "public", maker: "openai", newInput: 0.25, storing: null, stored: 0.025, output: 2 }, countedIn: ["gpt-6-luna-preview", "gpt-6-luna-nightly"],
});
export const SAMPLE_SUM = model("claude", null, "claude-opus-5-5", "Claude Opus 5.5", { onPlan: 12, lastAtMs: NOW - 3 * DAY, tokens: tokens(6000, 90_000, 4_100_000, 210_000), cost: { amount: 4.1, about: false, tokens: 4_406_000, kinds: null }, price: { by: "harness", maker: null, newInput: null, storing: null, stored: null, output: null } });
export const SAMPLE_NO_PRICE = model("native", "hcnsec", "glm-5.3", "glm-5.3", { noCost: 12 });
export const SAMPLE_ONE_NUMBER = model("cursor", null, null, null, { noCost: 12, tokens: tokens(0, 0, 0, 0, 120_000) });
export const SAMPLE_YOURS = model("native", "meta", "muse-spark-1.3", "Muse Spark 1.3", { turns: 1, cost: { amount: 0.004, about: true, tokens: 2_300_000, kinds: { newInput: 0.002, storing: 0, stored: 0.001, output: 0.001 } }, price: { by: "yours", maker: null, newInput: 0.01, storing: null, stored: null, output: null } });

export const SAMPLE_SUMS: UsageSums = {
  time: "30d", fromMs: midnight(29), toMs: NOW, by: "day", turns: 212, chatsOutside: 0, tokens: { ...tokens(1_900_000, 1_200_000, 36_000_000, 2_100_000, 120_000), thinking: 820_000 },
  cost: { amount: 45, about: true, onPlans: 10.93, onPlansAbout: true }, saved: { amount: 31.2, unknown: [SAMPLE_NO_PRICE] }, records: { count: 4211, firstAtMs: new Date(2025, 2, 12).getTime(), keepDays: null },
  noPrice: { turns: 12, models: [SAMPLE_NO_PRICE] }, oneNumber: { turns: 3, harnesses: ["cursor"] }, noThinking: ["claude"], places: [{ id: "local", name: null }, { id: "wsl-ubuntu", name: "Ubuntu" }], pricesAsOf: "2026-12-25",
  bars: Array.from({ length: 30 }, (_, at) => ({
    startMs: midnight(29 - at),
    harnesses: Object.fromEntries(HARNESSES.flatMap((harness, of) => ((at + of) % 4 === 3 ? [] : [[harness, { tokens: 40_000 * (of + 1) + 9000 * at, cost: harness === "cursor" ? null : 0.2 + ((at * 7 + of * 5) % 11) / 8, about: harness !== "claude", noPrice: harness === "cursor" ? 1 : 0 }]]))),
  })),
  models: [SAMPLE_SUM, SAMPLE_SPLIT, SAMPLE_YOURS, SAMPLE_NO_PRICE, SAMPLE_ONE_NUMBER],
};
/** The same with nothing in the time that is picked, and with nothing ever. */
export const SAMPLE_NOTHING: UsageSums = {
  ...SAMPLE_SUMS, turns: 0, tokens: { ...tokens(0, 0, 0, 0), thinking: 0 }, cost: { amount: 0, about: false, onPlans: 0, onPlansAbout: false }, saved: { amount: null, unknown: [] }, noPrice: { turns: 0, models: [] }, oneNumber: { turns: 0, harnesses: [] }, noThinking: [],
  bars: SAMPLE_SUMS.bars.map(({ startMs }) => ({ startMs, harnesses: {} })), models: [],
};
export const SAMPLE_NEVER: UsageSums = { ...SAMPLE_NOTHING, places: [], records: { count: 0, firstAtMs: null, keepDays: 90 } };
/** Sums that say other things of the same figures. */
export const SAMPLE_OTHERS: readonly UsageSums[] = [
  { ...SAMPLE_SUMS, cost: { amount: 12.4, about: false, onPlans: 9.1, onPlansAbout: false }, saved: { amount: 31.2, unknown: [] }, noThinking: [], records: { ...SAMPLE_SUMS.records, keepDays: 365 } },
  { ...SAMPLE_SUMS, cost: { amount: null, about: false, onPlans: 0, onPlansAbout: false }, saved: { amount: -0.2, unknown: [] }, tokens: { ...SAMPLE_SUMS.tokens, thinking: 0 }, noPrice: { turns: 1, models: ["glm-5.3", "qwen4", "local-small", "one", "two"].map(id => ({ harness: "native", provider: "hcnsec", id, name: id })) } },
  { ...SAMPLE_SUMS, saved: { amount: null, unknown: [SAMPLE_NO_PRICE] }, tokens: { ...SAMPLE_SUMS.tokens, thinking: 0 }, noThinking: ["claude", "cursor"], oneNumber: { turns: 1, harnesses: ["cursor"] } },
];

type Turn = LatestTurns["turns"][number];
const ran = (id: string | null, name: string | null, cost: number | null, more: Partial<Turn["models"][number]> = {}): Turn["models"][number] => ({ id, name, provider: null, tokens: tokens(900, 2000, 56_000, 2000), cost: { amount: cost, about: true }, counts: "itself", as: null, ...more });
const turn = (id: string, more: Partial<Turn>): Turn => ({ id: `th:${id}`, kind: "turn", threadId: "th", turnId: id, title: "Fix the parser's offsets", atMs: NOW, place: "local", harness: "claude", profile: "claude-default", tokens: 61_900, cost: { amount: 0.0525, about: false }, models: [ran("claude-opus-5-5", "Claude Opus 5.5", 0.05)], ...more });
export const SAMPLE_TURNS: LatestTurns = {
  all: 2140, turns: [
    turn("tu-8", { models: [ran("claude-opus-5-5", "Claude Opus 5.5", 0.05), ran("claude-haiku-5-5", "Claude Haiku 5.5", 0.0025), ran("gpt-6-luna-preview", "gpt-6-luna-preview", null, { counts: "as", as: "GPT-6 Luna" }), ran("test-model", "test-model", null, { counts: "not", provider: "openai" })] }),
    turn("tu-7", { kind: "compaction", harness: "native", profile: null, atMs: NOW - 3_600_000, place: "wsl-ubuntu" }), turn("tu-6", { kind: "text", threadId: null, turnId: null, title: null, harness: "native", profile: null, atMs: NOW - DAY }),
    turn("tu-5", { title: null, harness: "cursor", tokens: 12_000, cost: { amount: null, about: false }, atMs: NOW - 2 * DAY, models: [ran(null, null, null, { tokens: tokens(0, 0, 0, 0, 12_000) })] }),
  ],
};

const known = (harness: string, provider: string | null, id: string, name: string, mine: boolean) => ({ harness, provider, id, name, mine });
export const SAMPLE_COUNTABLE: CountableModels = {
  modelsCountAs: [{ harness: "codex", provider: null, model: "gpt-6-luna-preview", as: "gpt-6-luna" }, { harness: "native", provider: "openai", model: "test-model", as: null }],
  models: [known("codex", null, "gpt-6-luna", "GPT-6 Luna", true), known("codex", null, "gpt-6-luna-preview", "gpt-6-luna-preview", true), known("native", "openai", "test-model", "test-model", true), known("codex", null, "gpt-6-sol", "GPT-6 Sol", false)],
};
