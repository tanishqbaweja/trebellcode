import { useEffect, useState } from "react";
import { formatSize } from "../../format/sizes";
import { HarnessAbout, HarnessTip } from "../../harness/HarnessAbout";
import { learnStatus } from "../../harness/status";
import { pressOnce } from "../../press/press-once";
import { harnessList } from "../../settings/harnesses/list";
import { JobLine } from "../../settings/job/JobAction";
import { CHANGED, SECTIONS } from "../../settings/sections";
import { RailResults, SectionBody, SettingsList } from "../../settings/SettingsBody";
import { PARTS, PartsContext, type OwnControl } from "../../settings/parts";
import { Key, type HeldKey } from "../../settings/key/Key";
import type { Setting } from "../../settings/table";
import { settingsValues } from "../../settings/values";
import { t } from "../../strings/strings";
import styles from "../Gallery.module.css";
import { Failure, InstallWay, Newer } from "../../settings/harnesses/install";
import { SAMPLE_FAILURES, SAMPLE_LIST, SAMPLE_STATES, SAMPLE_UPDATES } from "./harness-samples";
import { drawSamplePrices } from "./price-samples";
import { drawSampleStorage, SAMPLE_JOBS, SAMPLE_KIND } from "./storage-samples";

// The gallery's page of Settings: a sample setting for each kind of control and each way a row can stand (SETTINGS-ROW-01), then every
// section as its window shows it, and the results of a search. The samples are saved like any setting, so a test answers /api/settings.

const about = "gallery.settings.about", place = "first", words = "";
const isOn = (settings: Readonly<Record<string, unknown>>): boolean => settings["sampleSwitch"] === true;

function Press({ labelledBy, describedBy }: OwnControl) {
  return <button type="button" data-tb="settings.control" aria-labelledby={labelledBy} aria-describedby={describedBy} onClick={pressOnce(() => settingsValues.save("sample.own", { samplePressed: true }, "gallery.settings.own"))}>{t("gallery.settings.press")}</button>;
}

const SAMPLES: readonly Setting[] = [
  {
    id: "sample.days", name: "gallery.settings.days", about, place, words, came: null,
    control: { kind: "number", min: 1, max: 3650, wrong: "gallery.settings.wrong", empty: "gallery.settings.never", unit: "gallery.settings.days.unit" },
    read: settings => (typeof settings["sampleDays"] === "number" ? settings["sampleDays"] : null), change: value => ({ sampleDays: value }),
  },
  { id: "sample.count", name: "gallery.settings.count", about, place, words, came: 5, control: { kind: "number", min: 3, max: 9, wrong: "gallery.settings.wrong" }, read: settings => Number(settings["sampleCount"] ?? 5), change: value => ({ sampleCount: value }) },
  { id: "sample.line", name: "gallery.settings.line", about, place, words, came: "", control: { kind: "text", placeholder: "gallery.settings.empty" }, read: settings => String(settings["sampleLine"] ?? ""), change: value => ({ sampleLine: value }) },
  { id: "sample.lines", name: "gallery.settings.lines", about, place, words, came: "", control: { kind: "text", lines: 3 }, read: settings => String(settings["sampleLines"] ?? ""), change: value => ({ sampleLines: value }) },
  { id: "sample.switch", name: "gallery.settings.switch", about, place, words, came: false, control: { kind: "switch" }, read: isOn, change: value => ({ sampleSwitch: value }) },
  {
    id: "sample.off", name: "gallery.settings.off", about, place, words, came: "80",
    control: { kind: "choice", options: ["80", "90"].map(percent => ({ value: percent, name: "settings.general.compact.at", values: { percent: `${percent}%` } }) as const) },
    read: settings => String(settings["sampleOff"] ?? "80"), change: value => ({ sampleOff: value }),
    off: settings => (isOn(settings) ? null : { id: "gallery.settings.off.reason", values: { name: t("gallery.settings.switch") } }),
  },
  { id: "sample.with", name: "gallery.settings.with", about, place, words, came: false, control: { kind: "switch" }, read: settings => settings["sampleWith"] === true, change: value => ({ sampleWith: value }), shows: isOn },
  { id: "sample.key", name: "gallery.settings.key", about, place, words, control: { kind: "own", wide: true } },
  { id: "sample.own", name: "gallery.settings.own", about, place: "more", words, control: { kind: "own" }, changed: settings => settings["samplePressed"] === true },
];

