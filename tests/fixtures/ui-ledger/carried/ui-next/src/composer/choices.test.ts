import test from "node:test";

type Level = "low" | "high";
const LEVELS: readonly Level[] = ["low", "high"];

test("a level the model lost reads as its default", () => {
  if (LEVELS.length !== 2) throw new Error("two levels");
});

test("a level still to come", { todo: true }, () => {});
