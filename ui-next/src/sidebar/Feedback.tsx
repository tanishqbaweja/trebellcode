import { Suspense, useEffect, useLayoutEffect, useState } from "react";
import { createPortal } from "react-dom";
import { useStore } from "zustand";
import { backToClassic } from "../app/desktop-ui";
import { lazyPart } from "../app/lazy-part";
import { pressOnce } from "../press/press-once";
import { Question } from "../shell/Question";
import { t } from "../strings/strings";
import { DONE, feedback, finishDialog, titleOf, undoLast } from "./actions";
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
  const deleted = useStore(feedback, state => state.deleted);
  useEffect(() => {
    if (deleted === null) return;
    const timer = setTimeout(() => feedback.setState({ deleted: null }), Math.max(0, deleted - Date.now()));
    return () => clearTimeout(timer);
  }, [deleted]);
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
  if (!undo) return deleted === null ? null : <div className={styles.toast} data-tb="toast.deleted" role="status">{t("sidebar.deleted")}</div>;
  return (
    <div className={styles.toast} data-tb="toast.undo" data-tb-remaining={seconds}>
      <span role="status">{t(DONE[undo.action])}</span>
      <button type="button" data-tb="toast.undoButton" data-tb-shortcut="undoThreadAction" onClick={pressOnce(undoLast)}>{t("sidebar.undo")}</button>
      <span aria-hidden="true" data-tb-data="">{seconds}</span>
    </div>
  );
}

const cancel = (): void => finishDialog(false);

/** The dialog opens at once. Its fields are code of their own, for a dialog seldom opened, and say so in their place when it cannot be had. */
const SnoozeFields = lazyPart(async () => ({ default: (await import("./SnoozeFields")).SnoozeFields }));

function Snooze({ title }: { readonly title: string }) {
  // When it wakes, worked out as Snooze is pressed: null while the fields hold no moment to come.
  const [wake, setWake] = useState<(() => number | null) | null>(null);
  return (
    <Question hook="dialog.snooze" heading={t("sidebar.snooze.heading", { title })} confirm={t("sidebar.snooze.confirm")} disabled={wake === null}
      onCancel={cancel} onConfirm={() => {
        const at = wake?.() ?? null;
        if (at !== null) finishDialog(true, at);
      }}>
      <Suspense fallback={null}><SnoozeFields onWake={next => setWake(() => next)} /></Suspense>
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
      {dialog?.kind === "delete" && <Question hook="dialog.delete" heading={t("sidebar.delete.question", { title: titleOf(dialog.record) })} confirm={t("sidebar.delete.confirm")} onCancel={cancel} onConfirm={() => finishDialog(true)} />}
      {dialog?.kind === "unpin" && <Question hook="dialog.unpin" heading={t("sidebar.unpin.question", { title: titleOf(dialog.record) })} confirm={t("sidebar.menu.unpin")} onCancel={cancel} onConfirm={() => finishDialog(true)} />}
      {dialog?.kind === "archive" && <Question hook="dialog.archive" heading={t("sidebar.archive.question", { title: titleOf(dialog.record) })} confirm={t("sidebar.menu.archive")} onCancel={cancel} onConfirm={() => finishDialog(true)} />}
      {dialog?.kind === "classic" && <Question hook="dialog.classicSettings" heading={t("dialog.classicSettings")} confirm={t("dialog.classicSettings.open")} action="backToClassic" onCancel={cancel} onConfirm={backToClassic} />}
    </>,
    document.body,
  );
}
