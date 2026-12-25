import { useStore } from "zustand";
import { useKnownProfiles } from "../../app/harness-choices";
import { providersRead, removeKey, saveKey, testKey, type ProviderRow } from "../../app/providers";
import { providerWords } from "../../format/names";
import { harnessWords } from "../../sidebar/rows";
import { t } from "../../strings/strings";
import type { OwnControl } from "../parts";
import type { Way } from "../window";
import { Key, type HeldKey } from "./Key";

// The one key of a model provider (PROVIDER-KEY-01), wherever it is set: in Models, and in the row of a harness that runs on it (HARNESS-KEY-01).

const heldOf = (row: ProviderRow, unreadable: string | null): HeldKey => ({
  from: !row.hasKey ? null : row.keySource === "environment" ? "variable" : "here",
  variable: row.keyVariable,
  refused: row.hasKey ? (row.test?.ok === false ? (row.test.reason ?? "") : null) : row.keyCheck?.code === "key-refused" ? (row.keyCheck.reason ?? "") : null,
  untestable: row.fixedModels && row.test?.ok === null && (row.test.status === 404 || row.test.status === 405),
  unreadable,
});

/** The harness profiles on a key, by their names: one of several of a harness with its own. */
export function useProfileNames(profiles: readonly string[]): string {
  const known = useKnownProfiles(profiles.length > 0);
  return profiles.map(id => {
    const profile = known.find(each => each.id === id);
    if (!profile) return id;
    const harness = harnessWords(profile.harness);
    return known.some(each => each !== profile && each.harness === profile.harness) ? t("start.harness.named", { harness, profile: profile.name }) : harness;
  }).join("; ");
}

/** What stops with a key, or the variable whose key counts then. */
function Stops({ row }: { readonly row: ProviderRow }) {
  const { profiles, shortTexts, threads } = row.usedBy;
  const names = useProfileNames(profiles);
  if (row.variableBehind !== null) return <p>{t("models.key.remove.variable", { name: row.variableBehind })}</p>;
  return (
    <>
      <p>{t("models.key.remove.native", { provider: providerWords(row.id) })}</p>
      {profiles.length > 0 && <p>{t("models.key.remove.harnesses", { names })}</p>}
      {shortTexts && <p>{t("models.key.remove.texts")}</p>}
      {threads > 0 && <p>{t("harnesses.key.stops", { count: threads })}</p>}
    </>
  );
}

/** at: tells this place of the key from another one where the same key stands, for what is typed there. way: the way back to it. */
export function ProviderKey({ row, at = row.id, way, labelledBy, describedBy, off }: OwnControl & { readonly row: ProviderRow; readonly at?: string; readonly way: () => Way }) {
  const unreadable = useStore(providersRead.store, state => state.answer?.unreadable ?? null);
  const provider = providerWords(row.id);
  return (
    <Key id={at} service={provider} held={heldOf(row, unreadable)} way={way} name={() => ({ id: "harnesses.key", values: { provider } })} data={{ "data-tb-provider": row.id }}
      labelledBy={labelledBy} describedBy={describedBy} off={off} onSave={key => saveKey(row.id, key)} onTest={() => testKey(row.id)} onAsk={() => void providersRead.read()} onRemove={() => removeKey(row.id)}
      question={{ heading: t("models.key.remove", { provider }), children: <Stops row={row} /> }} />
  );
}
