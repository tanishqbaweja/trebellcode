import { useEffect, useState } from "react";
import { CaretDownIcon } from "@phosphor-icons/react/dist/csr/CaretDown";
import { CaretRightIcon } from "@phosphor-icons/react/dist/csr/CaretRight";
import { createStore } from "zustand/vanilla";
import { useStore } from "zustand";
import { BUILD_ID } from "../../build-info";
import { providerWords } from "../../format/names";
import { stateWord } from "../../harness/words";
import type { HarnessStatus } from "../../harness/status";
import { writeClipboardText } from "../../markdown/clipboard";
import { pressOnce } from "../../press/press-once";
import { inDesktop } from "../../shell/desktop";
import { harnessWords } from "../../sidebar/rows";
import { t } from "../../strings/strings";
import type { OwnControl } from "../parts";
import { askSettings } from "../values";
import styles from "../SettingsBody.module.css";
import own from "./About.module.css";

// The facts a person copies into a report (SETTINGS-REPORT-01). The server leaves out what names somebody or their work, and here each fact
// becomes a line, in the same words wherever it is pasted.

interface Facts {
  readonly version: string;
  readonly os: { readonly name: string; readonly version: string; readonly arch: string };
  readonly harnesses: readonly { readonly harness: string; readonly version: string | null; readonly state: HarnessStatus["state"] }[];
  readonly provider: string;
  readonly errors: readonly { readonly atMs: number; readonly from: string; readonly text: string }[];
}
/** A moment as everyone reads it, whichever region the report comes from. */
const moment = (atMs: number): string => `${new Date(atMs).toISOString().slice(0, 16).replace("T", " ")} UTC`;
const linesOf = ({ version, os, harnesses, provider, errors }: Facts): readonly string[] => [
  t("settings.about.report.app", { version, app: t(inDesktop() ? "settings.about.report.desktop" : "settings.about.report.browserTab"), build: BUILD_ID }),
  t("settings.about.report.system", os),
  ...harnesses.map(({ harness, version: runs, state }) => t(runs === null ? "settings.about.report.harnessNoVersion" : "settings.about.report.harness", { harness: harnessWords(harness), version: runs ?? "", state: stateWord({ state }) })),
  t("settings.about.report.provider", { provider: providerWords(provider) }),
  ...(errors.length === 0 ? [t("settings.about.report.noErrors")] : [t("settings.about.report.errors"), ...errors.map(({ atMs, from, text }) => t("settings.about.report.error", { time: moment(atMs), harness: harnessWords(from), message: text }))]),
];

interface Report {
  readonly state: "idle" | "copied" | "refused";
  /** What was put together last, to be read before it is pasted. */
  readonly text: string | null;
  readonly failed: string | null;
}
const report = createStore<Report>(() => ({ state: "idle", text: null, failed: null }));
const COPIED_MS = 1_500;
let reading = false;
async function copy(): Promise<void> {
  if (reading) return;
  reading = true;
  try {
    const text = linesOf((await askSettings((url, init) => fetch(url, init), "/api/about/facts")) as Facts).join("\n");
    report.setState({ text, failed: null, state: (await writeClipboardText(text)) ? "copied" : "refused" });
  } catch (error) {
    report.setState({ failed: error instanceof Error ? error.message : String(error), state: "idle" });
  } finally {
    reading = false;
  }
}

export function CopyReport({ labelledBy, describedBy }: OwnControl) {
  const state = useStore(report, held => held.state);
  useEffect(() => {
    if (state !== "copied") return;
    const timer = setTimeout(() => report.setState({ state: "idle" }), COPIED_MS);
    return () => clearTimeout(timer);
  }, [state]);
  return (
    <button type="button" className={styles.link} data-tb="about.report" data-tb-state={state} aria-describedby={[labelledBy, describedBy].filter(Boolean).join(" ")} onClick={pressOnce(() => void copy())}>
      {t(state === "copied" ? "action.copied" : state === "refused" ? "error.copyFailed" : "action.copy")}
    </button>
  );
}
/** What was copied, folded, and open where the clipboard refused it, to be selected there. */
export function ReportText() {
  const { state, text, failed } = useStore(report);
  const [open, setOpen] = useState<boolean | null>(null);
  const shown = open ?? state === "refused", Caret = shown ? CaretDownIcon : CaretRightIcon;
  // Refused again, it opens again, whatever the person did with it before.
  useEffect(() => { if (state === "refused") setOpen(null); }, [state]);
  if (failed !== null) return <p className={styles.failure} role="alert" data-tb-data="">{failed}</p>;
  if (text === null) return null;
  return (
    <div className={own.news}>
      <button type="button" className={styles.back} aria-expanded={shown} onClick={pressOnce(() => setOpen(!shown))}><Caret aria-hidden="true" focusable="false" />{t("settings.about.report.read")}</button>
      {shown && <pre className={own.report} tabIndex={0} data-tb="about.reportText" data-tb-data="">{text}</pre>}
    </div>
  );
}
