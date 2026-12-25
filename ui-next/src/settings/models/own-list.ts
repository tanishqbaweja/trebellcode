import { createStore } from "zustand/vanilla";
import { HARNESS_SENDERS } from "../../../../src/relay-thread-view.mjs";
import { offerUndo } from "../../app/undo";
import type { ComposerRuntime } from "../../composer/saved-picks";
import { t } from "../../strings/strings";
import { settled } from "../settled";
import { settingsValues, type Settings } from "../values";
import { halfFilled, settingsWindow } from "../window";
import { keyOf, numberIn, PRICE_FIELDS, typedOf, type Price, type TypedPrice } from "./price-list";

// The models of the person's own (PROVIDER-OWN-01): those they added by their ID, and the names they gave to models a harness lists. One is
// changed at a time, so that two windows lose nothing of each other's.

/** A model as the settings hold it. */
export interface OwnModel {
  readonly id: string;
  readonly name?: string | null;
  readonly runtime: ComposerRuntime;
  /** Trebell Native's provider, else null. */
  readonly provider?: string | null;
  /** The Thinking level and the speed of one of Codex's. */
  readonly effort?: string | null;
  readonly serviceTier?: string | null;
  /** Whether the person added it by its ID. One the classic UI saved does not say. */
  readonly added?: boolean;
  readonly inputPrice?: number | null;
  readonly outputPrice?: number | null;
  readonly cacheReadPrice?: number | null;
  readonly cacheWritePrice?: number | null;
}
export const ownKey = ({ runtime, provider = null, id }: Pick<OwnModel, "runtime" | "provider" | "id">): string => keyOf({ harness: runtime, provider, id });
/** The person's name for it, or null while it has none. */
export const nameGiven = ({ id, name }: OwnModel): string | null => (name && name !== id ? name : null);
export const priceIn = ({ inputPrice = null, outputPrice = null, cacheReadPrice = null, cacheWritePrice = null }: OwnModel): Price | null =>
  inputPrice === null && outputPrice === null ? null : { newInput: inputPrice, storing: cacheWritePrice, stored: cacheReadPrice, output: outputPrice };

const senders = HARNESS_SENDERS as readonly string[];
const all = (settings: Settings): readonly OwnModel[] => (Array.isArray(settings["customModels"]) ? (settings["customModels"] as readonly OwnModel[]) : []).filter(entry => typeof entry?.id === "string" && entry.id !== "" && senders.includes(entry.runtime));
/** Those that stand in the list, harness by harness. One with nothing but a price stands in Prices alone. */
export const ownModels = (settings: Settings): readonly OwnModel[] =>
  all(settings).filter(entry => entry.added !== false || nameGiven(entry) !== null || entry.effort || entry.serviceTier)
    .sort((a, b) => senders.indexOf(a.runtime) - senders.indexOf(b.runtime) || (a.provider ?? "").localeCompare(b.provider ?? "") || (nameGiven(a) ?? a.id).localeCompare(nameGiven(b) ?? b.id, "en"));
/** The entry of a model, in the list or not. */
export const entryOf = (settings: Settings, key: string): OwnModel | null => all(settings).find(entry => ownKey(entry) === key) ?? null;

/** What stands in the form. */
export interface OwnForm {
  /** The entry it changes, by its key, or null for a model to add. */
  readonly of: string | null;
  readonly runtime: ComposerRuntime;
  readonly provider: string | null;
  readonly id: string;
  readonly name: string;
  /** Codex's level and speed; "" for what Codex has by itself. */
  readonly thinking: string;
  readonly speed: string;
  readonly price: TypedPrice;
  /** Whether the four fields of the price show. */
  readonly priced: boolean;
  /** Save was pressed on what cannot be saved. */
  readonly pressed: boolean;
}
const NO_PRICE = typedOf(null);
export const ownForm = createStore<{ readonly form: OwnForm | null; readonly began: OwnForm | null }>(() => ({ form: null, began: null }));
const HALF = "own-model";
const FIELDS = ["runtime", "provider", "id", "name", "thinking", "speed"] as const;
const touched = (form: OwnForm, began: OwnForm): boolean => FIELDS.some(field => form[field] !== began[field]) || PRICE_FIELDS.some(field => form.price[field] !== began.price[field]);

