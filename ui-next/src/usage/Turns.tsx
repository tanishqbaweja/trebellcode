import { useId, useMemo } from "react";
import { useStore } from "zustand";
import { useKnownProfiles } from "../app/harness-choices";
import { providerWords } from "../format/names";
import { useTimes } from "../format/times";
import { formatTokens } from "../format/tokens";
import { pressOnce } from "../press/press-once";
import type { LatestTurns, UsageSums } from "../protocol/wire";
import { useEntryKeys } from "../settings/entries";
import { ReadFailed, useSlow } from "../settings/read";
import type { ReadOf } from "../settings/reads";
import { appSidebarSource } from "../sidebar/app-source";
import { harnessWords } from "../sidebar/rows";
import { trebellStore } from "../store/store";
import { t } from "../strings/strings";
import { closeUsage } from "./open";
import { isBefore, latestTurns, usageLook, type Picked } from "./reads";
import { openRows, toggleRow, useOpenRow } from "./rows";
import { placeWords } from "./Used";
import { costWords, joined, modelWords } from "./words";
import controls from "../settings/SettingsBody.module.css";
import styles from "./Usage.module.css";

// The latest turns (USAGE-TURNS-01): one row for each, which opens to its models with what each used and cost.

type Turn = LatestTurns["turns"][number];
type Places = UsageSums["places"];
const KINDS = { newInput: "models.price.newInput", storing: "models.price.storing", stored: "models.price.stored", output: "models.price.output", whole: "models.look.tokens" } as const;

/** Leaves Usage for a thread, at one of its turns. */
function openAt(threadId: string, turnId: string | null): void {
  closeUsage();
  if (turnId !== null) trebellStore.getState().openAtTurn(threadId, turnId);
  appSidebarSource().openThread(threadId);
}

export function Turns({ read, places }: { readonly read: ReadOf<Picked<LatestTurns>>; readonly places: Places }) {
  const look = useStore(usageLook), { turn: open } = useStore(openRows), answer = read.answer?.answer ?? null;
  const slow = useSlow(read.reading && answer === null);
  const turns = useMemo(() => answer?.turns ?? [], [answer]);
  const keys = turns.map(({ id }) => id), { list, stop } = useEntryKeys(keys);
  useOpenRow("turn", answer && open, keys);
  // A harness with several profiles is named with the one that ran.
  const profiles = useKnownProfiles(turns.length > 0);
  const ranIn = ({ harness, profile }: Turn): string => {
    const known = profiles.filter(each => each.harness === harness), its = known.length > 1 ? known.find(({ id }) => id === profile) : undefined;
    return its ? t("start.harness.named", { harness: harnessWords(harness), profile: its.name }) : harnessWords(harness);
  };
  const several = places.length > 1 || turns.some(({ place }) => place !== turns[0]!.place);
  return (
    <>
      {read.failed !== null && <ReadFailed words={t("usage.latest.failed")} reason={read.failed} reading={read.reading} onRetry={() => void latestTurns.read()} />}
      {answer === null && slow && read.failed === null && <p className={styles.quiet} role="status" data-tb="settings.reading">{t("usage.latest.reading")}</p>}
      {answer !== null && turns.length === 0 && <p className={styles.quiet} data-tb="usage.none">{t("usage.used.nothing")}</p>}
      {turns.length > 0 && (
        <div className={isBefore(read.answer, look) ? styles.before : undefined}>
          <div className={several ? `${styles.turns} ${styles.several}` : styles.turns}>
            <div className={styles.heads}>
              <span>{t("usage.chart.when")}</span><span>{t("usage.latest.thread")}</span>{several && <span>{t("usage.place")}</span>}<span>{t("start.harness")}</span><span>{t("settings.section.models")}</span><span>{t("models.look.tokens")}</span><span>{t("models.look.cost")}</span>
            </div>
            <ul {...list} className={styles.rows} data-tb-list="turns" aria-labelledby="tb-usage-turns">
              {turns.map(turn => <Row key={turn.id} turn={turn} ran={ranIn(turn)} place={several ? (places.find(({ id }) => id === turn.place) ?? { id: turn.place, name: null }) : null} opened={open === turn.id} stop={stop === turn.id} />)}
            </ul>
          </div>
          {answer!.all > turns.length && <p className={styles.line} data-tb="usage.newest">{t("usage.latest.newest", { shown: turns.length, all: answer!.all })}</p>}
        </div>
      )}
    </>
  );
}

function Row({ turn, ran, place, opened, stop }: { readonly turn: Turn; readonly ran: string; readonly place: Places[number] | null; readonly opened: boolean; readonly stop: boolean }) {
  const times = useTimes(), { id, kind, threadId, turnId, title, atMs, tokens, cost, models } = turn, body = useId();
  const names = kind === "compaction" ? t("usage.latest.compaction") : kind === "text" ? t("usage.latest.text") : null;
  return (
    <li data-tb-entry={id}>
      <button type="button" className={styles.row} tabIndex={stop ? 0 : -1} data-tb="usage.turn" data-tb-turn-id={turnId ?? undefined} data-tb-kind={kind} aria-expanded={opened} aria-controls={opened ? body : undefined} onClick={pressOnce(() => toggleRow("turn", id))}>
        <span data-tb-data="">{times.past(atMs, Date.now())}</span>
        <span className={styles.name}>
          {names !== null && <span>{names}</span>}
          {title !== null ? <span className={names === null ? undefined : styles.under} data-tb-data="">{title || t("sidebar.row.untitled")}</span> : (threadId !== null || names === null) && <span className={names === null ? undefined : styles.under}>{t("usage.latest.gone")}</span>}
        </span>
        {place && <span>{placeWords(place)}</span>}
        <span>{ran}</span>
        <span data-tb-data="">{joined([...new Set(models.map(({ name }) => modelWords(name)))])}</span>
        <span data-tb-data="">{formatTokens(tokens)}</span>
        <span className={styles.cost} data-tb-data="">{costWords(cost)}</span>
      </button>
      {opened && (
        <div id={body} className={styles.look}>
          {models.map((model, at) => (
            <div key={at} className={styles.used} data-tb="usage.turnModel" data-tb-model={model.id ?? ""}>
              <p>
                {model.name === null ? <span>{modelWords(null)}</span> : <span data-tb-data="">{model.name}</span>}
                {model.provider !== null && <small>{providerWords(model.provider)}</small>}
                {model.counts !== "itself" && <small data-tb="usage.turnCounts">{model.counts === "not" ? t("models.countAs.not") : t("models.countAs.as", { model: model.as ?? "" })}</small>}
              </p>
              <dl>
                {(Object.keys(KINDS) as (keyof typeof KINDS)[]).filter(each => model.tokens[each] > 0).map(each => <div key={each}><dt>{t(KINDS[each])}</dt><dd data-tb-data="">{formatTokens(model.tokens[each])}</dd></div>)}
                <div><dt>{t("models.look.cost")}</dt><dd data-tb-data="">{costWords(model.cost)}</dd></div>
              </dl>
            </div>
          ))}
          {threadId !== null && title !== null && <button type="button" className={controls.link} data-tb="usage.turnOpen" onClick={pressOnce(() => openAt(threadId, kind === "turn" ? turnId : null))}>{t("usage.latest.open")}</button>}
        </div>
      )}
    </li>
  );
}
