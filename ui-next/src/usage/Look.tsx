import { formatCost, formatPrice, underCent } from "../format/money";
import { providerWords } from "../format/names";
import { useTimes } from "../format/times";
import { formatTokens } from "../format/tokens";
import { pressOnce } from "../press/press-once";
import type { UsageSums } from "../protocol/wire";
import { harnessWords } from "../sidebar/rows";
import { t } from "../strings/strings";
import { CountAs } from "./CountAs";
import { modelKey, oneNumber, toPrice, type UsedModel } from "./used-model";
import { allTokens, costWords, joined, modelWords, sharesWords } from "./words";
import controls from "../settings/SettingsBody.module.css";
import styles from "./Usage.module.css";

// A closer look at one model (PROVIDER-LOOK-01): what it used and cost by kind, its share of all, and its price. All of it comes with the sums, so
// opening one asks for nothing.

const KINDS = { newInput: "models.price.newInput", storing: "models.price.storing", stored: "models.price.stored", output: "models.price.output" } as const;
const KIND = Object.keys(KINDS) as (keyof typeof KINDS)[];

function priceWords({ newInput, output }: { readonly newInput: number | null; readonly output: number | null }): string | null {
  if (newInput === null) return output === null ? null : t("models.price.shortOutput", { output: formatPrice(output) });
  return output === null ? t("models.price.shortInput", { newInput: formatPrice(newInput) }) : t("models.price.short", { newInput: formatPrice(newInput), output: formatPrice(output) });
}

export function Look({ row, sums, id }: { readonly row: UsedModel; readonly sums: UsageSums; readonly id: string }) {
  const times = useTimes();
  const { harness, tokens, cost, turns, noCost, onPlan, price } = row, all = allTokens(tokens), named = harnessWords(harness);
  // The four kinds stand apart only where the cost does too, or there is none. What came as one number is in the sum alone.
  const kinds = KIND.filter(kind => tokens[kind] > 0), state = cost.amount === null ? "no-price" : cost.kinds === null ? "sum" : "split";
  const million = cost.amount !== null && cost.tokens > 0 ? (cost.amount / cost.tokens) * 1e6 : null;
  // Where the harness names the cost, or gave one number for all tokens, a price of the person's own would change nothing here.
  const matters = !oneNumber(row) && !(price?.by === "harness" && cost.amount !== null), its = price === null || price.by === "harness" ? null : price, says = its && priceWords(its);
  return (
    <div id={id} className={styles.look} data-tb="models.look" data-tb-model={modelKey(row)} data-tb-state={state}>
      <div>
        <p data-tb="models.lookLine" data-tb-says="share">{sharesWords(row, sums)}</p>
        {cost.amount !== null && sums.models.some(each => each.cost.amount === null) && <small>{t("models.look.shareKnown")}</small>}
      </div>
      <table>
        <thead><tr><td /><th scope="col">{t("models.look.tokens")}</th><th scope="col">{t("models.look.cost")}</th></tr></thead>
        <tbody>
          {kinds.map(kind => (
            <tr key={kind} data-tb="models.lookKind" data-tb-kind={kind}>
              <th scope="row">{t(KINDS[kind])}</th>
              <td data-tb-data="">{formatTokens(tokens[kind])}</td>
              <td data-tb-data="">{state === "sum" ? null : costWords({ amount: cost.kinds && cost.kinds[kind], about: true })}</td>
            </tr>
          ))}
          <tr data-tb="models.lookKind" data-tb-kind="sum">
            <th scope="row">{t("models.look.sum")}</th>
            <td data-tb-data="">{formatTokens(all)}</td>
            <td data-tb-data="">{costWords(cost)}</td>
          </tr>
        </tbody>
      </table>
      <div className={styles.facts}>
        {state === "sum" && <p>{t("models.look.oneSum", { harness: named })}</p>}
        {noCost > 0 && cost.amount !== null && <p data-tb="models.lookLine" data-tb-says="noCost">{t("models.look.noCost", { count: noCost })}</p>}
        {oneNumber(row) && cost.amount === null && <p>{t("models.price.oneNumber", { harness: named })}</p>}
        {onPlan > 0 && <p data-tb="models.lookLine" data-tb-says="plan">{onPlan >= turns ? t("models.look.plan") : t("models.look.planSome", { count: onPlan })}</p>}
        {million !== null && <p data-tb="models.lookLine" data-tb-says="million">{t(cost.about ? "models.look.millionAbout" : "models.look.million", { amount: million > 0 && underCent(million) ? formatPrice(Number(million.toPrecision(2))) : formatCost(million) })}</p>}
        {turns > 0 && <p data-tb="models.lookLine" data-tb-says="turns">{t("models.look.turns", { count: turns, time: times.past(row.lastAtMs, sums.toMs) })}</p>}
        {matters && (
          <p data-tb="models.lookPrice" data-tb-by={its?.by ?? "none"}>
            {its === null ? t("models.price.none") : (
              <>
                {says !== null && <span>{says}</span>}{" "}
                <small>{its.by === "yours" ? t("models.price.yours") : t("models.price.public", { provider: providerWords(its.maker ?? ""), date: times.date(Date.parse(`${sums.pricesAsOf}T00:00:00`), sums.toMs) })}</small>
              </>
            )}{" "}
            {row.id !== null && <button type="button" className={controls.link} data-tb="models.setPrice" onClick={pressOnce(() => toPrice(row, row.lastAtMs, sums.toMs))}>{t(its === null ? "models.price.set" : "models.price.change")}</button>}
          </p>
        )}
        {row.countedIn.length > 0 && <p data-tb="models.lookLine" data-tb-says="counted">{t(row.countedIn.length === 1 ? "models.look.counted" : "models.look.countedMany", { names: joined(row.countedIn.map(modelWords)) })}</p>}
        {row.id !== null && row.countedIn.length === 0 && <CountAs of={{ harness, provider: row.provider, id: row.id }} />}
      </div>
    </div>
  );
}
