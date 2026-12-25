import { useId, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent, type RefObject } from "react";
import { CaretDownIcon } from "@phosphor-icons/react/dist/csr/CaretDown";
import { CaretRightIcon } from "@phosphor-icons/react/dist/csr/CaretRight";
import { useStore } from "zustand";
import { formatPrice } from "../format/money";
import { language, useTimes, type Times } from "../format/times";
import { formatTokens } from "../format/tokens";
import { pressOnce } from "../press/press-once";
import type { UsageSums } from "../protocol/wire";
import { harnessWords } from "../sidebar/rows";
import { t } from "../strings/strings";
import { ADDED, amountOf, barsFor, drawBar, firstDayOf, inOrder, labelled, partOf, scaleOf, together, widthOf, type Bar, type By, type Spent, type Unit } from "./bars";
import { setLook, usageLook } from "./reads";
import { costWords, joined } from "./words";
import tooltip from "../sidebar/Tooltip.module.css";
import styles from "./Usage.module.css";

// The chart of Usage (USAGE-CHART-01): a bar for each hour, day, week or month, split by harness, with the names over it, a tooltip at each bar and
// the same numbers as a table. The bars are drawn in whole pixels, so the chart is as high as this says and knows its width.

const HEIGHT_PX = 160;
/** The room for the numbers beside the bars, and what the card keeps around both. */
const SCALE_PX = 72;
/** The least room from one day under the bars to the next. */
const DAY_PX = 84;
const HEADINGS = { hour: "usage.chart.hour", day: "usage.chart.day", week: "usage.chart.week", month: "usage.chart.month" } as const satisfies Readonly<Record<By, string>>;

const partWords = (part: string): string => (part === ADDED ? t("usage.chart.added") : harnessWords(part));
const spentWords = (spent: Spent, unit: Unit): string => (unit === "tokens" ? formatTokens(spent.tokens) : costWords({ amount: spent.cost, about: spent.about }));

/** What stretch of time a bar stands for. */
function stretchWords(times: Times, by: By, bars: readonly Bar[], at: number, now: number): string {
  const { startMs } = bars[at]!, next = bars[at + 1];
  if (by === "hour") return times.past(startMs, now);
  if (by === "month") return times.month(startMs);
  if (by === "week") return times.days(startMs, next ? next.startMs - 1 : now, now);
  return new Date(startMs).getFullYear() === new Date(now).getFullYear() ? times.day(startMs) : times.date(startMs, now);
}

/** How wide an element's inside is, from its first drawing on. */
function useWidth(): readonly [ref: (element: HTMLElement | null) => (() => void) | undefined, width: number] {
  const [width, setWidth] = useState(840);
  const [ref] = useState(() => (element: HTMLElement | null) => {
    if (!element) return undefined;
    const look = (): void => setWidth(element.clientWidth);
    look();
    const watcher = new ResizeObserver(look);
    watcher.observe(element);
    return () => watcher.disconnect();
  });
  return [ref, width];
}

export function Chart({ sums }: { readonly sums: UsageSums }) {
  const { unit, hidden, table } = useStore(usageLook);
  const heading = useId();
  const [card, width] = useWidth();
  const room = width - SCALE_PX, first = firstDayOf(language());
  const { by, bars } = useMemo(() => barsFor(sums, room, first), [sums, room, first]);
  const present = useMemo(() => inOrder(new Set(bars.flatMap(({ harnesses }) => Object.keys(harnesses)))), [bars]);
  const parts = [...new Set(present.map(partOf))], shown = present.filter(harness => !hidden.includes(partOf(harness))), out = parts.filter(part => hidden.includes(part));
  const noPrice = unit === "tokens" ? 0 : bars.reduce((count, { harnesses }) => count + shown.reduce((sum, harness) => sum + (harnesses[harness]?.noPrice ?? 0), 0), 0);
  const Caret = table ? CaretDownIcon : CaretRightIcon;
  return (
    <div className={styles.chart}>
      <div className={styles.over}>
        <h4 id={heading}>{t(HEADINGS[by])}</h4>
        <ul className={styles.names}>
          {parts.map(part => (
            <li key={part}>
              <button type="button" data-tb="usage.chartName" data-tb-harness={part} aria-pressed={!hidden.includes(part)}
                onClick={pressOnce(() => setLook({ hidden: hidden.includes(part) ? hidden.filter(each => each !== part) : [...hidden, part] }))}><i className={styles.colour} data-tb-harness={part} />{partWords(part)}</button>
            </li>
          ))}
        </ul>
      </div>
      <div ref={card} className={styles.card} data-tb="usage.chart" data-tb-by={by} data-tb-unit={unit}>
        {parts.length === 0 ? <p className={styles.nothing} data-tb="usage.none">{t("usage.used.nothing")}</p>
          : shown.length === 0 ? <p className={styles.nothing}>{t("usage.chart.allHidden")}</p>
          : <Bars by={by} bars={bars} shown={shown} unit={unit} room={room} heading={heading} now={sums.toMs} />}
      </div>
      {out.length > 0 && <p className={styles.line} role="status" data-tb="usage.chartLine" data-tb-says="hidden">{t("usage.chart.hidden", { names: joined(out.map(partWords)) })}</p>}
      {noPrice > 0 && <p className={styles.line} data-tb="usage.chartLine" data-tb-says="noPrice">{t("usage.chart.noPrice", { count: noPrice })}</p>}
      {shown.length > 0 && (
        <>
          <button type="button" id={`${heading}n`} className={styles.fold} data-tb="usage.numbers" aria-expanded={table} aria-controls={table ? `${heading}t` : undefined} onClick={pressOnce(() => setLook({ table: !table }))}>
            <Caret aria-hidden="true" focusable="false" />{t("usage.chart.numbers")}
          </button>
          {table && <Numbers id={`${heading}t`} labelledBy={`${heading}n`} by={by} bars={bars} shown={shown} unit={unit} now={sums.toMs} />}
        </>
      )}
    </div>
  );
}

