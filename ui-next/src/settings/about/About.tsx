import { useEffect, useRef, useState, type ReactNode } from "react";
import { CaretDownIcon } from "@phosphor-icons/react/dist/csr/CaretDown";
import { CaretRightIcon } from "@phosphor-icons/react/dist/csr/CaretRight";
import { useStore } from "zustand";
import { backgroundPace } from "../../../../src/background-checks.mjs";
import { backToClassic } from "../../app/desktop-ui";
import { appUpdate, updateStep, type UpdateState } from "../../app/update";
import { UpdateQuestion } from "../../app/UpdateQuestion";
import { formatPercent } from "../../format/percent";
import { useTimes } from "../../format/times";
import { writeClipboardText } from "../../markdown/clipboard";
import { pressOnce } from "../../press/press-once";
import { inDesktop } from "../../shell/desktop";
import { useTrebell } from "../../store/store";
import { t } from "../../strings/strings";
import type { OwnControl, Parts } from "../parts";
import { createReads } from "../reads";
import { askSettings, settingsValues } from "../values";
import styles from "../SettingsBody.module.css";
import own from "./About.module.css";
import { HealthList, RefreshHealth } from "./Health";
import { OpenLicences } from "./Licences";
import { CopyReport, ReportText } from "./Report";

// The version and its updates (SETTINGS-ABOUT-01). The desktop app updates itself, and says how that stands. In a browser tab the server says
// whether there is a newer version, and the computer Trebell Code runs on has to put it in.

/** What a look at the releases found (GET /api/update/check). */
interface Found {
  readonly latest: string | null;
  readonly url: string | null;
  readonly checkedAtMs: number;
  /** What was new in the version that runs, and in each one above it, the newest first. */
  readonly yours: readonly string[];
  readonly newer: readonly { readonly version: string; readonly url: string | null; readonly items: readonly string[] }[];
}
let fresh = false;
const releases = createReads(async () => {
  const asks = fresh;
  fresh = false;
  return (await askSettings((url, init) => fetch(url, init), `/api/update/check${asks ? "?fresh=1" : ""}`)) as Found;
});
/** How many entries of what is new show at most. */
const MOST = 12;
const COPIED_MS = 1_500;

function Copy({ version }: { readonly version: string }) {
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), COPIED_MS);
    return () => clearTimeout(timer);
  }, [copied]);
  return <button type="button" className={styles.link} data-tb="about.copyVersion" onClick={pressOnce(() => void writeClipboardText(version).then(setCopied))}>{t(copied ? "action.copied" : "action.copy")}</button>;
}
function Version() {
  const version = useTrebell(state => state.connection.serverVersion);
  return version !== null && <><span data-tb="about.version" data-tb-data="">{version}</span><Copy version={version} /></>;
}

/** A fold with what is new, which asks for it as it opens. */
function News({ which, name, open: opens = false, children }: { readonly which: "yours" | "newer"; readonly name: string; readonly open?: boolean; readonly children: (found: Found) => ReactNode }) {
  const { answer, reading, failed } = useStore(releases.store);
  const [picked, setPicked] = useState<boolean | null>(null);
  const open = picked ?? opens;
  useEffect(() => { if (open && releases.store.getState().answer === null) void releases.read(); }, [open]);
  const Caret = open ? CaretDownIcon : CaretRightIcon;
  return (
    <div className={own.news} data-tb="about.new" data-tb-which={which}>
      <button type="button" className={styles.back} aria-expanded={open} onClick={pressOnce(() => setPicked(!open))}><Caret aria-hidden="true" focusable="false" />{name}</button>
      {open && (answer ? children(answer) : failed !== null && !reading
        ? <p className={styles.failure} role="alert"><span data-tb-data="">{failed}</span> <button type="button" data-tb="settings.retry" onClick={pressOnce(() => void releases.read())}>{t("action.retry")}</button></p>
        : <p className={styles.quiet} role="status">{t("settings.about.update.checking")}</p>)}
    </div>
  );
}
const Items = ({ items }: { readonly items: readonly string[] }) =>
  items.length > 0 ? <ul className={own.items}>{items.map((item, at) => <li key={at} data-tb-data="">{item}</li>)}</ul> : <p className={styles.quiet}>{t("settings.about.update.noNotes")}</p>;
function Yours() {
  const version = useTrebell(state => state.connection.serverVersion);
  return version !== null && <News which="yours" name={t("settings.about.version.new", { version })}>{({ yours }) => <Items items={yours} />}</News>;
}
function Newer({ newer }: Pick<Found, "newer">) {
  let left = MOST;
  return newer.map(({ version, url, items }) => {
    const shown = items.slice(0, left);
    left -= shown.length;
    return (shown.length > 0 || items.length === 0) && (
      <section key={version} data-tb="about.newVersion" data-tb-version={version}>
        <h4 data-tb-data="">{version}</h4>
        <Items items={shown} />
        {url && <a className={styles.link} href={url} target="_blank" rel="noopener noreferrer">{t("settings.about.update.all")}</a>}
      </section>
    );
  });
}

type Standing = Pick<UpdateState, "status" | "availableVersion" | "percent" | "error" | "failed" | "checkedAtMs">;
const IDLE: Standing = { status: "idle", availableVersion: null, percent: null, error: null, failed: null, checkedAtMs: null };

