import { useRef, useState } from "react";
import { pressOnce } from "../../press/press-once";
import { playSound, type Sound as SoundName } from "../../shell/sounds";
import { t } from "../../strings/strings";
import { Choice } from "../controls";
import type { Parts, PickControl } from "../parts";
import styles from "../SettingsBody.module.css";
import { SOUND_CHOICE } from "./table";

// The picker of a sound with Play beside it (SETTINGS-ALERTS-01). Play works while sounds are off too, so one can be heard before that.

function Sound({ value, onChange, ...shared }: PickControl) {
  const [playing, setPlaying] = useState(false);
  const [failed, setFailed] = useState<string | null>(null);
  const busy = useRef(false);
  const name = String(value);
  const play = async (): Promise<void> => {
    if (busy.current) return;
    busy.current = true;
    setPlaying(true);
    setFailed(null);
    try {
      await playSound(name as SoundName);
    } catch (error) {
      setFailed(error instanceof Error ? error.message : String(error));
    } finally {
      busy.current = false;
      setPlaying(false);
    }
  };
  return (
    <>
      {name !== "none" && (
        <button type="button" className={styles.back} data-tb="settings.play" data-tb-value={name} data-tb-state={playing ? "playing" : "idle"} aria-disabled={playing || undefined} aria-describedby={shared.labelledBy} onClick={pressOnce(() => void play())}>
          {t("action.play")}
        </button>
      )}
      <Choice {...shared} control={SOUND_CHOICE} value={name} name={t("settings.alerts.sounds")} onChange={next => { setFailed(null); onChange(next); }} />
      {failed !== null && <p className={styles.failure} role="alert" data-tb="settings.cannotPlay">{t("settings.alerts.cannotPlay")} <span data-tb-data="">{failed}</span></p>}
    </>
  );
}

export const NOTIFICATIONS_PARTS: Readonly<Record<string, Parts>> = { "alerts.soundDone": { Pick: Sound }, "alerts.soundWaits": { Pick: Sound } };
