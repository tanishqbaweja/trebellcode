import { DotsThreeIcon } from "@phosphor-icons/react/dist/csr/DotsThree";
import { memo, useId, useMemo, useSyncExternalStore, type KeyboardEvent, type MouseEvent, type ReactNode } from "react";
import { pendingFirstMessage } from "../app/new-draft";
import { useProjectName } from "../app/projects";
import { useReadAhead } from "../conversation/read-ahead";
import { useTimes } from "../format/times";
import { useRegionDraw } from "../perf";
import type { ThreadFeedRecord } from "../protocol/wire";
import { selectFeedRecord, useTrebellStore } from "../store/store";
import { t } from "../strings/strings";
import type { MenuAnchor } from "./RowMenu";
import { folderName, harnessName, markPulses, otherHarness, pullRequestChip, rowEnd, rowState, stateWord, type Shown } from "./rows";
import styles from "./Sidebar.module.css";
import type { SidebarSource } from "./source";
import { TipLine, useTooltip } from "./Tooltip";

const numbers = new Intl.NumberFormat("en-US");

/** A text the row shows: the module's string, or data in an element of its own. */
function ShownText({ shown, className }: { readonly shown: Shown; readonly className?: string }) {
  if ("data" in shown) {
    return (
      <span className={className} data-tb-data="">
        {shown.data}
      </span>
    );
  }
  return <span className={className}>{t(shown.id, shown.values)}</span>;
}

// The row's end as one value per text, so a row whose age text stays as the clock moves on draws nothing: "d:" and a date in the
// person's locale (data), or "s:" and the module's string.
const endKey = (shown: Shown): string => ("data" in shown ? `d:${shown.data}` : `s:${t(shown.id, shown.values)}`);

/**
 * The lines of a row's tooltip and description: the mark's word (a failure with its message), the whole title, the project's name or
 * "General chat", the harness, and the date and time of the thread's last activity, or of its wake.
 */
function RowLines({ record, state }: { readonly record: ThreadFeedRecord; readonly state: ReturnType<typeof rowState> }): ReactNode {
  const projectName = useProjectName(record.project);
  const times = useTimes();
  const word = stateWord(state);
  const snoozed = record.section.kind === "snoozed" && record.snoozedUntil !== null;
  return (
    <>
      {word ? <TipLine>{t(word)}</TipLine> : null}
      {state === "failed" && record.lastError?.message ? <TipLine data>{record.lastError.message}</TipLine> : null}
      {record.title ? <TipLine data>{record.title}</TipLine> : <TipLine>{t("sidebar.row.untitled")}</TipLine>}
      {record.project ? <TipLine data>{projectName ?? folderName(record.project.path)}</TipLine> : <TipLine>{t("sidebar.row.general")}</TipLine>}
      <TipLine>
        <ShownText shown={harnessName(record.harness)} />
      </TipLine>
      <TipLine>
        {snoozed && record.snoozedUntil !== null
          ? t("sidebar.row.wakes", { time: times.full(record.snoozedUntil) })
          : t("sidebar.row.activity", { date: times.full(record.activityAtMs) })}
      </TipLine>
    </>
  );
}

export interface SidebarRowProps {
  readonly source: SidebarSource;
  readonly threadId: string;
  /** The row's place in the list and its index among the list's entries, which the keyboard moves by. */
  readonly top: number;
  readonly index: number;
  readonly current: boolean;
  readonly tabStop: boolean;
  /** Whether a working mark may pulse: the window is visible and the person has not asked for reduced motion. */
  readonly canPulse: boolean;
  readonly menuOpen: boolean;
  /** The row menu's element id, which the menu button names while the menu is open for this row. */
  readonly menuId: string;
  /** Opens the row's menu where it was asked for; toggle: the menu button's press, which closes the menu open for this row. */
  readonly onMenu: (threadId: string, anchor: MenuAnchor, toggle: boolean) => void;
}

/**
 * A thread on one line (SIDEBAR-ROW-01): its status mark, its title, a chip naming another harness, its pull request's number, and at
 * the end its age, or for a snoozed thread when it wakes. The title alone gives way, with an ellipsis. A press opens the thread
 * (SIDEBAR-OPEN-01), and the pointer resting on the row reads it ahead (CONV-HISTORY-02). The menu button shows at its end while the
 * pointer is on the row or the keyboard is in it.
 */