interface Shown {
  readonly by: By;
  readonly bars: readonly Bar[];
  /** The harnesses in it, in their order. */
  readonly shown: readonly string[];
  readonly unit: Unit;
  readonly now: number;
}
const spentIn = ({ harnesses }: Bar, shown: readonly string[]): readonly (readonly [harness: string, spent: Spent])[] => shown.flatMap(harness => (harnesses[harness] ? [[harness, harnesses[harness]] as const] : []));

function Bars({ by, bars, shown, unit, room, heading, now }: Shown & { readonly room: number; readonly heading: string }) {
  const times = useTimes(), tip = useId(), group = useRef<HTMLDivElement>(null);
  /** The bar the tooltip stands at, by the pointer or the keyboard. */
  const [at, setAt] = useState<number | null>(null);
  /** The bar Tab comes to: the newest, until the arrows went to another. */
  const [stop, setStop] = useState<number | null>(null);
  const all = useMemo(() => bars.map(bar => {
    const amounts: Record<string, number> = {};
    for (const [harness, spent] of spentIn(bar, shown)) amounts[partOf(harness)] = (amounts[partOf(harness)] ?? 0) + amountOf(spent, unit);
    return { amounts, sum: Object.values(amounts).reduce((sum, amount) => sum + amount, 0) };
  }), [bars, shown, unit]);
  const marks = scaleOf(Math.max(...all.map(({ sum }) => sum)), unit === "tokens"), top = marks.at(-1)!, steps = Math.max(1, marks.length - 1);
  const { place, bar: wide } = widthOf(room, bars.length), last = bars.length - 1, stands = at !== null && at <= last ? at : null;
  const keys = (event: KeyboardEvent): void => {
    if (event.key === "Escape" && stands !== null) {
      event.preventDefault();
      event.stopPropagation();
      return setAt(null);
    }
    const on = stop ?? last, to = { ArrowLeft: on - 1, ArrowRight: on + 1, Home: 0, End: last }[event.key];
    if (to === undefined) return;
    event.preventDefault();
    (group.current!.children[Math.max(0, Math.min(last, to))] as HTMLElement).focus();
  };
  const barIn = (target: EventTarget): number => [...group.current!.children].indexOf((target as Element).closest('[data-tb="usage.bar"]')!);
  const over = ({ target }: PointerEvent): void => { const found = barIn(target); setAt(found < 0 ? null : found); };
  return (
    <div className={styles.plot} style={{ gridTemplateRows: `repeat(${String(steps)}, ${String(HEIGHT_PX / steps)}px) auto` }}>
      {marks.map((mark, up) => <div key={mark} className={styles.mark} style={{ gridRow: steps + 1 - up }} aria-hidden="true"><span data-tb-data="" data-tb="usage.mark">{unit === "tokens" ? formatTokens(mark) : formatPrice(mark)}</span></div>)}
      <div ref={group} className={styles.bars} role="group" aria-labelledby={heading} style={{ gridRow: `1 / ${String(steps + 1)}` }} onPointerMove={over} onPointerLeave={() => setAt(null)} onKeyDown={keys}
        onFocus={event => { const found = barIn(event.target); setStop(found); setAt(found); }} onBlur={() => { setAt(null); setStop(null); }}>
        {bars.map((bar, index) => (
          <div key={bar.startMs} role="img" style={{ width: place }} tabIndex={index === (stop ?? last) ? 0 : -1} data-tb="usage.bar" data-tb-start={bar.startMs} aria-label={stretchWords(times, by, bars, index, now)} aria-describedby={index === stands ? tip : undefined}>
            {drawBar(all[index]!.amounts, top, HEIGHT_PX).toReversed().map(({ part, height }) => <i key={part} className={styles.colour} style={{ width: wide, height }} data-tb="usage.barPart" data-tb-harness={part} />)}
          </div>
        ))}
      </div>
      <div className={styles.days} style={{ gridRow: steps + 1, width: place * bars.length }} aria-hidden="true">
        {labelled(bars.length, place, DAY_PX).map(index => {
          const { startMs } = bars[index]!, wideEnough = place >= DAY_PX;
          // The first and the last stay within the bars, where a bar's own place has no room for its day.
          return <span key={startMs} data-tb-data="" data-tb-end={wideEnough ? undefined : index === 0 ? "first" : index === last ? "last" : undefined} style={{ left: (index + (wideEnough || (index !== 0 && index !== last) ? 0.5 : index === 0 ? 0 : 1)) * place }}>
            {by === "hour" ? times.clock(startMs) : by === "month" ? times.month(startMs) : times.date(startMs, now)}
          </span>;
        })}
      </div>
      {stands !== null && <Tip id={tip} bars={group} at={stands} words={stretchWords(times, by, bars, stands, now)} spent={spentIn(bars[stands]!, shown)} unit={unit} />}
    </div>
  );
}

