import { providerWords } from "../format/names";
import type { HarnessAccount } from "../protocol/wire";
import { t } from "../strings/strings";

// What a harness's profile runs on, in words (HARNESS-SIGNIN-01, HARNESS-KEY-01), the same wherever it is told. The server says which it is.

/** Words of the window's own, or a name the harness gave. */
export type RunsOn = { readonly words: string } | { readonly name: string };
/** whole: a plan with its organisation, where the harness names one. */
export function runsOn(account: HarnessAccount | null | undefined, whole = false): RunsOn | null {
  if (!account) return null;
  const { by, label, organization, count } = account;
  if (by === "endpoint") return { words: t("harnesses.account.endpoint") };
  if (by === "key") return { words: t("harnesses.key", { provider: providerWords(label ?? "") }) };
  if (label === null) return { words: by === "provider" ? t("harnesses.account.providers", { count: count ?? 0 }) : t("harnesses.account.signedIn") };
  return whole && organization !== null ? { words: t("harnesses.account.organization", { plan: label, organization }) } : { name: label };
}
