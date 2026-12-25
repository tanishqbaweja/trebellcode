import { offerUndo } from "../../app/undo";
import type { CountableModels } from "../../protocol/wire";
import { t } from "../../strings/strings";
import { createReads } from "../reads";
import { settled } from "../settled";
import { askSettings, savers, settingsValues } from "../values";
import { keyOf } from "./price-list";

// Which models count as another in the totals of Usage, or not at all, and which they can count as (PROVIDER-SAME-01). One entry changes at a time,
// from the list in Settings and from the closer look at a model in Usage.

export type CountedAs = CountableModels["modelsCountAs"][number];
export type Countable = CountableModels["models"][number];
const ROUTE = "/api/models-count-as";
const ask = (body?: unknown): Promise<unknown> => askSettings((url, init) => fetch(url, init), ROUTE, body);
export const countable = createReads(async () => {
  const answer = (await ask()) as CountableModels;
  // The fold the list stands in counts what was changed by the settings.
  settingsValues.keep("modelsCountAs", answer.modelsCountAs);
  return answer;
});

type ModelOf = Pick<Countable, "harness" | "provider" | "id">;
export const entryKey = ({ harness, provider, model }: Pick<CountedAs, "harness" | "provider" | "model">): string => keyOf({ harness, provider, id: model });
const beside = (a: Pick<ModelOf, "harness" | "provider">, b: Pick<ModelOf, "harness" | "provider">): boolean => a.harness === b.harness && a.provider === b.provider;

/** The models one can count as: the others of its harness, or its provider, that count for themselves. Those the person knows come first. */
export function targetsOf({ modelsCountAs, models }: CountableModels, of: ModelOf): { readonly known: readonly Countable[]; readonly others: readonly Countable[] } {
  const all = models.filter(each => each.id !== of.id && beside(each, of) && !modelsCountAs.some(entry => entry.model === each.id && beside(entry, of)));
  return { known: all.filter(({ mine }) => mine), others: all.filter(({ mine }) => !mine) };
}
/** The entries that count as a model, which then cannot count as another itself. */
export const countedIn = ({ modelsCountAs }: CountableModels, of: ModelOf): readonly CountedAs[] => modelsCountAs.filter(entry => entry.as === of.id && beside(entry, of));
/** What a model of the list is called. */
export const nameIn = ({ models }: CountableModels, of: ModelOf): string => models.find(each => keyOf(each) === keyOf(of))?.name ?? of.id;

savers["countAs"] = async change => {
  await ask(change);
  await countable.read();
};
const SAVES = "models.countAs/";
/** The id a change of a model's entry is saved by. */
export const countAsSave = (of: ModelOf): string => SAVES + keyOf(of);
const send = (of: ModelOf, change: { readonly action: "set"; readonly as: string | null } | { readonly action: "remove" }): Promise<boolean> => {
  settingsValues.saveAll([{ id: countAsSave(of), name: "models.countAs", alone: true, patch: { countAs: { ...change, of: { harness: of.harness, provider: of.provider, model: of.id } } } }]);
  return settled(settingsValues, countAsSave(of));
};
/** Lets a model count as another, by its ID, or leaves it out with null. */
export const countAs = (of: ModelOf, as: string | null): Promise<boolean> => send(of, { action: "set", as });
/** Lets a model count for itself again. before: what it counted as, where the person can bring that back. */
export async function countItself(of: ModelOf, before?: string | null): Promise<void> {
  if ((await send(of, { action: "remove" })) && before !== undefined) offerUndo(t("models.countAs.removed"), () => void countAs(of, before));
}
