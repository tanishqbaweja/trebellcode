import { useLayoutEffect, useRef, useState, type KeyboardEvent } from "react";
import { ignorePressRest } from "../../press/press-once";
import { t } from "../../strings/strings";
import { heldKeys, shortcutOf, type Problem } from "./problems";
import styles from "./Shortcuts.module.css";

// Takes the next keys pressed as a shortcut (SETTINGS-KEYS-01). While it stands no key does anything else: no command of the window, no move
// of the keyboard, no button. Escape, or a press elsewhere, leaves everything as it was.

export function Recorder({ onKey, onEnd }: {
  /** Takes the shortcut, or says what stands against it, and the recording goes on. */
  readonly onKey: (key: string) => Problem | null;
  /** The recording is over. kept: the keyboard was in it to the end. */
  readonly onEnd: (kept: boolean) => void;
}) {
  const [held, setHeld] = useState("");
  const [refused, setRefused] = useState<Problem | null>(null);
  const field = useRef<HTMLButtonElement>(null);
  const over = useRef(false);
  useLayoutEffect(() => field.current!.focus({ preventScroll: true }), []);
  const end = (kept: boolean): void => {
    if (over.current) return;
    over.current = true;
    onEnd(kept);
  };
  const down = (event: KeyboardEvent): void => {
    event.preventDefault();
    event.stopPropagation();
    if (event.nativeEvent.isComposing || event.repeat || over.current) return;
    // The key goes up again over whatever takes the recorder's place, and must not press it.
    ignorePressRest(true);
    const plain = !event.ctrlKey && !event.altKey && !event.metaKey && !event.shiftKey;
    if (plain && event.key === "Escape") return end(true);
    take(event);
  };
  const take = (event: KeyboardEvent): void => {
    const pressed = shortcutOf(event.nativeEvent);
    setHeld(heldKeys(event.nativeEvent));
    if (pressed === null) return;
    const against = typeof pressed === "string" ? onKey(pressed) : pressed;
    setRefused(against);
    if (against === null) end(true);
  };
  // Windows tells of Print Screen only as it is let go.
  const up = (event: KeyboardEvent): void => {
    event.preventDefault();
    if (event.key === "PrintScreen" && !over.current) take(event);
    else setHeld(heldKeys(event.nativeEvent));
  };
  return (
    <span className={styles.recorder}>
      <button ref={field} type="button" className={styles.recording} data-tb="shortcuts.recording" onKeyDown={down} onKeyUp={up} onBlur={() => end(false)}>
        {held === "" ? t("settings.shortcuts.recording") : <span className={styles.held} data-tb-data="">{held}</span>}
      </button>
      <small>{t("settings.shortcuts.recording.about")}</small>
      {refused && <span role="alert" data-tb="shortcuts.problem">{t(refused.id, refused.values)}</span>}
    </span>
  );
}