/** What a bar stands for, its sum, and each harness with its amount, in the order they stand in the bar. It stands beside the bar, over all else. */
function Tip({ id, bars, at, words, spent, unit }: { readonly id: string; readonly bars: RefObject<HTMLElement | null>; readonly at: number; readonly words: string; readonly spent: readonly (readonly [string, Spent])[]; readonly unit: Unit }) {
  const box = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const tip = box.current!, bar = bars.current!.children[at]!.getBoundingClientRect(), { width, height } = tip.getBoundingClientRect(), gap = 8;
    const left = bar.right + gap + width <= window.innerWidth - gap ? bar.right + gap : Math.max(gap, bar.left - gap - width);
    tip.style.transform = `translate(${String(Math.round(left))}px, ${String(Math.round(Math.max(gap, Math.min(bar.top, window.innerHeight - height - gap))))}px)`;
    tip.style.visibility = "visible";
  });
  return (
    <div ref={box} id={id} className={`${tooltip.tip} ${styles.tip}`} role="tooltip" data-tb="tooltip">
      <span data-tb-data="">{words}</span>
      <b data-tb-data="">{spentWords(together(spent.map(([, each]) => each)), unit)}</b>
      {spent.toReversed().map(([harness, each]) => (
        <span key={harness} className={styles.tipRow}>
          <i className={styles.colour} data-tb-harness={partOf(harness)} />
          <b data-tb-data="">{spentWords(each, unit)}</b>
          <span>{harnessWords(harness)}</span>
        </span>
      ))}
    </div>
  );
}

/** The bars that have something as a table, the newest first. */
function Numbers({ id, labelledBy, by, bars, shown, unit, now }: Shown & { readonly id: string; readonly labelledBy: string }) {
  const times = useTimes();
  const rows = bars.map((bar, at) => ({ at, spent: spentIn(bar, shown) })).filter(({ spent }) => spent.length > 0).toReversed();
  return (
    <div id={id} className={styles.table} role="region" aria-labelledby={labelledBy} tabIndex={0}>
      <table>
        <thead>
          <tr><th scope="col">{t("usage.chart.when")}</th>{shown.map(harness => <th key={harness} scope="col">{harnessWords(harness)}</th>)}<th scope="col">{t("models.look.sum")}</th></tr>
        </thead>
        <tbody>
          {rows.map(({ at, spent }) => (
            <tr key={bars[at]!.startMs}>
              <th scope="row" data-tb-data="">{stretchWords(times, by, bars, at, now)}</th>
              {shown.map(harness => { const its = spent.find(([each]) => each === harness)?.[1]; return <td key={harness} data-tb-data="">{its && spentWords(its, unit)}</td>; })}
              <td data-tb-data="">{spentWords(together(spent.map(([, each]) => each)), unit)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
