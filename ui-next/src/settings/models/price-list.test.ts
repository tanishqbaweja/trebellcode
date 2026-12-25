import assert from "node:assert/strict";
import test from "node:test";
import { halfFilled, settingsWindow, showSection } from "../window";
import { settingsValues } from "../values";
import { inOrder, keyOf, numberIn, openPrice, priceForms, prices, refreshPrices, saveOf, savePrice, showPrice, typedOf, typePrice, type PricedModel } from "./price-list";

const model = (id: string, more: Partial<PricedModel> = {}): PricedModel => ({ harness: "native", provider: "openai", id, name: id, by: null, price: null, own: false, public: null, oneNumber: false, turns: 1, ...more });
const list = (...ids: string[]) => ({ asOf: "2026-12-25", more: 0, rows: ids.map(id => model(id)) });
const ids = ({ rows }: { readonly rows: readonly PricedModel[] }) => rows.map(({ id }) => id);
const settle = () => new Promise(resolve => setTimeout(resolve, 0));

test("PROVIDER-OWN-01 d, PROVIDER-PRICE-01: a field takes a number of 0 or more, with a dollar sign or a comma for the point, and an empty one has no price", () => {
  assert.deepEqual(["0.25", " $2 ", "0", ".5", "3.", "0,025", "1,25"].map(numberIn), [0.25, 2, 0, 0.5, 3, 0.025, 1.25]);
  assert.deepEqual(["", "  ", "$"].map(numberIn), [null, null, null]);
  assert.deepEqual(["-1", "abc", "1.2.3", "1,250", "1e3", "Infinity"].map(numberIn), Array(6).fill(undefined), "a comma that could part thousands is no point");
  assert.deepEqual(typedOf({ newInput: 0.25, storing: null, stored: 0.0000001, output: 2 }), { newInput: "0.25", storing: "", stored: "0.0000001", output: "2" });
  assert.deepEqual(Object.values(typedOf(null)), ["", "", "", ""]);
});

test("PROVIDER-PRICE-01: a model keeps its place in the list while Settings is open, also gone and back, and Refresh puts each where it belongs", async t => {
  t.after(() => settingsWindow.setState({ open: null, leaving: null }));
  showSection("models");
  assert.deepEqual(ids(inOrder("", list("a", "b", "c"))), ["a", "b", "c"]);
  assert.deepEqual(ids(inOrder("", list("new", "c", "a"))), ["a", "c", "new"]);
  assert.deepEqual(ids(inOrder("", list("c", "b", "a"))), ["a", "b", "c"], "one that is back stands where it stood");
  assert.deepEqual(ids(inOrder("lun", list("c", "a"))), ["c", "a"], "what was found has an order of its own");
  const asked = t.mock.method(globalThis, "fetch", async () => new Response(JSON.stringify(list("c", "b", "a"))));
  await refreshPrices();
  assert.deepEqual([ids(prices.store.getState().answer!), asked.mock.callCount()], [["c", "b", "a"], 1]);
});

test("SETTINGS-LIST-01 b, SETTINGS-WINDOW-01: what was typed for a model stays until it is saved or left, leads back to its row, and goes as Settings closes", async t => {
  t.after(() => settingsWindow.setState({ open: null, leaving: null }));
  const luna = model("gpt-6-luna"), found = model("gpt-5.2");
  showSection("models");
  prices.store.setState({ answer: { ...list(), rows: [luna] } });
  typePrice(luna, { ...typedOf(null), newInput: "1" });
  assert.deepEqual(halfFilled.get(`price/${keyOf(luna)}`)?.(), { setting: "models.prices", focus: true });
  assert.deepEqual([priceForms.getState().open, priceForms.getState().letters], [keyOf(luna), ""]);
  typePrice(found, typedOf(null));
  halfFilled.get(`price/${keyOf(found)}`)?.();
  assert.deepEqual([priceForms.getState().open, priceForms.getState().letters], [keyOf(found), "gpt-5.2"], "one the list does not have is found by its ID");
  typePrice(found, null);
  assert.deepEqual([...halfFilled.keys()], [`price/${keyOf(luna)}`]);
  halfFilled.clear();
  settingsWindow.setState({ open: null });
  assert.deepEqual(priceForms.getState(), { letters: "", open: null, enter: false, typed: {} });
  showPrice(luna);
  assert.deepEqual([priceForms.getState().open, priceForms.getState().enter], [keyOf(luna), true]);
});

test("PROVIDER-PRICE-01 e: a price that is saved closes its form with what was typed, and one the server refuses keeps both, says why and can be sent again", async t => {
  t.after(() => settingsWindow.setState({ open: null, leaving: null }));
  const luna = model("gpt-6-luna"), save = saveOf(luna), sent: unknown[] = [];
  let refused = true;
  t.mock.method(globalThis, "fetch", async (url: string, init?: { readonly body?: string }) => {
    if (url === "/api/own-models") {
      sent.push(JSON.parse(init!.body!));
      return refused ? new Response(JSON.stringify({ error: "The settings file is read-only." }), { status: 500 }) : new Response(JSON.stringify({ customModels: [] }));
    }
    return new Response(JSON.stringify(list("gpt-6-luna")));
  });
  showSection("models");
  openPrice(keyOf(luna));
  typePrice(luna, { ...typedOf(null), newInput: "0.6" });
  const price = { newInput: 0.6, storing: null, stored: null, output: null };
  savePrice(luna, price);
  await settle();
  assert.equal(settingsValues.store.getState().failed[save]?.reason, "The settings file is read-only.");
  assert.deepEqual([priceForms.getState().open, priceForms.getState().typed[keyOf(luna)]?.newInput, halfFilled.size], [keyOf(luna), "0.6", 1]);
  refused = false;
  settingsValues.retry(save);
  await settle();
  assert.deepEqual([settingsValues.store.getState().failed[save], priceForms.getState().open, priceForms.getState().typed, halfFilled.size], [undefined, null, {}, 0]);
  assert.deepEqual(sent, Array(2).fill({ action: "set", of: { harness: "native", provider: "openai", id: "gpt-6-luna" }, fields: { price } }));
});
