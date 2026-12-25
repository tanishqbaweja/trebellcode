import type { NamedStart } from "../../composer/saved-picks";
import { providerWords } from "../../format/names";
import { harnessWords } from "../../sidebar/rows";
import { t } from "../../strings/strings";

/** Where a new thread starts, in words: "Trebell Native, GPT-6 Luna", "Codex, Work", or "Trebell Native, OpenAI" while no model is named. */
export function startWords({ harness, provider }: Pick<NamedStart, "harness" | "provider">, { profile = null, model = null }: { readonly profile?: string | null; readonly model?: string | null } = {}): string {
  const named = profile === null ? harnessWords(harness) : t("start.harness.named", { harness: harnessWords(harness), profile });
  if (model !== null) return t("composer.model.label", { harness: named, model });
  return provider === null ? named : t("start.harness.named", { harness: named, profile: providerWords(provider) });
}
