import { providerWords } from "../format/names";
import type { UsageSums } from "../protocol/wire";
import { showPrice } from "../settings/models/price-list";
import { openSettings } from "../settings/open";
import { harnessWords } from "../sidebar/rows";
import { t } from "../strings/strings";
import { allTokens } from "./words";

// A model as Usage has it, in the harness it ran in (USAGE-MODELS-01).

export type UsedModel = UsageSums["models"][number];
type ModelOf = Pick<UsedModel, "harness" | "provider" | "id">;
export const modelKey = ({ harness, provider, id }: ModelOf): string => `${harness}:${provider ?? ""}:${id ?? ""}`;
/** Where a model runs: its harness, for Trebell Native with the provider. */
export const whereWords = ({ harness, provider }: Pick<ModelOf, "harness" | "provider">): string =>
  (provider === null ? harnessWords(harness) : t("start.harness.named", { harness: harnessWords(harness), profile: providerWords(provider) }));
/** Whether all of a model's tokens came as one number for each turn, which no price can turn into a cost. */
export const oneNumber = ({ tokens }: Pick<UsedModel, "tokens">): boolean => tokens.whole > 0 && tokens.whole === allTokens(tokens);

/** The models of so many days stand in the list of prices as that opens. */
const LISTED_MS = 90 * 24 * 60 * 60_000;
/** Leads to what a model costs in Settings, which opens in the place of Usage. since: no turn of the model is known to be older than this. */
export function toPrice({ harness, provider, id }: ModelOf, sinceMs: number, nowMs: number): void {
  if (id === null) return;
  showPrice({ harness, provider, id }, nowMs - sinceMs < LISTED_MS);
  openSettings("models.prices");
}
