import { useId, useState, type ReactNode } from "react";
import { CaretDownIcon } from "@phosphor-icons/react/dist/csr/CaretDown";
import { useStore } from "zustand";
import { Picker } from "../composer/Picker";
import { pressOnce } from "../press/press-once";
import type { UsageSums } from "../protocol/wire";
import { Choice } from "../settings/controls";
import { ReadFailed, useSlow } from "../settings/read";
import type { ReadOf } from "../settings/reads";
import { t } from "../strings/strings";
import { Chart } from "./Chart";
import { Models } from "./Models";
import { HERE, isBefore, setLook, USAGE_TIMES, usageLook, usageSums, type Picked, type UsageTime } from "./reads";
import { toPrice } from "./used-model";
import { figuresOf, type Figure } from "./words";
import controls from "../settings/SettingsBody.module.css";
import styles from "./Usage.module.css";

// What the turns of a time and a place used and cost (USAGE-USED-01): what is picked, six figures, the chart and the models.

const TIME: Readonly<Record<UsageTime, () => string>> = {
  "24h": () => t("usage.time.hours", { count: 24 }), "7d": () => t("usage.time.days", { count: 7 }), "30d": () => t("usage.time.days", { count: 30 }), "90d": () => t("usage.time.days", { count: 90 }),
  "1y": () => t("usage.time.years", { count: 1 }), all: () => t("usage.time.all"),
};
type Place = UsageSums["places"][number];
/** What a place is called. A system that was removed goes on under its last name. */
export const placeWords = ({ id, name }: Place): ReactNode => (id === HERE ? t("settings.thisComputer") : <span data-tb-data="">{name ?? id}</span>);

/** One of several values, picked from a list under its name. */
function Pick({ hook, name, value, options, onPick }: { readonly hook: string; readonly name: string; readonly value: string; readonly options: readonly { readonly value: string; readonly words: ReactNode }[]; readonly onPick: (value: string) => void }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  return (
    <div className={styles.choice}>
      <span id={id}>{name}</span>
      <Picker hook={hook} data={{ "data-tb-value": value }} look={styles.picker} labelledBy={`${id} ${id}v`} listName={name} open={open} onOpen={setOpen}
        options={options.map(({ value: each, words }) => ({ value: each, checked: each === value, hook: "settings.option", data: { "data-tb-value": each }, children: words }))}
        onPick={next => { onPick(next); return false; }}>
        <span id={`${id}v`}>{options.find(each => each.value === value)?.words}</span>
        <CaretDownIcon aria-hidden="true" focusable="false" />
      </Picker>
    </div>
  );
}
const EVERYWHERE = "";
function Choices({ places }: { readonly places: readonly Place[] }) {
  const { time, place, unit } = useStore(usageLook);
  const id = useId();
  // One that is picked stays offered, also where no turn of it is known any more.
  const known = place === null || places.some(each => each.id === place) ? places : [...places, { id: place, name: null }];
  return (
    <div className={styles.choices}>
      <Pick hook="usage.time" name={t("usage.time")} value={time} options={USAGE_TIMES.map(each => ({ value: each, words: TIME[each]() }))} onPick={next => setLook({ time: next as UsageTime })} />
      {known.some(each => each.id !== HERE) && (
        <Pick hook="usage.place" name={t("usage.place")} value={place ?? EVERYWHERE} options={[{ value: EVERYWHERE, words: t("usage.place.all") }, ...known.map(each => ({ value: each.id, words: placeWords(each) }))]}
          onPick={next => setLook({ place: next === EVERYWHERE ? null : next })} />
      )}
      <div className={styles.choice} data-tb="usage.unit" data-tb-value={unit}>
        <span id={id}>{t("usage.unit")}</span>
        <Choice control={UNIT} value={unit} name={t("usage.unit")} labelledBy={id} off={false} onChange={next => setLook({ unit: next === "tokens" ? next : "cost" })} />
      </div>
    </div>
  );
}
const UNIT = { kind: "choice", options: [{ value: "cost", name: "models.look.cost" }, { value: "tokens", name: "models.look.tokens" }] } as const;

const NAMES = { cost: "models.look.cost", tokens: "models.look.tokens", newInput: "models.price.newInput", stored: "models.price.stored", output: "models.price.output", turns: "usage.turns" } as const satisfies Readonly<Record<Figure["id"], string>>;

function Figures({ sums }: { readonly sums: UsageSums }) {
  const lacking = sums.noPrice.models.find(({ id }) => id !== null);
  return (
    <dl className={styles.figures}>
      {figuresOf(sums).map(({ id, value, lines }) => (
        <div key={id} data-tb="usage.figure" data-tb-figure={id}>
          <dt>{t(NAMES[id])}</dt>
          <dd className={styles.value} data-tb-data="">{value}</dd>
          {lines.map(({ says, state, words }) => (
            <dd key={says} data-tb="usage.figureLine" data-tb-says={says} data-tb-state={state}>
              {words}
              {says === "noPrice" && lacking && <>{" "}<button type="button" className={controls.link} data-tb="models.setPrice" onClick={pressOnce(() => toPrice(lacking, sums.fromMs, sums.toMs))}>{t("models.price.set")}</button></>}
            </dd>
          ))}
        </div>
      ))}
    </dl>
  );
}

export function Used({ read }: { readonly read: ReadOf<Picked<UsageSums>> }) {
  const look = useStore(usageLook), sums = read.answer?.answer ?? null;
  const slow = useSlow(read.reading && sums === null);
  // Before the first turn ever there is nothing to pick from.
  const never = sums !== null && sums.records.count === 0 && sums.turns === 0;
  return (
    <>
      {!never && <Choices places={sums?.places ?? []} />}
      {read.failed !== null && <ReadFailed words={t("usage.used.failed")} reason={read.failed} reading={read.reading} onRetry={() => void usageSums.read()} />}
      {sums === null ? slow && read.failed === null && <p className={styles.quiet} role="status" data-tb="settings.reading">{t("usage.used.reading")}</p> : never ? <p className={styles.quiet} data-tb="usage.none">{t("usage.used.never")}</p> : (
        <div className={isBefore(read.answer, look) ? styles.before : undefined}>
          <Figures sums={sums} />
          <Chart sums={sums} />
          <Models sums={sums} />
        </div>
      )}
    </>
  );
}
