import assert from "node:assert/strict";
import test from "node:test";
import type { CountableModels } from "../../protocol/wire";
import { countedIn, nameIn, targetsOf } from "./countable";

const model = (id: string, mine = true, harness = "codex", provider: string | null = null) => ({ harness, provider, id, name: id.toUpperCase(), mine });
const ALL: CountableModels = {
  modelsCountAs: [{ harness: "codex", provider: null, model: "a-preview", as: "a" }, { harness: "codex", provider: null, model: "test", as: null }, { harness: "native", provider: "openai", model: "b", as: "a" }],
  models: [model("a"), model("a-preview"), model("b", false), model("c"), model("test"), model("a", true, "native", "openai"), model("b", true, "native", "openai"), model("d", true, "native", "meta")],
};

test("PROVIDER-SAME-01 d: a model can count as any other of its harness or provider that counts for itself, those the person knows first, and never as one that counts as another or is left out", () => {
  const targets = (id: string, harness = "codex", provider: string | null = null) => { const { known, others } = targetsOf(ALL, { harness, provider, id }); return [known, others].map(all => all.map(each => each.id)); };
  assert.deepEqual([targets("c"), targets("a-preview")], [[["a"], ["b"]], [["a", "c"], ["b"]]]);
  assert.deepEqual([targets("b", "native", "openai"), targets("d", "native", "meta")], [[["a"], []], [[], []]]);
  assert.deepEqual([countedIn(ALL, model("a")).map(({ model: id }) => id), countedIn(ALL, model("a", true, "native", "openai")).map(({ model: id }) => id), countedIn(ALL, model("c"))], [["a-preview"], ["b"], []]);
  assert.deepEqual([nameIn(ALL, model("a")), nameIn(ALL, { ...model("x"), id: "gone" })], ["A", "gone"]);
});