// A key as it stands without one, kept here, from a variable, refused, and with a file that cannot be read. Its service takes no key.
const KEYS: readonly HeldKey[] = [{ from: null }, { from: "here" }, { from: "variable", variable: "SAMPLE_API_KEY" }, { from: "here", refused: "invalid x-api-key" }, { from: "here", untestable: true }, { from: null, unreadable: "keys.json (Unexpected end of JSON input)" }];
const refuse = (): Promise<never> => Promise.reject(Object.assign(new Error("invalid x-api-key"), { code: "key-refused", reason: "invalid x-api-key", kept: false }));
function Keys(control: OwnControl) {
  return KEYS.map((held, at) => (
    <Key key={at} id={`sample ${String(at)}`} service={t("gallery.settings.service")} held={held} way={() => ({ setting: "sample.key", focus: true })} name={() => ({ id: "gallery.settings.key" })} {...control}
      onSave={refuse} onTest={() => Promise.resolve({ ok: true, reason: null })} onRemove={() => Promise.resolve()} question={{ heading: t("gallery.settings.key"), children: <p>{t("gallery.settings.about")}</p> }} />
  ));
}

const nothing = (): void => {};
/** One harness's row stands open. */
const SAMPLE_WAY = { setting: "harnesses.codex", focus: false, count: 1 };
const SAMPLE_PARTS = { ...PARTS, "sample.own": { Own: Press }, "sample.key": { Own: Keys } };

/** The harnesses a drawing without a server shows. In a browser the page reads the server's own over them. */
function drawSampleHarnesses(): void {
  for (const status of SAMPLE_LIST.statuses) learnStatus(status);
  harnessList.setState({ state: "ready", reason: "", definitions: SAMPLE_LIST.definitions, profiles: SAMPLE_LIST.instances });
}

export function SettingsGalleryPage() {
  useState(drawSampleHarnesses);
  useState(drawSampleStorage);
  useState(drawSamplePrices);
  useEffect(() => {
    const landed = settingsValues.reading();
    void fetch("/api/settings").then(async response => { if (response.ok) landed(await response.json()); }, nothing);
  }, []);
  return (
    <main className={styles.page} data-tb="gallery.settings">
      <h1 className={styles.title}>{t("gallery.settings.about")}</h1>
      <PartsContext.Provider value={SAMPLE_PARTS}><SettingsList section="sample" settings={SAMPLES} go={null} /></PartsContext.Provider>
      {[...SECTIONS, CHANGED].map(({ id, name }) => (
        <section key={id}>
          <h2>{t(name)}</h2>
          <SectionBody section={id} go={id === "harnesses" ? SAMPLE_WAY : null} onReady={nothing} />
        </section>
      ))}
      <ul className={styles.list} data-tb="gallery.jobs">
        {SAMPLE_JOBS.map(({ id, target }) => <li key={id}><JobLine kind={SAMPLE_KIND} target={target} done={() => t("settings.storage.shrink.done", { size: formatSize(712_376_320) })} /></li>)}
      </ul>
      <ul data-tb="gallery.harnessStates">
        {SAMPLE_STATES.map(status => (
          <li key={status.id} data-tb-state={status.id}>
            <HarnessTip status={status} harness={t("harness.opencode")} />
            <p>{t("notice.harnessNotReady", { harness: t("harness.opencode") })}<HarnessAbout status={status} harness={t("harness.opencode")} /></p>
          </li>
        ))}
      </ul>
      <ul className={styles.list} data-tb="gallery.harnessPrograms">
        {SAMPLE_LIST.definitions.slice(1).map(definition => <li key={definition.id}><InstallWay definition={definition} status={{ ...SAMPLE_LIST.statuses[1]!, state: "not-installed", update: null }} harness={t("harness.opencode")} /></li>)}
        {SAMPLE_UPDATES.map((update, at) => <li key={at}><Newer definition={SAMPLE_LIST.definitions[6]!} status={{ ...SAMPLE_LIST.statuses[1]!, ...update }} harness={t("harness.codex")} /></li>)}
        {SAMPLE_FAILURES.map(([code, facts]) => <li key={code}><Failure kind="harness.update" error={{ code, message: "npm error 503 Service Unavailable", facts }} harness={t("harness.codex")} /></li>)}
      </ul>
      <RailResults query="thread" index={0} onIndex={nothing} enter={false} onEntered={nothing} />
      <RailResults query="zzz" index={0} onIndex={nothing} enter={false} onEntered={nothing} />
    </main>
  );
}
