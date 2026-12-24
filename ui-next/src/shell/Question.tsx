import { XIcon } from "@phosphor-icons/react/dist/csr/X";
import { useLayoutEffect, useRef, type ReactNode } from "react";
import { showModalAtCaret } from "../keys/focus";
import { pressOnce } from "../press/press-once";
import { t } from "../strings/strings";
import styles from "./Question.module.css";

/** A question in a dialog of the app's own (COMPONENT-DIALOG-01). A native modal dialog gives it an inert backdrop, even when its opener was in a portal. */
export function Question({ hook, data, heading, confirm, cancel = t("action.cancel"), disabled = false, action, onConfirm, onCancel, children }: {
  readonly hook: string; readonly heading: string; readonly confirm: string; readonly disabled?: boolean;
  /** What it is about, for the tests: its other data-tb attributes. */
  readonly data?: Readonly<Record<string, string>>;
  /** Its safe button, where that says more than Cancel. */
  readonly cancel?: string;
  /** What its other button does, for the tests (data-tb-action). */
  readonly action?: string;
  readonly onConfirm: () => void; readonly onCancel: () => void; readonly children?: ReactNode;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const element = dialog.current!;
    const close = showModalAtCaret(element);
    element.querySelector<HTMLElement>('input:not([disabled]), [data-tb="dialog.cancel"]')?.focus();
    return close;
  }, []);
  return (
    <dialog ref={dialog} className={styles.dialog} aria-labelledby="tb-question" data-tb={hook} {...data} data-tb-layer="dialog"
      onCancel={event => { event.preventDefault(); onCancel(); }}
      onKeyDown={event => {
        // A window it was asked in takes no key meanwhile.
        event.stopPropagation();
        if (event.key === "Escape") {
          event.preventDefault();
          if (!event.repeat && !event.nativeEvent.isComposing) onCancel();
        }
        if (event.key !== "Tab") return;
        const controls = [...event.currentTarget.querySelectorAll<HTMLElement>("button:enabled, input:enabled, select:enabled")];
        if (document.activeElement === controls[event.shiftKey ? 0 : controls.length - 1]) {
          event.preventDefault();
          controls[event.shiftKey ? controls.length - 1 : 0]?.focus();
        }
      }}>
      <div className={styles.heading}>
        <h2 id="tb-question">{heading}</h2>
        <button type="button" data-tb="dialog.close" aria-label={t("window.close")} onClick={pressOnce(onCancel)}><XIcon aria-hidden="true" /></button>
      </div>
      {children}
      <div className={styles.buttons}>
        <button type="button" data-tb="dialog.cancel" onClick={pressOnce(onCancel)}>{cancel}</button>
        <button type="button" data-tb="dialog.confirm" data-tb-action={action} disabled={disabled} onClick={pressOnce(onConfirm)}>{confirm}</button>
      </div>
    </dialog>
  );
}
