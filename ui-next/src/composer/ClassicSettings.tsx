import { useId, useRef, type KeyboardEvent } from "react";
import { backToClassic } from "../app/desktop-ui";
import { pressOnce } from "../press/press-once";
import { t } from "../strings/strings";
import styles from "./Menu.module.css";

/** The same M1 dialog for Configure and /model. A modal dialog leaves the page inert and restores focus to the opener on close. */
export function useClassicSettings() {
  const dialog = useRef<HTMLDialogElement>(null);
  const cancel = useRef<HTMLButtonElement>(null);
  const open = useRef<HTMLAnchorElement>(null);
  const id = useId();
  const show = () => {
    dialog.current?.showModal();
    cancel.current?.focus();
  };
  const keys = (event: KeyboardEvent<HTMLDialogElement>) => {
    event.stopPropagation();
    if (event.key !== "Tab") return;
    event.preventDefault();
    (event.target === cancel.current ? open : cancel).current?.focus();
  };
  return {
    show,
    dialog: (
      <dialog ref={dialog} className={styles.dialog} aria-labelledby={id} data-tb="dialog.classicSettings" data-tb-layer="dialog" onKeyDown={keys}>
        <p id={id}>{t("dialog.classicSettings")}</p>
        <div className={styles.actions}>
          <button type="button" ref={cancel} data-tb="dialog.cancel" onClick={pressOnce(() => dialog.current?.close())}>{t("action.cancel")}</button>
          <a href="/" ref={open} data-tb="dialog.confirm" data-tb-action="backToClassic" onClick={pressOnce(event => {
            dialog.current?.close();
            backToClassic(event);
          })}>{t("dialog.classicSettings.open")}</a>
        </div>
      </dialog>
    ),
  };
}