export function openOwn(entry: OwnModel | null, start: Pick<OwnForm, "runtime" | "provider"> = { runtime: "native", provider: "openai" }): void {
  const form: OwnForm = entry === null ? { of: null, ...start, id: "", name: "", thinking: "", speed: "", price: NO_PRICE, priced: false, pressed: false } : {
    of: ownKey(entry), runtime: entry.runtime, provider: entry.provider ?? null, id: entry.id, name: nameGiven(entry) ?? "", thinking: entry.effort ?? "", speed: entry.serviceTier ?? "", price: typedOf(priceIn(entry)), priced: false, pressed: false,
  };
  halfFilled.delete(HALF);
  ownForm.setState({ form, began: form });
}
export function changeOwn(patch: Partial<OwnForm>): void {
  const { form, began } = ownForm.getState();
  if (!form || !began) return;
  const next = { ...form, ...patch };
  ownForm.setState({ form: next });
  if (touched(next, began)) halfFilled.set(HALF, () => ({ setting: "models.own", focus: true }));
  else halfFilled.delete(HALF);
}
export function closeOwn(): void {
  halfFilled.delete(HALF);
  ownForm.setState({ form: null, began: null });
}
settingsWindow.subscribe(({ open }, before) => { if (open === null && before.open !== null) closeOwn(); });

/** What is wrong with the form as it stands, by its field, or null. */
export function wrongIn({ runtime, id, price }: OwnForm): "id" | "needs-provider" | "price" | (typeof PRICE_FIELDS)[number] | null {
  const typed = id.trim();
  if (typed === "") return "id";
  if (runtime === "opencode" && !/^[^/\s]+\/\S/.test(typed)) return "needs-provider";
  const field = PRICE_FIELDS.find(name => numberIn(price[name]) === undefined);
  if (field) return field;
  return PRICE_FIELDS.some(name => price[name].trim() !== "") && numberIn(price.newInput) === null && numberIn(price.output) === null ? "price" : null;
}

const SAVES = "models.own/";
/** The id a change of a model is saved by, which its row is found by too. */
export const ownSave = (key: string): string => SAVES + key;
interface Change {
  readonly action: "set" | "remove";
  readonly of: { readonly harness: string; readonly provider: string | null; readonly id: string };
  readonly fields?: Readonly<Record<string, unknown>>;
}
const send = (key: string, change: Change): void => settingsValues.saveAll([{ id: ownSave(key), name: "models.own", alone: true, patch: { ownModel: change } }]);
const named = ({ runtime, provider = null, id }: Pick<OwnModel, "runtime" | "provider" | "id">): Change["of"] => ({ harness: runtime, provider: provider ?? null, id });

/** Saves the form. listed: whether the harness lists a model of that ID by itself, or null while that is not known. False where nothing would change. */
export function saveOwn(settings: Settings, listed: boolean | null): boolean {
  const { form, began } = ownForm.getState();
  if (!form || !began || wrongIn(form) !== null) return false;
  const id = form.id.trim(), name = form.name.trim(), codex = form.runtime === "codex", key = form.of ?? ownKey({ ...form, id }), held = entryOf(settings, key);
  const values = Object.fromEntries(PRICE_FIELDS.map(field => [field, numberIn(form.price[field])])) as unknown as Price, empty = PRICE_FIELDS.every(field => values[field] === null);
  const repriced = PRICE_FIELDS.some(field => form.price[field] !== began.price[field]);
  // A new form over a model that is on the list already changes what was filled in, and leaves the rest of it.
  const says = (now: string, before: string): boolean => (form.of === null ? now !== "" : now !== before);
  const fields: Record<string, unknown> = {
    ...(form.of === null ? (listed === true || held ? {} : { added: true }) : id === began.id ? {} : { id }),
    ...(says(name, began.name) ? { name: name || null } : {}),
    ...(codex && says(form.thinking, began.thinking) ? { thinking: form.thinking || null } : {}),
    ...(codex && says(form.speed, began.speed) ? { speed: form.speed || null } : {}),
    ...(repriced ? { price: empty ? null : values } : {}),
  };
  if (Object.keys(fields).length === 0) return false;
  send(key, { action: "set", of: form.of === null ? named({ ...form, id }) : named(held ?? { ...began }), fields });
  return true;
}
/** Takes a model away: at once, with the way back. */
export function removeOwn(entry: OwnModel): void {
  const key = ownKey(entry), price = priceIn(entry);
  send(key, { action: "remove", of: named(entry) });
  void settled(settingsValues, ownSave(key)).then(gone => {
    if (gone) offerUndo(t("models.own.removed"), () => send(key, { action: "set", of: named(entry), fields: {
      ...(entry.added === false ? {} : { added: true }), name: nameGiven(entry), ...(entry.runtime === "codex" ? { thinking: entry.effort ?? null, speed: entry.serviceTier ?? null } : {}), ...(price ? { price } : {}),
    } }));
  });
}
// Once a change is saved its form has done its work, whoever sent it: Save or Retry.
settingsValues.store.subscribe(({ saving, failed }, before) => {
  if (saving === before.saving) return;
  const { form } = ownForm.getState(), key = form && (form.of ?? ownKey({ ...form, id: form.id.trim() }));
  if (key && before.saving[ownSave(key)] !== undefined && saving[ownSave(key)] === undefined && failed[ownSave(key)] === undefined) closeOwn();
});
