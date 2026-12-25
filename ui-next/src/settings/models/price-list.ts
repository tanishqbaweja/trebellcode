import { createStore } from "zustand/vanilla";
import { formatPrice } from "../../format/money";
import type { ModelPrices } from "../../protocol/wire";
import { t } from "../../strings/strings";
import { createReads } from "../reads";
import { askSettings, savers, settingsValues } from "../values";
import { halfFilled, settingsWindow } from "../window";

// What models cost, as the server lists it, and the prices of the person's own as they are filled in, saved and taken back (PROVIDER-PRICE-01).

export type PricedModel = ModelPrices["rows"][number];
export type Price = NonNullable<PricedModel["price"]>;
export type PriceField = keyof Price;
export const PRICE_FIELDS: readonly PriceField[] = ["newInput", "storing", "stored", "output"];
/** A price in short: new input and output, as far as it names them. */
export function shortWords({ newInput, output }: Pick<Price, "newInput" | "output">): string {
  if (newInput === null) return t("models.price.shortOutput", { output: formatPrice(output ?? 0) });
  return output === null ? t("models.price.shortInput", { newInput: formatPrice(newInput) }) : t("models.price.short", { newInput: formatPrice(newInput), output: formatPrice(output) });
}
type ModelOf = Pick<PricedModel, "harness" | "provider" | "id">;
/** What tells a model apart, and its row on screen. */
export const keyOf = ({ harness, provider, id }: ModelOf): string => `${harness}:${provider ?? ""}:${id}`;

const ROUTE = "/api/model-prices";
const ask = (url: string, body?: unknown): Promise<unknown> => askSettings((to, init) => fetch(to, init), url, body);

// While Settings is open a model keeps its place in a list, also once a price it was given would put it elsewhere: the person is at it.
const orders = new Map<string, readonly string[]>();
/** A list with each model where it stood before, and what is new at the end. letters: what was typed to find it. */
export function inOrder(letters: string, list: ModelPrices): ModelPrices {
  const before = orders.get(letters) ?? [], order = [...before, ...list.rows.map(keyOf).filter(key => !before.includes(key))];
  orders.set(letters, order);
  return { ...list, rows: [...list.rows].sort((a, b) => order.indexOf(keyOf(a)) - order.indexOf(keyOf(b))) };
}
/** The models used lately, with every other one the person set a price for. */
export const prices = createReads(async () => inOrder("", (await ask(ROUTE)) as ModelPrices));
/** The same read anew, each model in the place it has now. */
export function refreshPrices(): Promise<void> {
  orders.clear();
  return prices.read();
}
/** The models a few letters name, used or not. */
export const findPrices = async (letters: string): Promise<ModelPrices> => inOrder(letters, (await ask(`${ROUTE}?find=${encodeURIComponent(letters)}`)) as ModelPrices);

/** What stands in the four fields, as it is typed. */
export type TypedPrice = Readonly<Record<PriceField, string>>;
const written = (value: number | null): string => (value === null ? "" : value.toLocaleString("en-US", { useGrouping: false, maximumFractionDigits: 12 }));
/** A price as the fields write it. */
export const typedOf = (price: Price | null): TypedPrice => ({ newInput: written(price?.newInput ?? null), storing: written(price?.storing ?? null), stored: written(price?.stored ?? null), output: written(price?.output ?? null) });
/** What a field comes to: a number, null while it is empty, or undefined for what is no price. A comma stands for the point where it cannot part thousands. */
export function numberIn(text: string): number | null | undefined {
  const typed = text.trim().replace(/^\$\s*/, "").replace(/^(\d*),(\d+)$/, (whole, front: string, back: string) => (back.length === 3 && Number(front) > 0 ? whole : `${front}.${back}`));
  if (typed === "") return null;
  return /^(?:\d+\.?\d*|\.\d+)$/.test(typed) ? Number(typed) : undefined;
}

export const priceForms = createStore<{
  /** What was typed to find a model. */
  readonly letters: string;
  /** The model whose row stands open, and whether the keyboard goes into its first field. */
  readonly open: string | null;
  readonly enter: boolean;
  /** What was typed for a model and is not saved, by its key. */
  readonly typed: Readonly<Record<string, TypedPrice>>;
}>(() => ({ letters: "", open: null, enter: false, typed: {} }));
export const openPrice = (key: string | null, enter = false): void => priceForms.setState({ open: key, enter });
/** Opens a model's row in the list that has it: the one that shows as the list opens, else what its ID finds. listed: whether the first has it. */
export function showPrice(model: ModelOf, listed = prices.store.getState().answer?.rows.some(row => keyOf(row) === keyOf(model)) === true): void {
  priceForms.setState({ letters: listed ? "" : model.id });
  openPrice(keyOf(model), true);
}
const forget = (key: string): void => {
  priceForms.setState(({ typed: { [key]: _dropped, ...others } }) => ({ typed: others }));
  halfFilled.delete(`price/${key}`);
};
/** Keeps what was typed for a model until it is saved or left on purpose, or drops it for null. */
export function typePrice(model: ModelOf, typed: TypedPrice | null): void {
  const key = keyOf(model);
  if (typed === null) return forget(key);
  priceForms.setState(({ typed: others }) => ({ typed: { ...others, [key]: typed } }));
  halfFilled.set(`price/${key}`, () => {
    showPrice(model);
    return { setting: "models.prices", focus: true };
  });
}
settingsWindow.subscribe(({ open }, before) => {
  if (open !== null || before.open === null) return;
  orders.clear();
  priceForms.setState({ letters: "", open: null, enter: false, typed: {} });
});

// A price goes to a route that changes one model's and nothing else, and the list is read again before it counts as saved.
savers["ownModel"] = async change => {
  settingsValues.learn(await ask("/api/own-models", change) as { readonly customModels: readonly unknown[] });
  await prices.read();
};
const SAVES = "models.prices/";
/** The id a model's price is saved by, which its row is found by too. */
export const saveOf = (model: ModelOf): string => SAVES + keyOf(model);
/** Saves the person's price for a model, or takes theirs back with null. */
export const savePrice = (model: ModelOf, price: Price | null): void => settingsValues.saveAll([{
  id: saveOf(model), name: "models.prices", alone: true, patch: { ownModel: { action: "set", of: { harness: model.harness, provider: model.provider, id: model.id }, fields: { price } } },
}]);
// Once a model's price is saved its form has done its work, whoever sent it: Save, Retry or an Undo.
settingsValues.store.subscribe(({ saving, failed }, before) => {
  if (saving === before.saving) return;
  for (const id of Object.keys(before.saving)) {
    if (!id.startsWith(SAVES) || saving[id] !== undefined || failed[id] !== undefined) continue;
    const key = id.slice(SAVES.length);
    forget(key);
    if (priceForms.getState().open === key) openPrice(null);
  }
});
