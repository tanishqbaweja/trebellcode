import { useEffect, useId, useState } from "react";
import { CaretDownIcon } from "@phosphor-icons/react/dist/csr/CaretDown";
import { CaretRightIcon } from "@phosphor-icons/react/dist/csr/CaretRight";
import { modelContextWindowFromMetadata } from "../../../../src/model-context-window.mjs";
import { supportedReasoningEfforts } from "../../../../src/model-reasoning-effort.mjs";
import { supportedModelServiceTiers } from "../../../../src/model-service-tier.mjs";
import { readProviderModels, useListOf } from "../../app/provider-models";
import type { ProviderRow } from "../../app/providers";
import type { NativeModel } from "../../composer/catalog";
import { LEVEL_NAMES, nameOf } from "../../format/names";
import { useTimes } from "../../format/times";
import { formatTokens } from "../../format/tokens";
import { pressOnce } from "../../press/press-once";
import { t } from "../../strings/strings";
import { ReadFailed, useSlow } from "../read";
import { providerName } from "./table";
import body from "../SettingsBody.module.css";
import styles from "./Models.module.css";

// The models a provider's key opens (PROVIDER-MODELS-01), under that key: how many, and on a press each with what it takes. The list is
// there to be read. A model is picked where one writes.

/** The providers whose lists stand open, which Refresh reads again. */
export const openLists = new Set<string>();

export function ModelsLine({ row }: { readonly row: ProviderRow }) {
  const { models, reading, readAtMs, failed } = useListOf(row.id);
  const [open, setOpen] = useState(false);
  const id = useId();
  const times = useTimes();
  const { state, reason } = models.state;
  const slow = useSlow(state === "loading");
  useEffect(() => {
    if (!open) return;
    openLists.add(row.id);
    return () => void openLists.delete(row.id);
  }, [open, row.id]);
  const name = providerName(row.id), count = models.models.length;
  const shows = !row.hasKey ? null : state === "loading" ? "reading" : state === "failed" ? "failed" : state === "empty" ? "empty" : row.fixedModels && count === 1 ? "fixed" : "listed";
  // The key's row says already that the provider refused the key.
  if (shows === null || (shows === "failed" && row.test?.ok === false)) return null;
  const again = (): void => void readProviderModels(row.id, true);
  const Caret = open ? CaretDownIcon : CaretRightIcon;
  return (
    <div className={styles.models} data-tb="models.list" data-tb-provider={row.id} data-tb-count={count} data-tb-state={shows}>
      {shows === "reading" && slow && <p className={body.quiet} role="status">{t("models.list.reading", { name })}</p>}
      {shows === "failed" && <ReadFailed words={t("models.list.failed", { name })} reason={reason ?? ""} reading={reading} onRetry={again} />}
      {shows === "empty" && <p className={body.quiet}>{t("models.list.none")}</p>}
      {shows === "fixed" && <p className={body.quiet}>{t("models.list.fixed", { provider: name, model: models.models[0]!.label })}</p>}
      {shows === "listed" && (
        <button type="button" className={styles.fold} aria-expanded={open} aria-controls={open ? id : undefined} onClick={pressOnce(() => setOpen(!open))}>
          <Caret aria-hidden="true" focusable="false" />
          <span>{t("models.list.count", { count })}</span>
        </button>
      )}
      {shows === "listed" && open && (
        <ul id={id} className={styles.list}>
          {models.models.map(model => <Listed key={model.id} provider={row.id} model={model} own={model.id === models.defaultModel} />)}
        </ul>
      )}
      {failed !== null && state === "ready" && (
        <>
          {readAtMs !== null && <p className={body.quiet} data-tb="settings.readAt">{t("settings.readAt", { time: times.clock(readAtMs) })}</p>}
          <ReadFailed words={t("models.list.failed", { name })} reason={failed} reading={reading} onRetry={again} />
        </>
      )}
    </div>
  );
}

/** A level by its name, or as its id comes. */
function levelWords(level: string): string {
  const name = nameOf(LEVEL_NAMES, level);
  return name === null ? level : t(name);
}

/** own: the one a new thread lands on by itself. */
function Listed({ provider, model: { id, label, row }, own }: { readonly provider: string; readonly model: NativeModel; readonly own: boolean }) {
  const context = modelContextWindowFromMetadata(row) as number | null;
  const levels = supportedReasoningEfforts("native", provider, id, row) as readonly string[];
  const lowest = levels[0], highest = levels.at(-1);
  const takes = [
    context !== null && context > 0 && t("models.list.context", { tokens: formatTokens(context) }),
    lowest !== undefined && highest !== undefined && (lowest === highest ? levelWords(lowest) : t("models.list.levels", { lowest: levelWords(lowest), highest: levelWords(highest) })),
    (supportedModelServiceTiers("native", provider, id, row) as readonly string[]).includes("fast") && t("composer.speed.fast"),
  ].filter((words): words is string => typeof words === "string");
  return (
    <li data-tb="models.listItem" data-tb-model={id}>
      <span className={styles.model}>
        <span data-tb-data="">{label}</span>
        {own && <small>{t("composer.option.default")}</small>}
        {row["custom"] === true && <small>{t("models.list.yours")}</small>}
      </span>
      {label !== id && <span className={styles.id} data-tb-data="">{id}</span>}
      {takes.length > 0 && <span className={styles.takes}>{takes.map(words => <span key={words}>{words}</span>)}</span>}
    </li>
  );
}
