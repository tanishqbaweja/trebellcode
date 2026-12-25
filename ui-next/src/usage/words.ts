import { formatCost, underCent } from "../format/money";
import { formatTokens } from "../format/tokens";
import type { UsageSums } from "../protocol/wire";
import { harnessWords } from "../sidebar/rows";
import { t } from "../strings/strings";

// How the numbers of Usage read, and the lines under its figures (USAGE-USED-01, USAGE-SAVED-01).

/** A cost that stands alone. About goes before one that was worked out from prices, and one nobody can know is no 0. */
export function costWords({ amount, about }: { readonly amount: number | null; readonly about: boolean }): string {
  if (amount === null) return t("models.price.none");
  if (amount > 0 && underCent(amount)) return t("format.money.underCent");
  return about ? t("format.money.about", { amount: formatCost(amount) }) : formatCost(amount);
}
export const allTokens = ({ newInput, storing, stored, output, whole }: Omit<UsageSums["tokens"], "thinking">): number => newInput + storing + stored + output + whole;

/** Several names with commas between them, or semicolons where one of them has a comma itself. */
export const joined = (names: readonly string[]): string => names.join(names.some(name => name.includes(",")) ? "; " : ", ");
/** The first three names of a list, and how many more there are. */
function names(all: readonly string[]): string {
  const each = [...new Set(all)], more = each.length - 3;
  return more > 0 ? t("usage.figure.more", { names: joined(each.slice(0, 3)), count: more }) : joined(each);
}
export const modelWords = (name: string | null): string => name ?? t("usage.models.noName");
const modelNames = (models: readonly { readonly name: string | null }[]): string => names(models.map(({ name }) => modelWords(name)));
const harnessNames = (harnesses: readonly string[]): string => names(harnesses.map(harnessWords));

/** A line under a figure. says: what it is about, and state how that stands where it can be several things. */
export interface FigureLine {
  readonly says: "plans" | "noPrice" | "oneNumber" | "kept" | "saved" | "thinking";
  readonly words: string;
  readonly state?: "saved" | "none" | "part" | "unknown";
}
export interface Figure {
  readonly id: "cost" | "tokens" | "newInput" | "stored" | "output" | "turns";
  readonly value: string;
  readonly lines: readonly FigureLine[];
}

/** What stored input saved, or nothing where none was stored or used. */
function savedLine({ tokens, saved: { amount, unknown } }: UsageSums): FigureLine | null {
  if (tokens.storing + tokens.stored === 0) return null;
  if (amount === null) return unknown.length === 0 ? null : { says: "saved", state: "unknown", words: t("usage.saved.unknown", { names: modelNames(unknown) }) };
  // Less than half a cent would read as $0.00.
  if (amount < 0.005) return { says: "saved", state: "none", words: t("usage.saved.nothing") };
  if (unknown.length === 0) return { says: "saved", state: "saved", words: t("usage.saved", { amount: formatCost(amount) }) };
  return { says: "saved", state: "part", words: t("usage.saved.but", { amount: formatCost(amount), names: modelNames(unknown) }) };
}
function thinkingLine({ tokens: { thinking }, noThinking }: UsageSums): FigureLine | null {
  if (thinking === 0) return noThinking.length === 0 ? null : { says: "thinking", words: t("usage.figure.thinkingUnsaid", { count: noThinking.length, names: harnessNames(noThinking) }) };
  const tokens = formatTokens(thinking);
  return { says: "thinking", words: noThinking.length === 0 ? t("usage.figure.thinking", { tokens }) : t("usage.figure.thinkingBut", { tokens, names: harnessNames(noThinking) }) };
}

/** The six figures of a time and a place, each with what there is to say of it. */
export function figuresOf(sums: UsageSums): readonly Figure[] {
  const { cost, tokens, noPrice, oneNumber, turns } = sums, some = (...lines: readonly (FigureLine | null | false)[]): readonly FigureLine[] => lines.filter(line => line !== null && line !== false);
  const amount = formatCost(cost.onPlans);
  return [
    { id: "cost", value: costWords(cost), lines: some(
      cost.onPlans >= 0.005 && { says: "plans", words: cost.onPlansAbout ? t("usage.figure.plansAbout", { amount }) : t("usage.figure.plans", { amount }) },
      noPrice.models.length > 0 && { says: "noPrice", words: t("usage.figure.noPrice", { count: noPrice.turns, names: modelNames(noPrice.models) }) },
    ) },
    { id: "tokens", value: formatTokens(allTokens(tokens)), lines: some(oneNumber.turns > 0 && { says: "oneNumber", words: t("usage.figure.oneNumber", { count: oneNumber.turns, names: harnessNames(oneNumber.harnesses) }) }) },
    { id: "newInput", value: formatTokens(tokens.newInput + tokens.storing), lines: some(tokens.storing > 0 && { says: "kept", words: t("usage.figure.kept", { tokens: formatTokens(tokens.storing) }) }) },
    { id: "stored", value: formatTokens(tokens.stored), lines: some(savedLine(sums)) },
    { id: "output", value: formatTokens(tokens.output), lines: some(thinkingLine(sums)) },
    { id: "turns", value: turns.toLocaleString("en-US"), lines: [] },
  ];
}

const shareOf = (part: number, all: number): number => (all > 0 ? (part / all) * 100 : 0);
const isSmall = (share: number): boolean => share > 0 && share < 1;
/** A model's share of all, in whole percent. */
export function shareWords(part: number, all: number): string {
  const share = shareOf(part, all);
  return isSmall(share) ? t("models.look.shareSmall") : `${String(Math.round(share))}%`;
}
/** A model's share of all tokens and, where its cost is known, of all cost. */
export function sharesWords({ tokens, cost }: Pick<UsageSums["models"][number], "tokens" | "cost">, all: Pick<UsageSums, "tokens" | "cost">): string {
  const share = shareWords(allTokens(tokens), allTokens(all.tokens));
  if (cost.amount === null) return t("models.look.shareTokens", { tokens: share });
  const its = shareOf(cost.amount, all.cost.amount ?? 0);
  return isSmall(its) ? t("models.look.shareCostSmall", { tokens: share }) : t("models.look.share", { tokens: share, cost: `${String(Math.round(its))}%` });
}
