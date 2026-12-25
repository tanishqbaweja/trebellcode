import { useState, type ReactNode } from "react";
import { CaretDownIcon } from "@phosphor-icons/react/dist/csr/CaretDown";
import { CaretRightIcon } from "@phosphor-icons/react/dist/csr/CaretRight";
import { useStore } from "zustand";
import { providerWords } from "../../format/names";
import { useTimes } from "../../format/times";
import type { HarnessStatus } from "../../harness/status";
import { stateAbout, stateWord } from "../../harness/words";
import { pressOnce } from "../../press/press-once";
import { harnessWords } from "../../sidebar/rows";
import { t } from "../../strings/strings";
import type { OwnControl } from "../parts";
import { ReadFailed, useSlow } from "../read";
import { createReads, useReads } from "../reads";
import { askSettings } from "../values";
import styles from "../SettingsBody.module.css";
import own from "./About.module.css";

// How each harness is, with the last lines it wrote (SETTINGS-REPORT-01). As it opens no harness is started for it: Refresh asks each again.

interface Line {
  readonly atMs: number;
  readonly from: string;
  readonly text: string;
}
type Harness = Pick<HarnessStatus, "state" | "why" | "note" | "checkedAtMs"> & {
  readonly harness: string;
  readonly profile: string;
  readonly name: string;
  readonly version: string | null;
  readonly detail: string | null;
  readonly pid: number | null;
  readonly lines: readonly Line[];
  readonly record: string | null;
};
interface Health {
  readonly harnesses: readonly Harness[];
  readonly provider: { readonly id: string; readonly state: "ready" | "no-key" | "key-refused"; readonly detail: string | null; readonly checkedAtMs: number | null };
  readonly trebell: readonly Line[];
}
let fresh = false;
const health = createReads(async () => {
  const asks = fresh;
  fresh = false;
  return (await askSettings((url, init) => fetch(url, init), `/api/about/health${asks ? "?fresh=1" : ""}`)) as Health;
});
const refresh = (): void => { fresh = true; void health.read(); };

function Entry({ id, name, state, about, said = null, lines, notes, data }: {
  readonly id: string;
  readonly name: string;
  /** Its state's word, its version, its process and when it was looked at. */
  readonly state: readonly (string | null)[];
  readonly about?: string | null;
  readonly said?: string | null;
  readonly lines: readonly Line[];
  readonly notes: readonly string[];
  readonly data: Readonly<Record<string, string>>;
}) {
  const times = useTimes();
  const [open, setOpen] = useState(false);
  const Caret = open ? CaretDownIcon : CaretRightIcon;
  let body: ReactNode = null;
  if (open) {
    body = (
      <div id={`tb-health-${id}`} className={own.licence}>
        {about && <p>{about}</p>}
        {said && <p data-tb-data="">{said}</p>}
        {lines.length === 0 ? <p>{t("settings.about.health.good")}</p> : (
          <ol className={own.log} tabIndex={0} aria-label={name}>
            {lines.map(({ atMs, text }, at) => <li key={at} data-tb="about.logLine"><time dateTime={new Date(atMs).toISOString()} data-tb-data="">{times.log(atMs)}</time><span data-tb-data="">{text}</span></li>)}
          </ol>
        )}
        {notes.map(note => <p key={note} className={styles.quiet}>{note}</p>)}
      </div>
    );
  }
  return (
    <li className={own.package} data-tb="about.healthItem" {...data}>
      <button type="button" aria-expanded={open} aria-controls={open ? `tb-health-${id}` : undefined} onClick={pressOnce(() => setOpen(!open))}>
        <Caret aria-hidden="true" focusable="false" /><span>{name}</span>{state.map((word, at) => word !== null && <small key={at}>{word}</small>)}
      </button>
      {body}
    </li>
  );
}

function notesOf({ harness, record }: Harness): readonly string[] {
  const name = harnessWords(harness);
  return [
    harness === "native" ? t("settings.about.health.native") : t("settings.about.health.harness", { harness: name }),
    ...(harness === "codex" ? [t("settings.about.health.codex")] : []),
    ...(record === null ? [] : [t("settings.about.health.record", { harness: name, folder: record })]),
  ];
}

export function RefreshHealth({ labelledBy }: OwnControl) {
  const { reading } = useStore(health.store);
  const slow = useSlow(reading);
  return (
    <button type="button" className={styles.link} data-tb="about.healthRefresh" aria-describedby={labelledBy} aria-disabled={reading || undefined} onClick={pressOnce(() => { if (!reading) refresh(); })}>
      {t(reading && slow ? "action.refresh.doing" : "action.refresh")}
    </button>
  );
}

export function HealthList() {
  const { answer, reading, failed } = useReads(health);
  const times = useTimes();
  const looked = (atMs: number | null): string | null => (atMs === null ? null : t("settings.readAt", { time: times.clock(atMs) }));
  return (
    <div className={own.stands} data-tb="about.health">
      {failed !== null && <ReadFailed words={t("settings.about.health.failed")} reason={failed} reading={reading} onRetry={answer === null ? () => void health.read() : refresh} />}
      {answer === null && failed === null && <p className={styles.quiet} role="status" data-tb="settings.reading">{t("settings.about.health.reading")}</p>}
      {answer && (
        <ul className={styles.plain}>
          {answer.harnesses.map(entry => {
            const { profile, harness, name, version, state, pid, checkedAtMs, lines, detail } = entry, { words, said } = stateAbout({ ...entry, detail } as unknown as HarnessStatus, name, null);
            return <Entry key={profile} id={profile} name={harness === "native" ? harnessWords(harness) : name} state={[stateWord({ state }), version, pid === null ? null : t("settings.about.health.process", { number: String(pid) }), looked(checkedAtMs)]} about={words} said={said} lines={lines} notes={notesOf(entry)} data={{ "data-tb-harness": harness, "data-tb-state": state }} />;
          })}
          <Entry id="provider" name={providerWords(answer.provider.id)} state={[stateWord({ state: answer.provider.state }), looked(answer.provider.checkedAtMs)]} said={answer.provider.detail} lines={answer.harnesses.find(({ harness }) => harness === "native")?.lines ?? []} notes={[t("settings.about.health.native")]} data={{ "data-tb-provider": answer.provider.id, "data-tb-state": answer.provider.state }} />
          <Entry id="trebell" name={t("settings.about.health.trebell")} state={[]} lines={answer.trebell} notes={[]} data={{ "data-tb-harness": "trebell" }} />
        </ul>
      )}
    </div>
  );
}