/** How an update stands in a browser tab, from what the server found. */
function useTab(): Standing {
  const { answer, reading, failed } = useStore(releases.store);
  if (reading) return { ...IDLE, status: "checking" };
  if (failed !== null) return { ...IDLE, status: "error", error: failed, failed: "check" };
  if (!answer) return IDLE;
  const [newest] = answer.newer;
  return { ...IDLE, status: newest ? "available" : "current", availableVersion: newest?.version ?? null, checkedAtMs: answer.checkedAtMs };
}
const useDesktop = (): Standing => useStore(appUpdate, ({ state }) => state) ?? IDLE;
const useStanding = inDesktop() ? useDesktop : useTab;

/** A browser tab has no clock for it: the page looks as About opens, and as the person comes back once its last look is older than their pace. */
function useLooks(): void {
  useEffect(() => {
    if (inDesktop()) return;
    void releases.read();
    const back = (): void => {
      const { answer: held } = releases.store.getState(), pace = backgroundPace(settingsValues.store.getState().shown, "ownVersion") as number;
      if (held && Date.now() - held.checkedAtMs > pace) void releases.read();
    };
    window.addEventListener("focus", back);
    return () => window.removeEventListener("focus", back);
  }, []);
}

/** Where things stand, in words. */
function Stands() {
  useLooks();
  const { status, availableVersion: version, percent, error, checkedAtMs } = useStanding();
  const times = useTimes();
  const held = { version: version ?? "" };
  const words = {
    idle: () => t("settings.about.update.idle"), checking: () => t("settings.about.update.checking"),
    current: () => t("settings.about.update.current", { time: times.clock(checkedAtMs ?? Date.now()) }),
    available: () => t("settings.about.update.out", held), downloading: () => t("settings.about.update.loading", held), downloaded: () => t("settings.about.update.ready", held),
    installing: () => t("settings.about.update.installing"), development: () => t("settings.about.update.development"), error: () => null,
  }[status]();
  return (
    <div className={own.stands} data-tb="about.update" data-tb-state={status} data-tb-percent={percent === null ? undefined : Math.round(percent)}>
      {words !== null && <p role="status">{words}</p>}
      {status === "downloading" && percent !== null && <p data-tb-data="">{formatPercent(percent)}</p>}
      {status === "available" && !inDesktop() && <p>{t("settings.about.update.browserTab")}</p>}
      {error !== null && <p className={styles.failure} role="alert" data-tb="settings.error" data-tb-data="">{error}</p>}
    </div>
  );
}

function Update() {
  const { status, availableVersion: version, failed } = useStanding();
  const url = useStore(releases.store, ({ answer }) => answer?.newer[0]?.url ?? null);
  const [asking, setAsking] = useState(false);
  // Download becomes Restart to update under the keyboard, so both are one button.
  const main = useRef<HTMLButtonElement>(null);
  if (status === "development" || status === "installing") return null;
  const looks = status === "checking", loads = status === "downloading", ready = status === "downloaded", again = status === "error" && failed === "download";
  return (
    <>
      {inDesktop() && (ready || loads || again || status === "available") && (
        <button ref={main} type="button" className={styles.link} data-tb={ready ? "about.install" : "about.download"} aria-disabled={loads || undefined}
          onClick={pressOnce(() => { if (ready) setAsking(true); else if (!loads) updateStep("download"); })}>
          {t(ready ? "notice.update.action" : again ? "settings.about.update.downloadAgain" : "settings.about.update.download")}
        </button>
      )}
      {!inDesktop() && status === "available" && url !== null && <a className={styles.link} href={url} target="_blank" rel="noopener noreferrer" data-tb="about.open">{t("settings.about.update.open")}</a>}
      {!ready && !loads && (
        <button type="button" className={styles.link} data-tb="about.checkNow" aria-disabled={looks || undefined} onClick={pressOnce(() => {
          if (looks) return;
          fresh = true;
          if (inDesktop()) updateStep("check");
          else void releases.read();
        })}>{t("settings.about.update.check")}</button>
      )}
      {asking && <UpdateQuestion version={version ?? ""} onEnd={() => { setAsking(false); main.current?.focus(); }} />}
    </>
  );
}

/** What the newer versions bring, open once there is one. */
function Since() {
  const { status, availableVersion, failed } = useStanding();
  const out = availableVersion !== null && (["available", "downloading", "downloaded"].includes(status) || (status === "error" && failed !== "check"));
  return out && <News which="newer" name={t("settings.about.update.since")} open>{({ newer }) => (newer.length > 0 ? <Newer newer={newer} /> : <p className={styles.quiet}>{t("settings.about.update.noNotes")}</p>)}</News>;
}

const ToClassic = ({ labelledBy, describedBy }: OwnControl) => (
  <a href="/" className={styles.link} data-tb="about.classic" data-tb-action="backToClassic" aria-labelledby={labelledBy} aria-describedby={describedBy} onClick={pressOnce(event => backToClassic(event))}>{t("action.open")}</a>
);

export const ABOUT_PARTS: Readonly<Record<string, Parts>> = {
  "about.version": { Own: Version, Below: Yours }, "about.update": { Line: Stands, Own: Update, Below: Since }, "about.report": { Own: CopyReport, Below: ReportText }, "about.classic": { Own: ToClassic },
  "about.health": { Own: RefreshHealth, Below: HealthList }, "about.licences": { Own: OpenLicences },
};
