import { useEffect, useRef, useState } from "react";
import { keyLabel, onMac } from "../../keys/commands";
import { pressOnce } from "../../press/press-once";
import { t } from "../../strings/strings";
import { showSection } from "../open";
import type { Parts, PickControl } from "../parts";
import { ReadFailed } from "../read";
import { useReads } from "../reads";
import { commandName } from "../shortcuts/commands";
import { Recorder } from "../shortcuts/Recorder";
import { useSettings } from "../values";
import styles from "../SettingsBody.module.css";
import { desktopRead, heldOf, pictures } from "./held";
import { acceleratorOf, keyOf, pictureKeyProblem, sameKey } from "./keys";

// What the rows of Desktop say and do beside their controls (SETTINGS-DESKTOP-01).

/** Over the rows: that the desktop app could not say how its settings stand. */
export function DesktopRead() {
  const { reading, failed } = useReads(desktopRead);
  // A picture that was just taken waits for a draft.
  useEffect(() => pictures().onCaptured(() => void desktopRead.read()), []);
  return failed !== null && <ReadFailed words={t("settings.desktop.notRead")} reason={failed} reading={reading} onRetry={() => void desktopRead.read()} />;
}

function KeepLine() {
  const held = useSettings(heldOf);
  if (!held) return null;
  if (!held.keep) return <p data-tb="desktop.whileOff">{t("settings.desktop.keep.whileOff")}</p>;
  return held.startIsOff ? <p data-tb="desktop.startIsOff">{t("settings.desktop.keep.windowsOff")}</p> : null;
}

function Waiting() {
  const count = useSettings(settings => heldOf(settings)?.pending ?? 0);
  return count > 0 ? <p data-tb="desktop.pending" data-tb-count={count}>{t("settings.desktop.pictures.wait", { count })} {t("settings.desktop.pictures.classic")}</p> : null;
}

/** Takes a picture of this window, to try the sound and the flash. */
function TakeOne() {
  const [taking, setTaking] = useState(false);
  const [failed, setFailed] = useState<string | null>(null);
  const busy = useRef(false);
  const take = async (): Promise<void> => {
    if (busy.current) return;
    busy.current = true;
    setTaking(true);
    setFailed(null);
    try {
      await pictures().capture();
      await desktopRead.read();
    } catch (error) {
      setFailed(error instanceof Error ? error.message : String(error));
    } finally {
      busy.current = false;
      setTaking(false);
    }
  };
  return (
    <>
      <button type="button" className={styles.back} data-tb="desktop.takeOne" data-tb-state={taking ? "taking" : "idle"} aria-disabled={taking || undefined} title={t("settings.desktop.takeOne.about")} onClick={pressOnce(() => void take())}>
        {taking ? t("settings.desktop.takeOne.doing") : t("settings.desktop.takeOne")}
      </button>
      {failed !== null && <p className={styles.failure} role="alert" data-tb="desktop.takeOneFailed">{t("settings.desktop.takeOne.failed")} <span data-tb-data="">{failed}</span></p>}
    </>
  );
}

/** The one key, which is pressed to record another. The picture lets its key go meanwhile, or pressing it would take one. */
function PictureKey({ value, labelledBy, describedBy, off, onChange }: PickControl) {
  const [recording, setRecording] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!recording) return;
    void pictures().hold(true).catch(() => {});
    return () => void pictures().hold(false).catch(() => {});
  }, [recording]);
  if (recording) {
    return (
      <Recorder onEnd={kept => { setRecording(false); if (kept) queueMicrotask(() => button.current?.focus()); }} onKey={key => {
        const against = pictureKeyProblem(key);
        if (against === null) onChange(acceleratorOf(key));
        return against;
      }} />
    );
  }
  const keys = keyLabel(keyOf(String(value)), onMac());
  return (
    <button ref={button} type="button" className={styles.picker} data-tb="settings.control" aria-labelledby={`${labelledBy} ${labelledBy}v`} aria-describedby={describedBy} aria-disabled={off || undefined} title={t("settings.shortcuts.change", { keys })}
      onClick={pressOnce(() => { if (!off) setRecording(true); })}><span id={`${labelledBy}v`} data-tb-data="">{keys}</span></button>
  );
}

/** The commands the picture takes this key from. */
function SameKey() {
  const settings = useSettings(shown => shown), held = heldOf(settings);
  const commands = held ? [...new Set(sameKey(settings, held.shortcut).map(({ command }) => command))] : [];
  return commands.map(command => {
    const its = commandName(command);
    return its && (
      <p key={command} data-tb="desktop.sameKey" data-tb-command={command}>
        {t("settings.desktop.pictureKey.same", { command: t(its.name, its.named) })}{" "}
        <button type="button" className={styles.link} onClick={pressOnce(() => showSection("shortcuts", { setting: `shortcuts.${command}`, focus: true }))}>{t("settings.section.shortcuts")}</button>
      </p>
    );
  });
}

export const DESKTOP_PARTS: Readonly<Record<string, Parts>> = {
  "desktop.keep": { Line: KeepLine },
  "desktop.pictures": { Line: Waiting, Below: TakeOne },
  "desktop.pictureKey": { Pick: PictureKey, Line: SameKey },
};
