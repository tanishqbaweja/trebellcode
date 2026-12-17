import assert from "node:assert/strict";
import test from "node:test";
import { newestFirst } from "./model-order";

// The order the model picker offers Trebell Native's models in (COMPOSER-MODEL-01; LEDGER-COMP-158): newest first, a model's versions
// highest first, a date that ends an id never read as a version, the models by the latest time the provider made one of their versions,
// and every model once.

// Anthropic's catalog as the provider lists it, each model with the date it was made; the server passes the ids on sorted.
const ANTHROPIC: readonly (readonly [string, string])[] = [
  ["claude-haiku-5-5", "2026-10-01T00:00:00Z"],
  ["claude-sonnet-5-5", "2026-09-20T00:00:00Z"],
  ["claude-opus-5-5", "2026-09-10T00:00:00Z"],
  ["claude-fable-5-1", "2026-08-01T00:00:00Z"],
  ["claude-opus-5", "2026-06-01T00:00:00Z"],
  ["claude-sonnet-5", "2026-06-01T00:00:00Z"],
  ["claude-fable-5", "2026-05-01T00:00:00Z"],
  ["claude-opus-4-8", "2026-03-01T00:00:00Z"],
  ["claude-opus-4-7", "2026-01-01T00:00:00Z"],
  ["claude-sonnet-4-6", "2025-12-01T00:00:00Z"],
  ["claude-opus-4-6", "2025-12-01T00:00:00Z"],
  ["claude-opus-4-5-20251101", "2025-11-01T00:00:00Z"],
  ["claude-haiku-4-5-20251001", "2025-10-01T00:00:00Z"],
];

test("COMPOSER-MODEL-01 a: Anthropic's models come newest first, each model's versions together and highest first, a date ending an id read as no version", () => {
  const ids = ANTHROPIC.map(([id]) => id).sort();
  const rows = ANTHROPIC.map(([id, created_at]) => ({ type: "model", id, display_name: id, created_at }));
  assert.deepEqual(newestFirst(ids, rows), [
    "claude-haiku-5-5",
    "claude-haiku-4-5-20251001",
    "claude-sonnet-5-5",
    "claude-sonnet-5",
    "claude-sonnet-4-6",
    "claude-opus-5-5",
    "claude-opus-5",
    "claude-opus-4-8",
    "claude-opus-4-7",
    "claude-opus-4-6",
    "claude-opus-4-5-20251101",
    "claude-fable-5-1",
    "claude-fable-5",
  ]);
});

test("COMPOSER-MODEL-01: models the provider gives no time for keep its order, each model's versions highest first, and a name after the numbers is a model of its own", () => {
  // Meta's catalog names no times: Muse Spark 1.3 Contributor is a model of its own, after Muse Spark's versions.
  const meta = ["muse-spark-1.1", "muse-spark-1.2", "muse-spark-1.3", "muse-spark-1.3-contributor", "muse-wonder-1.0"];
  assert.deepEqual(newestFirst(meta), ["muse-spark-1.3", "muse-spark-1.2", "muse-spark-1.1", "muse-spark-1.3-contributor", "muse-wonder-1.0"]);
  // A number an id lacks counts as 0: 5.5 before 5, and 4.10 after 4.9 as numbers, not as words.
  assert.deepEqual(newestFirst(["claude-opus-5", "claude-opus-4-9", "claude-opus-4-10", "claude-opus-5-5"]), ["claude-opus-5-5", "claude-opus-5", "claude-opus-4-10", "claude-opus-4-9"]);
  // A date only orders two ids of one version, the later first; it never makes an older version newer.
  assert.deepEqual(newestFirst(["claude-opus-4-20250514", "claude-opus-4-1", "claude-opus-4-20250601"]), ["claude-opus-4-1", "claude-opus-4-20250601", "claude-opus-4-20250514"]);
});

test("COMPOSER-MODEL-01: the models go by the latest time one of their versions was made (OpenAI's created seconds), the undated after them in the provider's order", () => {
  const rows = [
    { id: "gpt-5", created: 1_760_000_000 },
    { id: "gpt-5.6", created: 1_780_000_000 },
    { id: "gpt-6-luna", created: 1_790_000_000 },
    { id: "o3", created: 1_740_000_000 },
    { id: "custom-b" },
    { id: "custom-a" },
  ];
  assert.deepEqual(newestFirst(["custom-a", "custom-b", "gpt-5", "gpt-5.6", "gpt-6-luna", "o3"], rows), ["gpt-6-luna", "gpt-5.6", "gpt-5", "o3", "custom-b", "custom-a"]);
  // Ids the rows do not name follow those they do, in the list's own order.
  assert.deepEqual(newestFirst(["zeta-1", "gpt-5"], [{ id: "gpt-5", created: 1 }]), ["gpt-5", "zeta-1"]);
});

test("COMPOSER-MODEL-01: the list shows every model once", () => {
  assert.deepEqual(newestFirst(["gpt-5.6", "gpt-5.6", "gpt-5", "gpt-5.6"]), ["gpt-5.6", "gpt-5"]);
  assert.deepEqual(newestFirst([]), []);
});
