import { XIcon } from "@phosphor-icons/react/dist/csr/X";
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { useStore } from "zustand";
import { backToClassic } from "../app/desktop-ui";
import { showModalAtCaret } from "../keys/focus";
import { pressOnce } from "../press/press-once";
import { t } from "../strings/strings";
import { DONE, feedback, finishDialog, titleOf, undoLast } from "./actions";
import { fullDateTime } from "./rows";
import styles from "./Feedback.module.css";

export function FailureLine() {
  const note = useStore(feedback, state => state.failure ?? state.metaFailed);
  if (!note) return null;
  const action = "action" in note ? note.action : undefined;
  return (
    <div className={styles.failure} data-tb={action ? "sidebar.failure" : "sidebar.metaFailed"} data-tb-action={action} role="alert">
      <p>{note.message}</p><p data-tb-data="">{note.reason}</p>
    </div>
  );
}

function Toast() {
  const undo = useStore(feedback, state => state.undo);
  const failure = useStore(feedback, state => state.failure);
  const [seconds, setSeconds] = useState(5);
  useLayoutEffect(() => {
    if (!undo) return;
    let timer: ReturnType<typeof setTimeout>;
    const tick = (): void => {
      if (feedback.getState().undo !== undo) return;
      const ms = undo.expires - Date.now();
      if (ms <= 0) return feedback.setState({ undo: null });
      setSeconds(Math.ceil(ms / 1000));
      timer = setTimeout(tick, ms % 1000 || 1000);
    };
    tick();
    return () => clearTimeout(timer);
  }, [undo]);
  if (failure?.action === "undo") return <div className={styles.toast}>{failure.message}{" "}<span data-tb-data="">{failure.reason}</span></div>;
  if (!undo) return null;
  return (
    <div className={styles.toast} data-tb="toast.undo" data-tb-remaining={seconds}>
      <span role="status">{t(DONE[undo.action])}</span>
      <button type="button" data-tb="toast.undoButton" data-tb-shortcut="undoThreadAction" onClick={pressOnce(undoLast)}>{t("sidebar.undo")}</button>
      <span aria-hidden="true" data-tb-data="">{seconds}</span>
    </div>
  );
}

/** A native modal dialog gives the app's card an inert backdrop, even when its opener was in a portal. */
function Question({ hook, heading, confirm, disabled = false, onConfirm, children }: {
  readonly hook: string; readonly heading: string; readonly confirm: string; readonly disabled?: boolean;
  readonly onConfirm: () => void; readonly children?: ReactNode;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const cancel = (): void => finishDialog(false);
  useLayoutEffect(() => {
    const element = dialog.current!;
    const close = showModalAtCaret(element);
    element.querySelector<HTMLElement>('input:not([disabled]), [data-tb="dialog.cancel"]')?.focus();
    return close;
  }, []);
  return (
    <dialog ref={dialog} className={styles.dialog} aria-labelledby="tb-question" data-tb={hook} data-tb-layer="dialog"
      onCancel={event => { event.preventDefault(); cancel(); }}
      onKeyDown={event => {
        if (event.key === "Escape") {
          event.preventDefault();
          event.stopPropagation();
          if (!event.repeat && !event.nativeEvent.isComposing) cancel();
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
        <button type="button" data-tb="dialog.close" aria-label={t("window.close")} onClick={pressOnce(cancel)}><XIcon aria-hidden="true" /></button>
      </div>
      {children}
      <div className={styles.buttons}>
        <button type="button" data-tb="dialog.cancel" onClick={pressOnce(cancel)}>{t("action.cancel")}</button>
        <button type="button" data-tb="dialog.confirm" data-tb-action={hook === "dialog.classicSettings" ? "backToClassic" : undefined} disabled={disabled} onClick={pressOnce(onConfirm)}>{confirm}</button>
      </div>
    </dialog>
  );
}

function Snooze({ title }: { readonly title: string }) {
  const [until, setUntil] = useState(false);
  const [amount, setAmount] = useState("1");
  const [unit, setUnit] = useState(60);
  const [date, setDate] = useState("");
  const [now, setNow] = useState(Date.now);
  const duration = Number(amount) * unit * 60_000;
  const wake = until ? new Date(date).getTime() : now + duration;
  const valid = Number.isFinite(new Date(wake).getTime()) && wake > now && (until || Number.isInteger(Number(amount)));
  useEffect(() => {
    if (!until || !valid) return;
    const timer = setTimeout(() => setNow(Date.now()), Math.min(60_000, Math.max(0, wake - Date.now())));
    return () => clearTimeout(timer);
  }, [until, valid, wake, now]);
  return (
    <Question hook="dialog.snooze" heading={t("sidebar.snooze.heading", { title })} confirm={t("sidebar.snooze.confirm")} disabled={!valid}
      onConfirm={() => {
        const at = Date.now();
        if (until && wake <= at) setNow(at);
        else if (valid) finishDialog(true, until ? wake : at + duration);
      }}>
      <div className={styles.fields}>
        <label><input type="radio" name="way" data-tb="snooze.for" checked={!until} onChange={() => setUntil(false)} />{t("sidebar.snooze.for")}</label>
        <input type="number" min={1} step={1} disabled={until} aria-label={t("sidebar.snooze.amount")} value={amount} onChange={event => setAmount(event.target.value)} />
        <select disabled={until} aria-label={t("sidebar.snooze.for")} value={unit} onChange={event => setUnit(Number(event.target.value))}>
          <option value={1}>{t("sidebar.snooze.minutes")}</option><option value={60}>{t("sidebar.snooze.hours")}</option><option value={1440}>{t("sidebar.snooze.days")}</option>
        </select>
      </div>
      <div className={styles.fields}>
        <label><input type="radio" name="way" data-tb="snooze.until" checked={until} onChange={() => { setNow(Date.now()); setUntil(true); }} />{t("sidebar.snooze.until")}</label>
        <input type="datetime-local" disabled={!until} aria-label={t("sidebar.snooze.dateTime")} value={date} onChange={event => setDate(event.target.value)} />
      </div>
      <p data-tb="snooze.wakes">{valid ? t("sidebar.snooze.wakes", { date: fullDateTime(wake) }) : t(until ? "sidebar.snooze.past" : "sidebar.snooze.whole")}</p>
    </Question>
  );
}

export function Feedback() {
  const dialog = useStore(feedback, state => state.dialog);
  if (typeof document === "undefined") return null;
  return createPortal(
    <>
      <Toast />
      {dialog?.kind === "snooze" && <Snooze title={titleOf(dialog.record)} />}
      {dialog?.kind === "delete" && <Question hook="dialog.delete" heading={t("sidebar.delete.question", { title: titleOf(dialog.record) })} confirm={t("sidebar.delete.confirm")} onConfirm={() => finishDialog(true)} />}
      {dialog?.kind === "settings" && <Question hook="dialog.classicSettings" heading={t("dialog.classicSettings")} confirm={t("dialog.classicSettings.open")} onConfirm={backToClassic} />}
    </>,
    document.body,
  );
}
