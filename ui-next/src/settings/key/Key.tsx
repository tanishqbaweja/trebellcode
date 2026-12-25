import { useEffect, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { useStore } from "zustand";
import { ignorePressRest, pressOnce } from "../../press/press-once";
import { HiddenInput } from "../../shell/HiddenInput";
import { Question } from "../../shell/Question";
import { t } from "../../strings/strings";
import { focusControl } from "../focus";
import type { Way } from "../window";
import type { OwnControl } from "../parts";
import { SaveFailed } from "../SettingRow";
import type { Words } from "../table";
import { keyEntry, type Tested } from "./entry";
import body from "../SettingsBody.module.css";
import styles from "./Key.module.css";

// A key (SETTINGS-KEY-01), for everything in Settings that takes one: typed, tried with its service and kept only when that takes it, then
// tested, replaced or removed. What is typed hides, and nothing here ever shows a key that is kept: the server gives none back.

/** The key in use, as the server tells of it. */
export interface HeldKey {
  /** Where it comes from: kept here, or a variable of this computer. Null without one. */
  readonly from: "here" | "variable" | null;
  readonly variable?: string | null;
  /** What the service said as it refused the key in use, or without one the key that was sent last. Null where it did not. */
  readonly refused?: string | null;
  /** The service has no way to test a key, so the first use tells whether it works. */
  readonly untestable?: boolean;
  /** Why no key can be kept now: the file they are in cannot be read, in the server's words. */
  readonly unreadable?: string | null;
}

export interface KeyProps extends OwnControl {
  /** Tells it apart from every other key of Settings. */
  readonly id: string;
  /** Who takes the key, as what is said of it names them. */
  readonly service: string;
  readonly held: HeldKey;
  /** The way back to its row, and what a notice calls it. */
  readonly way: () => Way;
  readonly name: () => Words;
  readonly data?: Readonly<Record<string, string>>;
  readonly onSave: (key: string) => Promise<void>;
  /** Tests the key in use and tells how it did, or null where the row says it already. */
  readonly onTest: () => Promise<Tested | null>;
  /** The question before the key goes is about to show: what it says of the threads that work may have changed. */
  readonly onAsk?: () => void;
  readonly onRemove: () => Promise<void>;
  /** The question before the key goes, with what stops with it. */
  readonly question: { readonly heading: string; readonly children: ReactNode };
}

export function Key({ id, service, held, way, name, data, labelledBy, describedBy, off: waits, onSave, onTest, onAsk, onRemove, question }: KeyProps) {
  // eslint-disable-next-line react-hooks/exhaustive-deps -- Its way and its name are asked when they are needed.
  const entry = useMemo(() => keyEntry(id, way, name), [id]);
  const { typed, replacing, doing, said } = useStore(entry.store);
  const [asking, setAsking] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => entry.show(), [entry]);
  const off = waits || held.unreadable != null;
  const writes = held.from === null || replacing || typed !== "";

  // The field and the buttons take each other's place. The keyboard that was in them goes on in what stands there now.
  const had = useRef(false);
  const undone = useRef(false);
  useLayoutEffect(() => {
    if (!had.current || (document.activeElement !== document.body && document.activeElement !== null)) return;
    const replace = undone.current ? root.current?.querySelector<HTMLElement>('[data-tb="settings.keyReplace"]') : null;
    undone.current = false;
    if (replace) replace.focus({ preventScroll: true });
    else focusControl(root.current);
  }, [writes, held.from]);

  const send = (): void => { if (!off) entry.save(onSave); };
  const back = (): void => {
    undone.current = true;
    entry.back();
  };
  const keys = (event: KeyboardEvent<HTMLInputElement>): void => {
    if (event.nativeEvent.isComposing) return;
    if (event.key === "Enter") {
      event.preventDefault();
      if (event.repeat) return;
      // The key held on presses none of the buttons that come in the field's place.
      ignorePressRest(true);
      send();
    } else if (event.key === "Escape" && (typed !== "" || replacing)) {
      event.preventDefault();
      event.stopPropagation();
      ignorePressRest(true);
      back();
    }
  };

  // A refusal stands until another key is sent: the one that was typed, else the server's of the key in use or of the last one sent.
  const refused = said?.kind === "refused" ? said : doing === null && said === null && held.refused != null ? { reason: held.refused, kept: false } : null;
  const untested = said?.kind === "untested" ? said : null;
  const state = held.unreadable != null ? "unreadable" : doing === "save" || doing === "test" ? "testing" : refused ? "refused" : untested || (held.from !== null && held.untestable && typed === "") ? "untested"
    : typed !== "" ? "typed" : held.from === null ? "none" : held.from === "here" ? "saved" : "variable";
  const again = (words: string, reason: string, onRetry: () => void) => (
    <p className={body.failure} role="alert">
      {words} {reason !== "" && <span data-tb-data="">{reason}</span>}{" "}
      <button type="button" data-tb="settings.retry" onClick={pressOnce(onRetry)}>{t("action.retry")}</button>
    </p>
  );
  return (
    <div ref={root} className={styles.key} data-tb="settings.key" data-tb-state={state} {...data} onFocus={() => { had.current = true; }} onBlur={event => { if (event.relatedTarget) had.current = false; }}>
      <div className={styles.line}>
        {(held.from !== null || held.unreadable == null) && <span>{held.from === null ? t("settings.key.none") : held.from === "here" ? t("settings.key.saved") : t("settings.key.variable", { name: held.variable ?? "" })}</span>}
        {!writes && (
          <>
            <button type="button" className={body.back} data-tb="settings.keyTest" aria-describedby={labelledBy} onClick={pressOnce(() => entry.test(onTest))}>{t("action.test")}</button>
            <button type="button" className={body.back} data-tb="settings.keyReplace" aria-describedby={labelledBy} aria-disabled={off || undefined} onClick={pressOnce(() => { if (!off) entry.replace(); })}>{t("action.replace")}</button>
            {held.from === "here" && <button type="button" className={body.back} data-tb="settings.keyRemove" aria-describedby={labelledBy} aria-disabled={off || undefined} onClick={pressOnce(() => { if (off) return; onAsk?.(); setAsking(true); })}>{t("action.remove")}</button>}
          </>
        )}
      </div>
      {writes && (
        <div className={styles.line}>
          <HiddenInput className={styles.field} data-tb="settings.keyField" value={typed} autoComplete="off" autoCapitalize="off" spellCheck={false} readOnly={off} aria-disabled={off || undefined}
            aria-labelledby={labelledBy} aria-describedby={describedBy} onChange={event => entry.type(event.currentTarget.value.trim())} onKeyDown={keys} />
          <button type="button" className={styles.save} data-tb="settings.keySave" aria-describedby={labelledBy} aria-disabled={off || typed === "" || undefined} onClick={pressOnce(send)}>{t("action.save")}</button>
          {held.from !== null && <button type="button" className={body.back} data-tb="settings.keyCancel" aria-describedby={labelledBy} onClick={pressOnce(back)}>{t("action.cancel")}</button>}
        </div>
      )}
      {(doing === "save" || doing === "test") && <p className={body.quiet} role="status">{t("action.test.doing")}</p>}
      {said?.kind === "works" && <p className={body.quiet} role="status">{t("settings.key.works")}</p>}
      {refused && (
        <p className={body.failure} role={said ? "alert" : undefined}>
          {t("settings.key.refused", { service })} {refused.reason !== "" && <span data-tb-data="">{refused.reason}</span>} {refused.kept && <span className={styles.kept}>{t("settings.key.keptOld")}</span>}
        </p>
      )}
      {untested && again(t(untested.sent ? "settings.key.notTested" : "settings.key.cannotTell"), untested.reason, untested.sent ? send : () => entry.test(onTest))}
      {said?.kind === "failed" && <SaveFailed failure={said} onRetry={said.doing === "remove" ? () => entry.remove(onRemove) : send} />}
      {doing === null && said === null && held.from !== null && held.untestable && <p className={body.quiet}>{t("settings.key.firstUse")}</p>}
      {held.unreadable != null && <p className={body.failure}><span data-tb-data="">{held.unreadable}</span></p>}
      {asking && (
        <Question hook="dialog.removeKey" data={data ?? {}} heading={question.heading} confirm={t("action.remove")} onCancel={() => setAsking(false)} onConfirm={() => { setAsking(false); entry.remove(onRemove); }}>
          {question.children}
        </Question>
      )}
    </div>
  );
}
