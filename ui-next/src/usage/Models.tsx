import { useId, useLayoutEffect, useRef, useState } from "react";
import { useStore } from "zustand";
import { formatTokens } from "../format/tokens";
import { pressOnce } from "../press/press-once";
import type { UsageSums } from "../protocol/wire";
import { useEntryKeys } from "../settings/entries";
import { t } from "../strings/strings";
import { partOf, type Unit } from "./bars";
import { Look } from "./Look";
import { usageLook } from "./reads";
import { openRows, toggleRow, useOpenRow } from "./rows";
import { modelKey, oneNumber, toPrice, whereWords, type UsedModel } from "./used-model";
import { allTokens, costWords, modelWords, shareWords } from "./words";
import controls from "../settings/SettingsBody.module.css";
import styles from "./Usage.module.css";

// What each model of each harness used and cost (USAGE-MODELS-01), the largest first. A press opens a closer look at one in its place.

/** How many rows show before all are asked for. */
const FIRST = 10;

export function Models({ sums }: { readonly sums: UsageSums }) {
  const { unit } = useStore(usageLook), { model: open } = useStore(openRows);
  const [all, setAll] = useState(false);
  const rows = unit === "cost" ? sums.models : [...sums.models].sort((a, b) => allTokens(b.tokens) - allTokens(a.tokens));
  // The one that stands open shows, wherever another time puts it.
  const every = all || rows.findIndex(row => modelKey(row) === open) >= FIRST, shown = every ? rows : rows.slice(0, FIRST);
  const { list, stop } = useEntryKeys(shown.map(modelKey));
  useOpenRow("model", open, rows.map(modelKey));
  const goOn = useRef(false);
  useLayoutEffect(() => {
    if (!goOn.current) return;
    goOn.current = false;
    list.ref.current?.querySelectorAll<HTMLElement>(":scope > li > button[aria-expanded]")[FIRST]?.focus();
  });
  return (
    <div className={styles.models}>
      <h4 id="tb-usage-models">{t("settings.section.models")}</h4>
      {rows.length === 0 ? <p className={styles.quiet} data-tb="usage.none">{t("usage.used.nothing")}</p> : (
        <ul {...list} className={styles.rows} data-tb-list="models" aria-labelledby="tb-usage-models">
          {shown.map(row => <Row key={modelKey(row)} row={row} sums={sums} unit={unit} opened={open === modelKey(row)} stop={stop === modelKey(row)} />)}
        </ul>
      )}
      {!every && rows.length > FIRST && <button type="button" className={controls.back} data-tb="usage.modelsAll" onClick={pressOnce(() => { goOn.current = true; setAll(true); })}>{t("usage.showAll", { count: rows.length })}</button>}
    </div>
  );
}

function Row({ row, sums, unit, opened, stop }: { readonly row: UsedModel; readonly sums: UsageSums; readonly unit: Unit; readonly opened: boolean; readonly stop: boolean }) {
  const key = modelKey(row), id = useId(), tokens = allTokens(row.tokens), { amount } = row.cost;
  const [part, whole] = unit === "tokens" ? [tokens, allTokens(sums.tokens)] : [amount ?? 0, sums.cost.amount ?? 0], share = whole > 0 ? (part / whole) * 100 : 0;
  // What no price can help has none to set, and neither has a model that was not named.
  const wants = amount === null && row.id !== null && !oneNumber(row);
  return (
    <li data-tb-entry={key} data-tb-wants={wants || undefined}>
      <button type="button" className={styles.row} tabIndex={stop ? 0 : -1} data-tb="usage.model" data-tb-model={key} data-tb-share={unit === "cost" && amount === null ? undefined : Math.round(share)} aria-expanded={opened} aria-controls={opened ? id : undefined}
        onClick={pressOnce(() => toggleRow("model", key))}>
        <span id={`${id}n`} className={styles.name}>{row.name === null ? <span>{modelWords(null)}</span> : <span data-tb-data="">{row.name}</span>}<small>{whereWords(row)}</small></span>
        <span className={styles.share}>
          {(unit === "tokens" || amount !== null) && <><span className={styles.track}><i className={styles.colour} data-tb-harness={partOf(row.harness)} style={{ width: `${String(Math.min(100, share))}%` }} /></span><span data-tb-data="">{shareWords(part, whole)}</span></>}
        </span>
        <span data-tb-data="">{formatTokens(tokens)}</span>
        <span>{t("usage.models.turns", { count: row.turns })}</span>
        {!wants && <span className={styles.cost} data-tb-data="">{costWords(row.cost)}</span>}
      </button>
      {wants && <button type="button" className={`${controls.back} ${styles.act}`} tabIndex={stop ? 0 : -1} data-tb="models.setPrice" aria-describedby={`${id}n`} onClick={pressOnce(() => toPrice(row, row.lastAtMs, sums.toMs))}>{t("models.price.set")}</button>}
      {opened && <Look row={row} sums={sums} id={id} />}
    </li>
  );
}
