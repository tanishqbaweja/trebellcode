import { CornersInIcon } from "@phosphor-icons/react/dist/csr/CornersIn";
import { CornersOutIcon } from "@phosphor-icons/react/dist/csr/CornersOut";
import { XIcon } from "@phosphor-icons/react/dist/csr/X";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useCommandKey } from "../keys/commands";
import { useRegionDraw } from "../perf";
import { pressOnce } from "../press/press-once";
import { appSidebarSource } from "../sidebar/app-source";
import { useSidebarShown } from "../sidebar/layout";
import { TipKey, TipLine, useTooltip } from "../sidebar/Tooltip";
import { useSidebarSource } from "../sidebar/source";
import { useTrebellStore, type PanelState } from "../store/store";
import { t } from "../strings/strings";
import { EmptyState } from "./EmptyState";
import { desktopWindow } from "./desktop";
import { maximizePanel } from "./panel";
import { WidthResizer } from "./Resizer";
import { SIZE_LIMITS } from "./sizes";
import styles from "./RightPanel.module.css";

/** Keep the docked column in place behind a maximized panel. Nothing resizes or unmounts the conversation as it waits behind it. */
export function RightPanel({ state, onClose }: { readonly state: PanelState | "overlay"; readonly onClose: () => void }) {
  useRegionDraw("panelRenders");
  const source = useSidebarSource(appSidebarSource);
  const current = source.useCurrentThread();
  const sidebar = useSidebarShown(source.store);
  const left = sidebar.state === "docked" ? sidebar.width : 0;
  const stored = useTrebellStore(source.store, held => held.layout.sizes.rightPanelWidth);
  const [pull, setPull] = useState<number | null>(null);
  const [min, max] = SIZE_LIMITS.rightPanelWidth;
  const maximum = Math.max(min, Math.min(max, sidebar.windowWidth - left - 400));
  const width = Math.min(pull ?? stored, maximum);
  const tab = useRef<HTMLButtonElement>(null);
  const previous = useRef(state);
  const closeKey = useCommandKey("rightPanelClose");
  const desktop = desktopWindow() !== null;
  const maxKey = useCommandKey("rightPanelMaximize");
  const maximized = state === "maximized";
  const maxLabel = t(maximized ? "panel.restore" : "panel.maximize");
  const closeLabel = t("panel.close");
  const maximumTip = useTooltip(() => <><TipLine>{maxLabel}</TipLine>{maxKey && <TipKey>{maxKey}</TipKey>}</>);
  const closeTip = useTooltip(() => <><TipLine>{closeLabel}</TipLine>{desktop && closeKey && <TipKey>{closeKey}</TipKey>}</>);
  useLayoutEffect(() => {
    if (state === "overlay" || (state !== "closed" && previous.current === "closed") || (state === "maximized" && !tab.current?.closest("aside")?.contains(document.activeElement))) {
      tab.current?.focus({ preventScroll: true });
    }
    if (state !== "docked") setPull(null);
    previous.current = state;
  }, [state]);
  useEffect(() => {
    if (state !== "overlay") return;
    const escape = (event: KeyboardEvent): void => {
      if (event.key !== "Escape" || event.defaultPrevented || event.isComposing || event.repeat || document.querySelector("[data-tb-layer]")) return;
      event.preventDefault();
      onClose();
    };
    window.addEventListener("keydown", escape);
    return () => window.removeEventListener("keydown", escape);
  }, [state, onClose]);
  return (
    <>
      {state === "overlay" && <div className={styles.scrim} data-tb="layout.scrim" onClick={pressOnce(onClose)} />}
      <div className={styles.slot} style={{ width: state === "closed" || state === "overlay" ? 0 : width }}>
        <aside id="tb-right-panel" className={styles.panel} style={maximized ? { left } : undefined} data-tb="layout.panel" data-tb-state={state} data-tb-area="panel" aria-label={t("panel.name")} hidden={state === "closed"}>
          <div className={styles.bar}>
            <div role="tablist" aria-label={t("panel.name")}>
              <button ref={tab} id="tb-overview" type="button" role="tab" aria-selected="true" aria-controls="tb-details" data-tb="panel.tab" data-tb-tab="overview">{t("panel.tab.overview")}</button>
            </div>
            {state !== "overlay" && (
              <button type="button" data-tb="panel.maximize" data-tb-shortcut="rightPanelMaximize" aria-label={maxLabel} {...maximumTip.handlers} onClick={pressOnce(maximizePanel)}>
                {maximized ? <CornersInIcon aria-hidden="true" /> : <CornersOutIcon aria-hidden="true" />}
              </button>
            )}
            {state !== "closed" && state !== "overlay" && maximumTip.tip}
            <button type="button" data-tb="panel.close" data-tb-shortcut={desktop ? "rightPanelClose" : undefined} aria-label={closeLabel} {...closeTip.handlers} onClick={pressOnce(onClose)}>
              <XIcon aria-hidden="true" />
            </button>
            {state !== "closed" && closeTip.tip}
          </div>
          <div className={styles.content} role="tabpanel" aria-labelledby="tb-overview" id="tb-details">
            {current === null && <EmptyState kind="panel-no-thread" body={t("panel.noThread")} />}
          </div>
          {state === "docked" && <WidthResizer panel shown={width} maximum={maximum} stored={stored} onWidth={(next, keep) => {
            if (keep) source.store.getState().setPanelWidth(next);
            setPull(keep || next === stored ? null : next);
          }} />}
        </aside>
      </div>
    </>
  );
}
