import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { XIcon } from "@phosphor-icons/react/dist/csr/X";
import { useStore } from "zustand";
import { lazyPart } from "../app/lazy-part";
import { ignorePressRest, pressOnce } from "../press/press-once";
import frame from "../settings/SettingsWindow.module.css";
import { useModal } from "../shell/modal";
import { t } from "../strings/strings";
import { closeUsage, escapes, USAGE_PARTS, usageWindow, type UsagePart } from "./open";
import { Part } from "./Part";
import styles from "./UsageWindow.module.css";

// Usage, a large window over the view (LAYOUT-MODAL-01, USAGE-WINDOW-01): its head stays in place, and its four parts stand one below the other on
// one page. The window and the headings are in the app's first load. What the parts show comes with their own code, and says so in its place when that
// code cannot be had (LAYOUT-ERROR-03).
let loaded: Promise<typeof import("./UsageBody")> | null = null;
const body = () => (loaded ??= import("./UsageBody"));
const Body = lazyPart(async () => ({ default: (await body()).UsageBody }));

export function UsageWindow() {
  const open = useStore(usageWindow, state => state.open);
  return open && createPortal(<Frame go={open.go} />, document.body);
}

function Frame({ go }: { readonly go: UsagePart | null }) {
  const name = useRef<HTMLHeadingElement>(null);
  const [head, setHead] = useState<HTMLElement | null>(null);
  const [state, setState] = useState<"opening" | "failed" | "open">("opening");
  const onReady = useCallback(() => setState("open"), []);
  // What stands in the window takes the keyboard only once the window is open.
  const [shown, setShown] = useState(false);
  useEffect(() => { body().catch(() => setState("failed")); }, []);
  const escape = (): void => {
    ignorePressRest(true);
    if (!escapes.current()) closeUsage();
  };
  const { dialog, leaves } = useModal({
    // The keyboard starts on the window's name, so that Page Down scrolls and the first Tab is Refresh.
    focus: () => {
      name.current?.focus({ preventScroll: true });
      setShown(true);
    },
    escape,
    close: closeUsage,
  });
  const headings = USAGE_PARTS.map(id => <Part key={id} id={id} state="unread" />);
  return (
    <dialog ref={dialog} className={`${frame.window} ${styles.window}`} data-tb="modal.usage" data-tb-layer="dialog" data-tb-state={state} aria-labelledby="tb-usage" {...leaves}
      onKeyDown={event => {
        if (event.key !== "Escape" || event.nativeEvent.isComposing || event.defaultPrevented) return;
        event.preventDefault();
        event.stopPropagation();
        if (!event.repeat) escape();
      }}>
      <div className={styles.page}>
        <header className={styles.head}>
          <h2 ref={name} id="tb-usage" tabIndex={-1}>{t("sidebar.usage")}</h2>
          <div ref={setHead} />
          <button type="button" className={frame.close} data-tb="modal.close" aria-label={t("modal.close")} title={t("modal.close")} onClick={pressOnce(closeUsage)}><XIcon aria-hidden="true" focusable="false" /></button>
        </header>
        {shown ? <Suspense fallback={headings}><Body head={head} go={go} onReady={onReady} /></Suspense> : headings}
      </div>
    </dialog>
  );
}