export const SidebarRow = memo(function SidebarRow({ source, threadId, top, index, tabStop, current, canPulse, menuOpen, menuId, onMenu }: SidebarRowProps) {
  useRegionDraw("sidebarRenders");
  const select = useMemo(() => selectFeedRecord(threadId), [threadId]);
  const row = useTrebellStore(source.store, select);
  const message = useTrebellStore(source.store, state => pendingFirstMessage(state, threadId));
  const record = row && message ? { ...row, title: message } : row;
  const descriptionId = useId();
  const readAhead = useReadAhead(record ? source.readAhead(record) : null);
  const { handlers, tip } = useTooltip(() => (record ? <RowLines record={record} state={rowState(record)} /> : null));
  const { clock } = source;
  const times = useTimes();
  const end = useSyncExternalStore(
    clock.subscribe,
    () => (record ? endKey(rowEnd(record, clock.now(), times)) : ""),
    () => (record ? endKey(rowEnd(record, clock.now(), times)) : ""),
  );
  if (!record) return null;

  const state = rowState(record);
  const word = stateWord(state);
  const chip = pullRequestChip(record, value => numbers.format(value));
  const pulses = canPulse && markPulses(state);
  const anchorOf = (element: Element): MenuAnchor => {
    const box = element.getBoundingClientRect();
    return { left: box.left, top: box.top, bottom: box.bottom };
  };
  const menuKey = (event: KeyboardEvent<HTMLButtonElement>): void => {
    if (event.key === "ContextMenu" || (event.key === "F10" && event.shiftKey)) {
      event.preventDefault();
      onMenu(record.id, anchorOf(event.currentTarget), false);
      return;
    }
    handlers.onKeyDown(event);
  };

  return (
    <div className={styles.row} style={{ transform: `translateY(${String(top)}px)` }} data-current={current ? "" : undefined}>
      <button
        type="button"
        className={styles.rowMain}
        data-tb="sidebar.row"
        data-tb-thread-id={record.id}
        data-tb-state={state}
        data-tb-entry={index}
        tabIndex={tabStop ? 0 : -1}
        aria-current={current ? "page" : undefined}
        aria-describedby={descriptionId}
        onClick={() => source.openThread(record.id)}
        onContextMenu={(event: MouseEvent<HTMLButtonElement>) => {
          event.preventDefault();
          onMenu(record.id, { left: event.clientX, top: event.clientY, bottom: event.clientY }, false);
        }}
        onKeyDown={menuKey}
        onFocus={handlers.onFocus}
        onBlur={handlers.onBlur}
        onPointerEnter={event => {
          readAhead.onPointerEnter();
          handlers.onPointerEnter(event);
        }}
        onPointerLeave={() => {
          readAhead.onPointerLeave();
          handlers.onPointerLeave();
        }}
      >
        <span className={styles.mark} data-tb="sidebar.row.mark" data-mark={state} {...(pulses ? { "data-tb-loop": "" } : {})}>
          {word ? <span className={styles.hiddenWord}>{t(word)}</span> : null}
        </span>
        {record.title ? (
          <span className={styles.title} data-tb-data="">
            {record.title}
          </span>
        ) : (
          <span className={styles.title}>{t("sidebar.row.untitled")}</span>
        )}
        {otherHarness(record) ? (
          <span className={styles.chip} data-tb="sidebar.row.harness">
            <ShownText shown={harnessName(record.harness)} />
          </span>
        ) : null}
        {chip !== null ? (
          <span className={styles.chip} data-tb="sidebar.row.pr" data-tb-data="">
            {chip}
          </span>
        ) : null}
        <span className={styles.age} data-tb="sidebar.row.age">
          {end.startsWith("d:") ? <span data-tb-data="">{end.slice(2)}</span> : end.slice(2)}
        </span>
      </button>
      <button
        type="button"
        className={styles.menuButton}
        data-tb="sidebar.row.menuButton"
        aria-label={t("sidebar.row.menu")}
        aria-haspopup="menu"
        aria-expanded={menuOpen}
        aria-controls={menuOpen ? menuId : undefined}
        tabIndex={-1}
        onClick={event => onMenu(record.id, anchorOf(event.currentTarget), true)}
      >
        <DotsThreeIcon className={styles.menuIcon} weight="bold" aria-hidden="true" focusable="false" />
      </button>
      <span id={descriptionId} hidden>
        <RowLines record={record} state={state} />
      </span>
      {tip}
    </div>
  );
});
