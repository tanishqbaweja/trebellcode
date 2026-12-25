import { Component, createContext, lazy, memo, Suspense, use, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ErrorInfo, type ReactNode } from "react";
import { ArrowsInLineVerticalIcon } from "@phosphor-icons/react/dist/csr/ArrowsInLineVertical";
import { ArrowsLeftRightIcon } from "@phosphor-icons/react/dist/csr/ArrowsLeftRight";
import { BrainIcon } from "@phosphor-icons/react/dist/csr/Brain";
import { CaretDownIcon } from "@phosphor-icons/react/dist/csr/CaretDown";
import { CaretRightIcon } from "@phosphor-icons/react/dist/csr/CaretRight";
import { CheckIcon } from "@phosphor-icons/react/dist/csr/Check";
import { FileIcon } from "@phosphor-icons/react/dist/csr/File";
import { FilePlusIcon } from "@phosphor-icons/react/dist/csr/FilePlus";
import { FileTextIcon } from "@phosphor-icons/react/dist/csr/FileText";
import { ImageIcon } from "@phosphor-icons/react/dist/csr/Image";
import { MagnifyingGlassIcon } from "@phosphor-icons/react/dist/csr/MagnifyingGlass";
import { PencilSimpleIcon } from "@phosphor-icons/react/dist/csr/PencilSimple";
import { PlugIcon } from "@phosphor-icons/react/dist/csr/Plug";
import { StackIcon } from "@phosphor-icons/react/dist/csr/Stack";
import { TerminalWindowIcon } from "@phosphor-icons/react/dist/csr/TerminalWindow";
import { WarningIcon } from "@phosphor-icons/react/dist/csr/Warning";
import { WarningCircleIcon } from "@phosphor-icons/react/dist/csr/WarningCircle";
import { WaveformIcon } from "@phosphor-icons/react/dist/csr/Waveform";
import { WrenchIcon } from "@phosphor-icons/react/dist/csr/Wrench";
import { attachmentName } from "../../../src/attachment-line.mjs";
import { clockText, durationText } from "../format/durations";
import { LEVEL_NAMES, nameOf } from "../format/names";
import { useTimes } from "../format/times";
import { formatTokens } from "../format/tokens";
import { recordFolder } from "../app/new-draft";
import { FileLinks, type FileReference } from "../markdown/file-links";
import { useMarkdown } from "../markdown/load";
import { ChangedFiles } from "./ChangedFiles";
import { ChartCard } from "./ChartCard";
import { chartName } from "./charts";
import { readReply } from "./marks";
import { ReplyOffers } from "./ReplyOffers";
import { CopyButton } from "./CopyButton";
import { StepPictures } from "./StepPictures";
import { pressOnce } from "../press/press-once";
import { isContextItem, isNoticeItem, isSegmentItem, isSessionHandoffItem, isTextItem, isUserMessageItem } from "../protocol/wire";
import type { NoticeItem, StepPicture, SubmitDraft, SupersededMark, UserMessageItem } from "../protocol/wire";
import { RequestView } from "../requests/RequestView";
import type { RequestRow } from "../requests/rows";
import type { ItemRecord, SendRecord } from "../store/records";
import { itemAt, itemKey, itemTimesAt, selectChoices, threadOwner, turnItemList, turnItems, turnKey, useTrebellStore, type TrebellState, type TrebellStore } from "../store/store";
import { t, type StringId } from "../strings/strings";
import { TAIL_LINES } from "./estimate";
import { limitWords } from "./limit-words";
import { harnessOf, liveLine, providerName, reasoningDone, sendLine, textDone, WAIT_WORDS, workingLine, type LiveLine, type WorkingLine } from "./lines";
import { planProgress, PlanSteps } from "./Plan";
import { planIsLong } from "./proposed-plan";
import { reasoningItemText, reasoningPreview } from "./reasoning-text";
import type { ChangesRow, ChoiceRow, CompactionRow, ConversationRow, EndRow, GroupRow, HostNoteRow, LiveRow, MessageRow, NoticeRow, PlanRow, ReasoningRow, RetryRow, SendNoticeRow, StepRow, StepsRemovedRow, TextRow, TurnLineRow, UnknownRow } from "./rows";
import { isAnswer, rowKey } from "./rows";
import { commandFacts, isCommand, runningTail } from "./step-details";
import { LineCounts, StepBody } from "./StepBody";
import { STEP_ACTIONS, stepAction, stepLines, stepPictures, stepStatus, stepWords, wordsText, type StepAction, type StepStatus, type ToolItem } from "./steps";
import styles from "./Conversation.module.css";

// The conversation's rows as they draw (03-conversation): the person's message (CONV-MSG-01), the turn's line, working and then folded
// (CONV-LIVE-01, CONV-FOLD-01), the model's text (CONV-TEXT-01) and reasoning (CONV-REASON-01), tool steps and their groups (CONV-STEP-01
// to CONV-STEP-03, CONV-GROUP-01), the notices (CONV-NOTICE-01), how a turn ended without an answer (CONV-ERROR-01), the live tool line
// (CONV-LIVE-02) and the compaction divider (CONV-COMPACT-01). Each row is given its row from the row model (rows.ts) and reads its own
// item from the store, so a streamed delta draws the row it grows and no other (PERF-P1); the two lines read what they say as one string,
// so they draw only when it changes, and a clock draws its row once a second at most. Words the server sends (the person's text, the
// model's text, a command line, an error, a file's name) are data, in elements marked data-tb-data; every other word is the string
// module's. A row is spaced by its own padding, never a margin, as the virtual list measures the row's own box
// (docs/ui-spec/notes/virtual-list.md).

/** What every row of one conversation reads: its store, its thread, and in a test build the rows that break and the count of drawings. */
export interface ConversationScope {
  readonly store: TrebellStore;
  readonly threadId: string;
  readonly breaks: ReadonlySet<string> | null;
  /** In a test build, told each time a row draws, by the row's key: the render count PERF-P1 is held by. */
  readonly onDraw: ((rowKey: string) => void) | null;
  /** In a test build, told the length of each Markdown text parsed: the parse count PERF-P2 is held by. */
  readonly onParse: ((length: number) => void) | null;
  /** Force stop of a turn whose Stop went unanswered (CONV-STOP-01), where whoever shows the conversation offers it. */
  readonly onForceStop: ((turnId: string) => void) | null;
  /** Puts words into the message box, where whoever shows the conversation has one (CONV-MARK-01). */
  readonly onCompose?: ((words: string) => void) | null;
}

export const ConversationScopeContext = createContext<ConversationScope | null>(null);
// A file a reply names is read and shown by code of its own, which the first one opened loads (PERF-BUDGET-02).
const ReplyFile = lazy(() => import("./ReplyFile").then(part => ({ default: part.ReplyFile })));

function useScope(): ConversationScope {
  const scope = use(ConversationScopeContext);
  if (!scope) throw new Error("A conversation row draws inside its conversation");
  return scope;
}

function useItem(tKey: string | null, key: string | null): ItemRecord | null {
  const { store } = useScope();
  return useTrebellStore(store, state => (tKey === null || key === null ? null : (itemAt(state, tKey, key) ?? null)));
}

/** Whether the person opened a step, a thought or a replaced attempt in this thread. */
function useOpened(key: string): boolean {
  const { store, threadId } = useScope();
  return useTrebellStore(store, state => selectChoices(threadId)(state)[key] === true);
}

/** A row that breaks while drawing in a test build (CONV-ROWS-01 e): its item is one of the scope's breaks. */
function useBreaks(item: ItemRecord | null): void {
  const { breaks } = useScope();
  if (item && breaks?.has(item.id)) throw new Error(`The test build breaks the row of ${item.id}`);
}

/** Counts each drawing a row commits, after it commits, for a test build's render count (PERF-P1). */
function useDraw(key: string): void {
  const { onDraw } = useScope();
  useLayoutEffect(() => {
    onDraw?.(key);
  });
}

/**
 * Counts a clock's own drawings in its row's render count (PERF-P1): those its second turning causes. A drawing of the row around it,
 * which draws the clock too, is the row's own and counted once, by the row.
 */
function useTickDraw(key: string, seconds: number): void {
  const { onDraw } = useScope();
  const drawn = useRef<number | null>(null);
  useLayoutEffect(() => {
    if (drawn.current !== null && drawn.current !== seconds) onDraw?.(key);
    drawn.current = seconds;
  });
}

/** Whether a turn runs: its rows draw the rail of a running turn's work (CONV-LIVE-03). */
function useTurnRunning(turnId: string | null): boolean {
  const { store, threadId } = useScope();
  return useTrebellStore(store, state => turnId !== null && state.turns.byKey[turnKey(threadId, turnId)]?.status === "inProgress");
}

/** One row of the conversation: the row its kind draws, inside a boundary that holds a break to this row alone. */
export const ConversationRowView = memo(function ConversationRowView({ row }: { readonly row: ConversationRow }) {
  return (
    <RowBoundary rowKey={row.key}>
      <RowBody row={row} />
    </RowBoundary>
  );
});

function RowBody({ row }: { readonly row: ConversationRow }) {
  switch (row.kind) {
    case "message":
      return <MessageRowView row={row} />;
    case "turnLine":
      return <TurnLineView row={row} />;
    case "text":
      return <TextRowView row={row} />;
    case "reasoning":
      return <ReasoningRowView row={row} />;
    case "step":
      return <StepRowView row={row} />;
    case "group":
      return <GroupRowView row={row} />;
    case "changes":
      return <ChangesRowView row={row} />;
    case "stepsRemoved":
      return <StepsRemovedRowView row={row} />;
    case "plan":
      return <PlanRowView row={row} />;
    case "retry":
      return <RetryRowView row={row} />;
    case "notice":
      return <NoticeRowView row={row} />;
    case "sendNotice":
      return <SendNoticeRowView row={row} />;
    case "request":
      return <RequestRowView row={row} />;
    case "end":
      return <EndRowView row={row} />;
    case "live":
      return <LiveLineView row={row} />;
    case "compaction":
      return <CompactionRowView row={row} />;
    case "choice":
      return <ChoiceRowView row={row} />;
    case "hostNote":
      return <HostNoteRowView row={row} />;
    case "unknown":
      return <UnknownRowView row={row} />;
  }
}

/** That the turn's steps were deleted, and when (CONV-FOLD-01). */
function StepsRemovedRowView({ row }: { readonly row: StepsRemovedRow }) {
  useDraw(row.key);
  const times = useTimes();
  return (
    <div className={styles.row} data-tb-row-id={row.key} data-tb="turn.stepsRemoved" data-tb-count={row.count} data-tb-turn-id={row.turnId}>
      <p className={`${styles.lane} ${styles.quiet}`}>{t("conv.steps.removed", { count: row.count, date: times.date(row.atMs, Date.now()) })}</p>
    </div>
  );
}

/**
 * The turn's plan (CONV-PLAN-01): how far it is on one line, its steps under it while the turn runs, and once the turn has ended only
 * when the person opens it. The person's own press holds either way.
 */
function PlanRowView({ row }: { readonly row: PlanRow }) {
  useDraw(row.key);
  const { store, threadId } = useScope();
  const running = useTurnRunning(row.turnId);
  const plan = useTrebellStore(store, state => state.turns.byKey[row.turnKey]?.plan ?? null);
  const open = useTrebellStore(store, state => selectChoices(threadId)(state)[row.key]) ?? running;
  if (!plan) return null;
  const Caret = open ? CaretDownIcon : CaretRightIcon;
  return (
    <div className={styles.row} data-tb-row-id={row.key} data-tb="turn.plan" data-tb-turn-id={row.turnId}>
      <div className={workLane(running, styles.stepRow)}>
        <button type="button" className={`${styles.toggle} ${styles.stepLine}`} data-tb="plan.toggle" aria-expanded={open} aria-label={t(open ? "conv.plan.hide" : "conv.plan.show")}
          onClick={() => store.getState().choose(threadId, row.key, !open)}>
          <Caret className={styles.mark} aria-hidden="true" focusable="false" />
          <span>{t("conv.plan")}</span>
          <span className={styles.status}>{planProgress(plan).words}</span>
        </button>
        {open && <div className={styles.planBody}><PlanSteps plan={plan} /></div>}
      </div>
    </div>
  );
}

/**
 * A request its harness sends again by itself (CONV-RETRY-01): while it waits, what the harness says of it, the time until it goes being
 * the live tool line's; once the turn went on or ended, one line saying so, which opens to what the harness had said.
 */
function RetryRowView({ row }: { readonly row: RetryRow }) {
  useDraw(row.key);
  const { store, threadId } = useScope();
  const running = useTurnRunning(row.turnId);
  const retry = useTrebellStore(store, state => state.turns.byKey[row.turnKey]?.retries?.find(entry => entry.id === row.retryId) ?? null);
  const open = useOpened(row.key);
  if (!retry) return null;
  // A turn that ended waits for nothing, also one a restart of Trebell cut off in its wait.
  const state = retry.state === "running" && !running ? "stopped" : retry.state;
  const hooks = { "data-tb-row-id": row.key, "data-tb": "turn.retry", "data-tb-state": state, "data-tb-turn-id": row.turnId };
  if (state === "running") {
    return (
      <div className={styles.row} {...hooks}>
        <div className={workLane(running, styles.error)}>
          <WarningIcon className={`${styles.mark} ${styles.warningMark}`} aria-hidden="true" focusable="false" />
          <p className={styles.errorText} role="status">
            {t("conv.retry")} <span dir="auto" data-tb-data="">{retry.message}</span>
          </p>
        </div>
      </div>
    );
  }
  const Caret = open ? CaretDownIcon : CaretRightIcon;
  return (
    <div className={styles.row} {...hooks}>
      <div className={workLane(running, styles.reasoning)}>
        <button type="button" className={styles.toggle} data-tb="retry.toggle" aria-expanded={open} aria-label={t(open ? "conv.retry.hide" : "conv.retry.show")}
          onClick={pressOnce(() => store.getState().choose(threadId, row.key, !open))}>
          <Caret className={styles.mark} aria-hidden="true" focusable="false" />
          <span>{t(state === "recovered" ? "conv.retry.recovered" : "conv.retry.stopped")}</span>
        </button>
        {open && <p className={styles.why} dir="auto" data-tb="retry.message" data-tb-data="">{retry.message}</p>}
      </div>
    </div>
  );
}

/** RequestView also draws standalone cards outside the conversation. Only the row in the list counts here. */
function RequestRowView({ row }: { readonly row: RequestRow }) {
  useDraw(row.key);
  return <RequestView row={row} />;
}

interface BoundaryProps {
  readonly rowKey: string;
  readonly children: ReactNode;
}

/**
 * A row that breaks while drawing shows in its place as one line saying so, with Reload for that row, and the rows around it draw as
 * before (CONV-ROWS-01, LAYOUT-ERROR-01's contained break). Reload draws the row again.
 */
class RowBoundary extends Component<BoundaryProps, { readonly failed: boolean }> {
  override state = { failed: false };

  static getDerivedStateFromError(): { failed: boolean } {
    return { failed: true };
  }

  override componentDidCatch(error: unknown, info: ErrorInfo): void {
    console.error("A conversation row could not be drawn", error, info.componentStack);
  }

  override render(): ReactNode {
    if (!this.state.failed) return this.props.children;
    return (
      <div className={styles.row} data-tb-row-id={this.props.rowKey} data-tb="row.failed">
        <div className={`${styles.lane} ${styles.quiet}`}>
          <WarningCircleIcon className={styles.mark} aria-hidden="true" focusable="false" />
          <span>{t("conv.row.failed")}</span>
          <button type="button" className={styles.reload} data-tb="row.reload" onClick={() => this.setState({ failed: false })}>
            {t("conv.row.reload")}
          </button>
        </div>
      </div>
    );
  }
}

/** The data-tb hooks every item's row carries (CONV-ROWS-01). */
function itemHooks(row: { readonly key: string; readonly turnId: string | null }, item: ItemRecord | null, kind: string) {
  return {
    "data-tb-row-id": row.key,
    "data-tb": "turn.item",
    "data-tb-item-id": item?.id,
    "data-tb-turn-id": row.turnId ?? undefined,
    "data-tb-kind": kind,
  };
}

/** The lane of a row of a turn's work: the rail of the running turn runs down its left (CONV-LIVE-03). */
const workLane = (running: boolean, ...classes: (string | undefined)[]): string => [styles.lane, running ? styles.rail : "", ...classes].filter(Boolean).join(" ");

// Every clock of the page reads the time at one shared tick, four times a second. Clocks whose seconds turn together share a commit,
// and a call's clock can keep its own start without adding a second commit during a reply (PERF-P2).
const clockTicks = new Set<() => void>();
let clockTimer: ReturnType<typeof setInterval> | null = null;

function onClockTick(listener: () => void): () => void {
  clockTicks.add(listener);
  clockTimer ??= setInterval(() => {
    for (const tick of clockTicks) tick();
  }, 250);
  return () => {
    clockTicks.delete(listener);
    if (clockTicks.size === 0 && clockTimer !== null) {
      clearInterval(clockTimer);
      clockTimer = null;
    }
  };
}

/** The whole seconds from a server time to now, or from now to it when counting down, never below 0, read again as each second turns. */
function useSeconds(atMs: number, down: boolean): number {
  const { store } = useScope();
  const offset = useTrebellStore(store, state => state.connection.clockOffsetMs ?? 0);
  const read = (): number => {
    const now = Date.now() + offset;
    return Math.max(0, down ? Math.ceil((atMs - now) / 1000) : Math.floor((now - atMs) / 1000));
  };
  const [seconds, setSeconds] = useState(read);
  // Read four times a second, a drawing only when the second it reads changes: the clock is never more than a quarter second late. A
  // reading of the second it last set sets nothing: React does not always see at once that a state set to what it holds changes nothing,
  // and the first such set after each drawing drew the clock again to find out, a commit a second beyond its own (PERF-P2).
  const last = useRef(seconds);
  useEffect(() => {
    const tick = (): void => {
      const now = Date.now() + offset;
      const next = Math.max(0, down ? Math.ceil((atMs - now) / 1000) : Math.floor((now - atMs) / 1000));
      if (next === last.current) return;
      last.current = next;
      setSeconds(next);
    };
    tick();
    return onClockTick(tick);
  }, [atMs, down, offset]);
  return seconds;
}

/**
 * A running clock (PRIN-VOICE-02): 0:42, counted from a start the server gave, through the hello's clock offset (PRIN-THIN-01), in its
 * own element. It draws its row again once a second.
 */
function Clock({ from, rowKey, hook, label }: { readonly from: number; readonly rowKey: string; readonly hook?: string; readonly label?: string }) {
  const seconds = useSeconds(from, false);
  useTickDraw(rowKey, seconds);
  return (
    <span className={styles.clock} data-tb={hook} data-tb-clock={from} aria-label={label} data-tb-data="">
      {clockText(seconds * 1000)}
    </span>
  );
}

/** The time until a server time, never below 0:00, drawn again once a second. */
function Countdown({ at, rowKey }: { readonly at: number; readonly rowKey: string }) {
  const seconds = useSeconds(at, true);
  useTickDraw(rowKey, seconds);
  return <span className={styles.clock} data-tb-clock={at} data-tb-data="">{clockText(seconds * 1000)}</span>;
}

/**
 * The call starts at a different time from the turn. Only its digits change as it answers, so the shared tick updates one text node
 * instead of scheduling a second React drawing while the reply streams (CONV-LIVE-02, PERF-P1). React owns the empty span around it.
 */
function CallClock({ from }: { readonly from: number }) {
  const { store } = useScope();
  const offset = useTrebellStore(store, state => state.connection.clockOffsetMs ?? 0);
  const cell = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    if (!cell.current) return;
    const digits = document.createTextNode("");
    cell.current.replaceChildren(digits);
    const tick = (): void => {
      const next = clockText(Date.now() + offset - from);
      if (digits.data !== next) digits.data = next;
    };
    tick();
    return onClockTick(tick);
  }, [from, offset]);
  return <span ref={cell} className={styles.clock} data-tb-clock={from} data-tb-data="" />;
}

/**
 * The working mark (PRIN-MOTION-01): it pulses while the turn works, stepped at two changes a second, paused while it is out of view or
 * the page is hidden, and rests while the person is waited on; reduced motion stops it (src/styles/global.css).
 */
function WorkMark({ pulsing }: { readonly pulsing: boolean }) {
  const mark = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const element = mark.current;
    if (!pulsing || !element) return;
    let inView = true;
    const apply = (): void => {
      if (inView && document.visibilityState !== "hidden") element.removeAttribute("data-tb-paused");
      else element.setAttribute("data-tb-paused", "");
    };
    const observer =
      typeof IntersectionObserver === "function"
        ? new IntersectionObserver(entries => {
            inView = entries.some(entry => entry.isIntersecting);
            apply();
          })
        : null;
    observer?.observe(element);
    document.addEventListener("visibilitychange", apply);
    apply();
    return () => {
      observer?.disconnect();
      document.removeEventListener("visibilitychange", apply);
      element.removeAttribute("data-tb-paused");
    };
  }, [pulsing]);
  return <span ref={mark} className={pulsing ? styles.pulse : styles.rest} data-tb-loop={pulsing ? "" : undefined} aria-hidden="true" />;
}

const FILE_KINDS = { localImage: "image", localAudio: "audio", mention: "file" } as const;
type FileKind = (typeof FILE_KINDS)[keyof typeof FILE_KINDS];
const FILE_MARKS: Readonly<Record<FileKind, typeof FileIcon>> = { image: ImageIcon, audio: WaveformIcon, file: FileIcon };

interface MessageFile {
  readonly kind: FileKind;
  readonly path: string;
  readonly name: string;
}

/** A message's text and its files, from the server's copy of it. */
function messageParts(content: UserMessageItem["content"]): { readonly text: string; readonly files: readonly MessageFile[] } {
  const text = content.map(part => (part.type === "text" ? part.text : "")).filter(Boolean).join("\n");
  const files = content.flatMap(part => (part.type === "text" ? [] : [{ kind: FILE_KINDS[part.type], path: part.path, name: attachmentName(part.name || part.path) }]));
  return { text, files };
}

/** A message as the person sent it, before the server's copy comes: its text, its attached files by their kind, and its mentions. */
function draftParts(draft: SubmitDraft): { readonly text: string; readonly files: readonly MessageFile[] } {
  const kindOf = (mime: string): FileKind => (mime.startsWith("image/") ? "image" : mime.startsWith("audio/") ? "audio" : "file");
  const files = [
    ...draft.attachments.map(file => ({ kind: kindOf(file.mime), path: file.path, name: file.name || attachmentName(file.path) })),
    ...draft.contextChips.map(chip => ({ kind: "file" as const, path: chip.path, name: attachmentName(chip.path) })),
  ];
  return { text: draft.text, files };
}

function useSend(clientId: string | null): SendRecord | null {
  const { store } = useScope();
  return useTrebellStore(store, state => (clientId === null ? null : (state.sends.byClientId[clientId] ?? null)));
}

/**
 * The person's message (CONV-MSG-01): a bubble on the right of the lane with each file it went with by its name, the server's copy once
 * it comes; before it, from the press of Send, the send as the person sent it, under the key the server's copy keeps.
 */
function MessageRowView({ row }: { readonly row: MessageRow }) {
  const { store, threadId } = useScope();
  const item = useItem(row.turnKey, row.itemKey);
  const send = useSend(row.sendId);
  useBreaks(item);
  useDraw(row.key);
  const running = useTurnRunning(row.turnId);
  const { text, files } = item && isUserMessageItem(item) ? messageParts(item.content) : send ? draftParts(send.draft) : { text: "", files: [] };
  const note = row.steered && item && isUserMessageItem(item) && typeof item.notSent === "string" ? item.notSent : null;
  // The harness has the message and has not read it yet: after the step that runs, however long that takes.
  const waits = row.steered && running && item !== null && isUserMessageItem(item) && item.waits === true;
  const harness = useTrebellStore(store, state => (waits ? harnessOf(state, threadId) : ""));
  const state = row.sendId !== null ? "sending" : note ? "notSent" : waits ? "waiting" : row.steered ? "steered" : "sent";
  return (
    <div className={styles.row} {...itemHooks(row, item, "userMessage")} data-tb-state={state}>
      <div className={row.steered ? workLane(running, styles.message) : `${styles.lane} ${styles.message}`}>
        {row.steered && !note && (
          <p className={styles.steered} data-tb="message.steered">
            {waits ? t("conv.message.waits", { harness }) : t("conv.message.steered")}
          </p>
        )}
        <div className={styles.bubble}>
          {text && (
            <p className={styles.messageText} dir="auto" data-tb-data="">
              {text}
            </p>
          )}
          {files.length > 0 && (
            <ul className={styles.files} aria-label={t("conv.message.files")}>
              {files.map((file, index) => {
                const Mark = FILE_MARKS[file.kind];
                return (
                  <li key={`${file.path}\n${String(index)}`} className={styles.file} data-tb="message.file" data-tb-file-kind={file.kind} data-tb-data="">
                    <Mark className={styles.mark} aria-hidden="true" focusable="false" />
                    <span className={styles.fileName} title={file.path}>
                      {file.name}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
        {note && <p className={styles.notSent} data-tb="message.notSent" data-tb-data="" role="status" dir="auto">{note}</p>}
      </div>
    </div>
  );
}

/** What a turn line says now, as one string, so the line draws only when it changes: its turn's line, or before the turn its send's. */
function workingLineText(state: TrebellState, threadId: string, row: TurnLineRow): string {
  const turn = row.turnKey === null ? undefined : state.turns.byKey[row.turnKey];
  if (!turn || row.turnKey === null) {
    const send = row.sendId === null ? undefined : state.sends.byClientId[row.sendId];
    return send ? JSON.stringify(sendLine(state, threadId, send)) : "";
  }
  // An ended turn's line needs none of its items; a running turn's reads whether a step waits for its approval.
  const items = turn.status === "inProgress" ? turnItemList(state, row.turnKey) : [];
  return JSON.stringify(workingLine(state, threadId, turn, items, row.steps, durationText));
}

/**
 * The turn's line (CONV-LIVE-01, CONV-FOLD-01): under the person's message, the working line with its mark and clock while the turn runs,
 * then, in the same element, the fold line saying how the turn ended. Pressing it folds or opens the turn's work, whatever the turn's
 * state, and the turn keeps the choice. Its right side names the turn's harness, model and access level.
 */
function TurnLineView({ row }: { readonly row: TurnLineRow }) {
  useDraw(row.key);
  const { store, threadId } = useScope();
  const said = useTrebellStore(store, state => workingLineText(state, threadId, row));
  if (!said) return null;
  const line = JSON.parse(said) as WorkingLine;
  const ended = line.state === "ended";
  const Caret = row.open ? CaretDownIcon : CaretRightIcon;
  return (
    <button
      type="button"
      className={`${styles.row} ${styles.lineButton}`}
      data-tb-row-id={row.key}
      data-tb="turn.working"
      data-tb-key={row.key}
      data-tb-turn-id={row.turnId ?? undefined}
      data-tb-state={line.state}
      data-tb-step={line.step ?? undefined}
      data-tb-outcome={line.outcome ?? undefined}
      data-tb-steps={row.steps}
      data-tb-failed={row.failed}
      aria-expanded={row.open}
      aria-label={t(row.open ? "conv.fold.hide" : "conv.fold.show")}
      onClick={() => store.getState().choose(threadId, row.key, !row.open)}
    >
      <span className={`${styles.lane} ${styles.line}`}>
        {ended ? <Caret className={styles.mark} aria-hidden="true" focusable="false" /> : <WorkMark pulsing={line.pulsing} />}
        <span className={styles.lineWords}>{line.words}</span>
        {line.clockFrom !== null && <Clock from={line.clockFrom} rowKey={row.key} />}
        {ended && row.failed > 0 && <span className={styles.failedMark}>{t("conv.group.failed", { count: row.failed })}</span>}
        {!ended && <span className={styles.railHead} data-tb="turn.rail" data-tb-steps={row.steps} />}
        <span className={styles.meta} data-tb="turn.meta">
          {line.meta}
        </span>
      </span>
    </button>
  );
}

/** The phase a text row shows: an open segment's is not known yet, and a turn's reply as one text is its final text. */
function textPhase(item: ItemRecord | null, row: TextRow): "open" | "commentary" | "final" {
  if (item && isSegmentItem(item)) return item.superseded ? "commentary" : item.phase ?? "open";
  return row.restartCut ? "commentary" : "final";
}

const REPLACED_REASONS: Readonly<Record<SupersededMark["reason"], StringId>> = {
  restart: "conv.replaced.restart",
  steer: "conv.replaced.steer",
  rejected: "conv.replaced.rejected",
  replaced: "conv.replaced.replaced",
};

/** The segment keeps its key and its place. Its old Markdown need not draw until the person opens it (CONV-REPLACED-01). */
function ReplacedAttempt({ rowKey, reason, children }: { readonly rowKey: string; readonly reason: SupersededMark["reason"]; readonly children: ReactNode }) {
  const { store, threadId } = useScope();
  const open = useOpened(rowKey);
  const Caret = open ? CaretDownIcon : CaretRightIcon;
  const why = t(REPLACED_REASONS[reason]);
  return (
    <>
      <button
        type="button"
        className={styles.toggle}
        data-tb="turn.replaced"
        data-tb-reason={reason}
        aria-expanded={open}
        aria-label={t(open ? "conv.replaced.hide" : "conv.replaced.show")}
        aria-description={why}
        onClick={pressOnce(() => store.getState().choose(threadId, rowKey, !open))}
      >
        <Caret className={styles.mark} aria-hidden="true" focusable="false" />
        <span className={styles.reasoningLabel}>{t("conv.replaced")}</span>
        <OneLine text={why} />
      </button>
      {open && children}
    </>
  );
}

/** When a finished answer's turn ended. Older turns can lack it. */
function ReplyTime({ turnKey: key }: { readonly turnKey: string }) {
  const { store } = useScope();
  const end = useTrebellStore(store, state => state.turns.byKey[key]?.completedAt ?? null);
  const offset = useTrebellStore(store, state => state.connection.clockOffsetMs ?? 0);
  const at = end === null ? null : new Date(end * 1000);
  const times = useTimes();
  const full = at && times.full(at.getTime());
  const [now, setNow] = useState(Date.now);
  const today = at?.toDateString() === new Date(now + offset).toDateString();
  // Only a visible answer from today needs a wakeup. Use local midnight, not 24 hours after the reply or a polling clock.
  useEffect(() => {
    if (!today) return;
    const midnight = new Date(now + offset);
    midnight.setHours(24, 0, 0, 0);
    const timer = window.setTimeout(() => setNow(Date.now()), Math.max(0, midnight.getTime() - offset - Date.now()));
    return () => window.clearTimeout(timer);
  }, [today, now, offset]);
  return at && full ? (
    <time className={styles.oneLine} data-tb="reply.time" data-tb-data="" dateTime={at.toISOString()} title={full}>
      {today ? times.clock(at.getTime()) : full}
    </time>
  ) : null;
}

/** What a finished answer offers (CONV-REPLY-01). */
function ReplyActions({ row, text }: { readonly row: TextRow; readonly text: string }) {
  return (
    <div className={`${styles.lane} ${styles.facts} ${styles.replyActions}`} data-tb="reply.actions" data-tb-turn-id={row.turnId}>
      <CopyButton text={text} name={t("conv.reply.copyName")} hook="reply.copy" />
      <ReplyTime turnKey={row.turnKey} />
    </div>
  );
}

// What a person does with a plan is code of its own, which the first finished one loads (PERF-BUDGET-02). Its place is kept meanwhile.
const PlanActions = lazy(() => import("./PlanActions").then(part => ({ default: part.PlanActions })));

/** The frame of a plan its harness proposes (CONV-PROPOSAL-01): the plan, folded when it is long and no longer the newest, and what to do with it. */
function ProposedPlan({ row, text, done, running, children }: { readonly row: TextRow; readonly text: string; readonly done: boolean; readonly running: boolean; readonly children: ReactNode }) {
  const { store, threadId, onCompose = null } = useScope();
  const folder = useTrebellStore(store, state => recordFolder(state.threads.byId[threadId])?.path ?? null);
  const environmentId = useTrebellStore(store, state => recordFolder(state.threads.byId[threadId])?.environmentId ?? null);
  const folded = row.proposal === "folded";
  return (
    <section className={styles.plan} aria-label={t("conv.proposal")} data-tb="plan.proposal" data-tb-state={folded ? "folded" : "whole"}>
      <p className={styles.planName} aria-hidden="true">{t("conv.proposal")}</p>
      <div className={folded ? styles.planFolded : undefined}>{children}</div>
      {done && planIsLong(text) && (
        <button type="button" className={styles.planMore} data-tb="plan.more" aria-expanded={!folded} onClick={() => store.getState().choose(threadId, row.key, folded)}>
          {t(folded ? "conv.proposal.more" : "conv.proposal.less")}
        </button>
      )}
      <div className={styles.planFoot}>
        {done && (
          <Suspense fallback={null}>
            <PlanActions text={text} turnId={row.turnId} folder={folder} environmentId={environmentId} onAnswer={onCompose}>
              {!running && <ReplyTime turnKey={row.turnKey} />}
            </PlanActions>
          </Suspense>
        )}
      </div>
    </section>
  );
}

/** Text of the model's as its Markdown, or as it was written when the renderer could not be had (LAYOUT-ERROR-03). */
function Prose({ text, done }: { readonly text: string; readonly done: boolean }) {
  const { onParse } = useScope();
  const markdown = useMarkdown();
  if (markdown === "failed") return <p className={styles.plain}>{text}</p>;
  return markdown && <markdown.StreamingMarkdown text={text} done={done} onParse={onParse} />;
}

/**
 * The model's text (CONV-TEXT-01) as Markdown, drawn block by block as it streams (CONV-STREAM-01): each finished block is parsed once and
 * kept, and only the open block at the end is parsed again as text arrives. Until the renderer has loaded, the text is held and the row
 * draws none of it, so a reply never shows as its Markdown source (PERF-P7).
 */
function TextRowView({ row }: { readonly row: TextRow }) {
  const item = useItem(row.turnKey, row.itemKey);
  useBreaks(item);
  useDraw(row.key);
  const { store, threadId, onCompose = null } = useScope();
  const running = useTurnRunning(row.turnId);
  const done = useTrebellStore(store, state => textDone(state, row.turnKey, row.itemKey));
  const said = item && isTextItem(item) ? item.text : "";
  const marked = useTrebellStore(store, state => threadOwner(state, threadId) === "codex");
  const { text, charts, offers } = useMemo(() => readReply(said, done, marked), [said, done, marked]);
  const folder = useTrebellStore(store, state => state.threads.byId[threadId]?.cwd ?? null);
  const environmentId = useTrebellStore(store, state => recordFolder(state.threads.byId[threadId])?.environmentId ?? null);
  const [file, setFile] = useState<FileReference | null>(null);
  const openFile = useCallback((next: FileReference) => setFile(held => (held?.path === next.path && held.line === next.line ? null : next)), []);
  // Only the turn's answer reads at full strength; commentary, a reply a restart cut off and a replaced attempt read a step lighter.
  const answer = item !== null && isAnswer(item);
  const actions = answer && !running && row.proposal === null;
  const replaced = item && isSegmentItem(item) ? item.superseded : null;
  const wrap = useRef<HTMLDivElement>(null);
  const lostFocus = useRef(false);
  // Read focus at removal, not when a live update starts. A person who moved to the draft keeps the keyboard there.
  const trackText = useCallback((node: HTMLDivElement | null) => {
    if (!node) return undefined;
    return () => { lostFocus.current = node.contains(document.activeElement); };
  }, []);
  useLayoutEffect(() => {
    if (replaced && lostFocus.current && document.hasFocus() && document.activeElement === document.body) {
      wrap.current?.querySelector<HTMLButtonElement>('[data-tb="turn.replaced"]')?.focus({ preventScroll: true });
    }
    lostFocus.current = false;
  }, [replaced]);
  const body = (
    <div ref={trackText} className={styles.text} dir="auto" data-tb-data="">
      <FileLinks value={folder === null ? null : openFile}>
        <Prose text={text} done={done} />
      </FileLinks>
      {file && (
        <Suspense fallback={null}>
          <ReplyFile file={file} folder={folder} environmentId={environmentId} onClose={() => setFile(null)} />
        </Suspense>
      )}
      {offers.length > 0 && done && onCompose && <ReplyOffers offers={offers} onPick={onCompose} />}
      {charts.map((chart, index) => <ChartCard key={`${chartName(chart)}\n${String(index)}`} chart={chart} threadId={threadId} folder={folder} environmentId={environmentId} />)}
    </div>
  );
  return (
    <div ref={wrap} className={actions ? styles.reply : undefined}>
      <div className={styles.row} {...itemHooks(row, item, item?.type ?? "textSegment")} data-tb-phase={textPhase(item, row)}>
        <div className={workLane(running, answer ? styles.answer : styles.commentary)}>
          {row.restartCut && (
            <p className={styles.note} data-tb="text.restartCut">
              {t("conv.text.restartCut")}
            </p>
          )}
          {replaced ? <ReplacedAttempt rowKey={row.key} reason={replaced.reason}>{body}</ReplacedAttempt>
            : row.proposal === null ? body
            : <ProposedPlan row={row} text={text} done={done} running={running}>{body}</ProposedPlan>}
        </div>
      </div>
      {actions && <ReplyActions row={row} text={text} />}
    </div>
  );
}

/**
 * The reasoning line (CONV-REASON-01): a quiet line labelled Reasoning with one line of the thought, its latest line while it streams and
 * its first once done, in plain words. Pressed, it opens to the whole thought as Markdown, which grows while it streams; a thought the
 * person opened stays open.
 */
function ReasoningRowView({ row }: { readonly row: ReasoningRow }) {
  const item = useItem(row.turnKey, row.itemKey);
  useBreaks(item);
  useDraw(row.key);
  const { store, threadId } = useScope();
  const running = useTurnRunning(row.turnId);
  const done = useTrebellStore(store, state => reasoningDone(state, row.turnKey, row.itemKey));
  const open = useOpened(row.key);
  const text = item ? reasoningItemText(item) : "";
  return (
    <div className={styles.row} {...itemHooks(row, item, "reasoning")} data-tb-state={done ? "done" : "streaming"}>
      <div className={workLane(running, styles.reasoning)}>
        <button
          type="button"
          className={styles.toggle}
          data-tb="reasoning.toggle"
          aria-expanded={open}
          aria-label={t(open ? "conv.reasoning.hide" : "conv.reasoning.show")}
          onClick={() => store.getState().choose(threadId, row.key, !open)}
        >
          <BrainIcon className={styles.mark} aria-hidden="true" focusable="false" />
          <span className={styles.reasoningLabel}>{t("conv.reasoning")}</span>
          {!open && (
            <span className={styles.oneLine} data-tb="reasoning.line" data-tb-data="">
              {reasoningPreview(text, { latest: !done })}
            </span>
          )}
        </button>
        {open && (
          <div className={`${styles.text} ${styles.thought}`} dir="auto" data-tb="reasoning.text" data-tb-data="">
            <Prose text={text} done={done} />
          </div>
        )}
      </div>
    </div>
  );
}

const STATUS_WORDS: Readonly<Record<StepStatus, StringId>> = {
  running: "conv.status.running",
  done: "conv.status.done",
  failed: "conv.status.failed",
  declined: "conv.status.declined",
  notAllowed: "conv.status.notAllowed",
  notRun: "conv.status.notRun",
  awaitingApproval: "conv.status.awaitingApproval",
  stopped: "conv.status.stopped",
  pending: "conv.status.pending",
};

/** A step's mark of its kind: a command, a file change, a read, a search, an MCP tool or one of Trebell's other tools (CONV-STEP-01). */
function KindMark({ action, mcp }: { readonly action: StepAction; readonly mcp: boolean }) {
  const Mark = mcp ? PlugIcon : { command: TerminalWindowIcon, edit: PencilSimpleIcon, write: FilePlusIcon, search: MagnifyingGlassIcon, read: FileTextIcon, other: WrenchIcon }[action];
  return <Mark className={styles.mark} aria-hidden="true" focusable="false" />;
}

/**
 * A step's status in a word and a mark, never by colour alone (CONV-STEP-03): a done step's check mark, its duration in its tooltip when
 * the server reported one; failed in the failed colour; declined, not allowed, not run, waiting and stopped in their words.
 */
function StepStatusView({ status, durationMs }: { readonly status: StepStatus; readonly durationMs: number | null }) {
  if (status === "done") {
    return (
      <span className={styles.status} data-tb="step.status" data-tb-state="done" title={durationMs === null ? t("conv.status.done") : durationText(durationMs)}>
        <CheckIcon className={styles.mark} role="img" aria-label={t("conv.status.done")} focusable="false" />
      </span>
    );
  }
  return (
    <span className={`${styles.status} ${status === "failed" ? styles.failedWord : ""}`} data-tb="step.status" data-tb-state={status}>
      {t(STATUS_WORDS[status])}
    </span>
  );
}

/** The rail's tick of a running turn's step (CONV-LIVE-03): the accent while it runs, ink once done, the failed colour when it failed. */
const tickState = (status: StepStatus): "running" | "done" | "failed" => (status === "failed" ? "failed" : status === "running" || status === "awaitingApproval" || status === "pending" ? "running" : "done");

/** Words on one line: words that do not fit end with an ellipsis and show whole in the tooltip (CONV-STEP-01, CONV-NOTICE-01). */
function OneLine({ text, data, hook }: { readonly text: string; readonly data?: boolean; readonly hook?: string }) {
  return (
    <span className={styles.oneLine} data-tb={hook} data-tb-data={data ? "" : undefined}>
      <span title={text}>{text}</span>
    </span>
  );
}

/** The thread's folder, from which the files its steps changed are named. */
function useFolder(): string | null {
  const { store, threadId } = useScope();
  return useTrebellStore(store, state => state.threads.byId[threadId]?.cwd ?? null);
}

/** How long a command took, when the server reported it. */
const durationOf = (item: ToolItem): number | null => (isCommand(item) ? commandFacts(item).durationMs : null);

/**
 * A tool step on one line (CONV-STEP-01): its kind's mark, what it does in plain words and its status; while it runs, its clock counts
 * from its own item/started, and a running command shows its last 6 lines of output under it (CONV-LIVE-03). Pressed, it opens to what it
 * did (CONV-STEP-02), and stays open while it updates.
 */
function StepRowView({ row }: { readonly row: StepRow }) {
  const item = useItem(row.turnKey, row.itemKey);
  useBreaks(item);
  useDraw(row.key);
  const { store, threadId } = useScope();
  const running = useTurnRunning(row.turnId);
  const startedAtMs = useTrebellStore(store, state => itemTimesAt(state, row.turnKey, row.itemKey)?.startedAtMs ?? null);
  const open = useOpened(row.key);
  const tool = (item ?? { type: "dynamicToolCall" }) as unknown as ToolItem;
  const status = stepStatus(tool, !running);
  const folder = useFolder();
  const words = stepWords(tool, folder);
  const lines = status === "done" ? stepLines(tool) : null;
  const said = wordsText(words);
  const tail = status === "running" ? runningTail(tool, TAIL_LINES) : "";
  const pictures = stepPictures(tool);
  return (
    <div className={styles.row} {...itemHooks(row, item, item?.type ?? "dynamicToolCall")} data-tb-state={status}>
      <div className={workLane(running, styles.stepRow)}>
        {running && <span className={styles.tick} data-tb="rail.tick" data-tb-state={tickState(status)} />}
        <button
          type="button"
          className={`${styles.toggle} ${styles.stepLine}`}
          data-tb="step.toggle"
          aria-expanded={open}
          aria-label={t(open ? "conv.step.hide" : "conv.step.show")}
          onClick={() => store.getState().choose(threadId, row.key, !open)}
        >
          <KindMark action={stepAction(tool)} mcp={tool.type === "mcpToolCall"} />
          <OneLine text={said} data={words.kind === "data"} hook="step.label" />
          {lines && <LineCounts lines={lines} />}
          {status === "running" && startedAtMs !== null ? (
            <Clock from={startedAtMs} rowKey={row.key} hook="step.clock" label={t("conv.status.running")} />
          ) : (
            <StepStatusView status={status} durationMs={durationOf(tool)} />
          )}
        </button>
        {tail && (
          <pre className={styles.tail} data-tb="step.tail" data-tb-data="">
            {tail}
          </pre>
        )}
        {pictures.length > 0 && <PicturesOfStep row={row} pictures={pictures} folder={folder} />}
        {open && <StepBody item={tool} status={status} folder={folder} />}
      </div>
    </div>
  );
}

/** A step's pictures, with which of them the person made large. */
function PicturesOfStep({ row, pictures, folder }: { readonly row: StepRow; readonly pictures: readonly StepPicture[]; readonly folder: string | null }) {
  const { store, threadId } = useScope();
  const environmentId = useTrebellStore(store, state => recordFolder(state.threads.byId[threadId])?.environmentId ?? null);
  const choices = useTrebellStore(store, selectChoices(threadId));
  const key = (index: number): string => rowKey("picture", row.key, String(index));
  return (
    <StepPictures
      pictures={pictures} threadId={threadId} folder={folder} environmentId={environmentId}
      large={index => choices[key(index)] === true} toggle={(index, large) => store.getState().choose(threadId, key(index), large)}
    />
  );
}

/**
 * What an ended turn did to files (CONV-CHANGES-01): how many files and how many lines, on one line under the answer, which opens to the
 * files. The Diff tab of the right panel (M4) gets a press of its own at the line's end.
 */
function ChangesRowView({ row }: { readonly row: ChangesRow }) {
  useDraw(row.key);
  const { store, threadId } = useScope();
  const folder = useFolder();
  const open = useOpened(row.key);
  const changes = useTrebellStore(store, state => state.turns.byKey[row.turnKey]?.changes ?? null);
  const choices = useTrebellStore(store, selectChoices(threadId));
  if (!changes) return null;
  const { files, added, removed, more = 0 } = changes;
  const fileKey = (path: string): string => rowKey("changes", threadId, row.turnId, path);
  const Caret = open ? CaretDownIcon : CaretRightIcon;
  return (
    <div className={styles.row} data-tb="turn.changes" data-tb-row-id={row.key} data-tb-turn-id={row.turnId}>
      <div className={styles.lane}>
        <button
          type="button"
          className={`${styles.toggle} ${styles.group}`}
          data-tb="changes.toggle"
          aria-expanded={open}
          onClick={pressOnce(() => store.getState().choose(threadId, row.key, !open))}
        >
          <Caret className={styles.mark} aria-hidden="true" focusable="false" />
          <span data-tb="changes.line">{t("conv.changes.files", { count: files.length + more })}</span>
          {added !== undefined && removed !== undefined && added + removed > 0 && <LineCounts lines={{ added, removed }} />}
        </button>
        {open && (
          <ChangedFiles
            changes={changes}
            folder={folder}
            step={id => itemAt(store.getState(), row.turnKey, itemKey(threadId, row.turnId, id)) as unknown as ToolItem | undefined}
            opened={path => choices[fileKey(path)] ?? files.length === 1}
            toggle={(path, shown) => store.getState().choose(threadId, fileKey(path), shown)}
          />
        )}
      </div>
    </div>
  );
}

const KIND_WORDS: Readonly<Record<StepAction, StringId>> = {
  command: "conv.group.kind.command",
  edit: "conv.group.kind.edit",
  write: "conv.group.kind.write",
  search: "conv.group.kind.search",
  read: "conv.group.kind.read",
  other: "conv.group.kind.other",
};
// The group line for each number of kinds it names, whole, so nothing of it is joined in code (PRIN-VOICE-03).
const GROUP_LINES: readonly StringId[] = ["conv.group.line.1", "conv.group.line.2", "conv.group.line.3", "conv.group.line.4", "conv.group.line.5", "conv.group.line.6"];

/** A group line (CONV-GROUP-01): how many steps and of what kinds, how many failed; pressed, it opens its steps. */
function GroupRowView({ row }: { readonly row: GroupRow }) {
  useDraw(row.key);
  const { store, threadId } = useScope();
  const kinds = STEP_ACTIONS.filter(action => row[action] > 0).map(action => t(KIND_WORDS[action], { count: row[action] }));
  const values: Record<string, string> = { steps: t("conv.group.steps", { count: row.steps }) };
  kinds.forEach((kind, index) => {
    values[`kind${String(index + 1)}`] = kind;
  });
  const Caret = row.open ? CaretDownIcon : CaretRightIcon;
  return (
    <div className={styles.row} data-tb-row-id={row.key}>
      <div className={styles.lane}>
        <button
          type="button"
          className={`${styles.toggle} ${styles.group}`}
          data-tb="turn.group"
          data-tb-turn-id={row.turnId}
          data-tb-count={row.steps}
          data-tb-failed={row.failed}
          aria-expanded={row.open}
          onClick={() => store.getState().choose(threadId, row.key, !row.open)}
        >
          <Caret className={styles.mark} aria-hidden="true" focusable="false" />
          <OneLine text={t(GROUP_LINES[Math.max(0, kinds.length - 1)] ?? "conv.group.line.1", values)} />
          {row.added + row.removed > 0 && <LineCounts lines={row} />}
          {row.failed > 0 && <span className={styles.failedMark}>{t("conv.group.failed", { count: row.failed })}</span>}
        </button>
      </div>
    </div>
  );
}

/** What a live tool line says now, as one string, so the line draws only when it changes. */
function liveLineText(state: TrebellState, threadId: string, row: LiveRow): string {
  const turn = state.turns.byKey[row.turnKey];
  if (!turn) return "";
  const { keys, byKey } = turnItems(state, row.turnKey);
  const items = keys.map(key => byKey[key]).filter((item): item is ItemRecord => item !== undefined);
  return JSON.stringify(liveLine(state, threadId, turn, keys, items));
}

/** A wait's words with its countdown, drawn again as each second turns (CONV-RETRY-01). */
function WaitWords({ line, rowKey }: { readonly line: LiveLine; readonly rowKey: string }) {
  const seconds = useSeconds(line.retryAtMs ?? 0, true);
  useTickDraw(rowKey, seconds);
  const words = t(WAIT_WORDS[line.reason ?? "provider"], { provider: line.provider ?? providerName(null), countdown: clockText(seconds * 1000) });
  return (
    <>
      <span className={styles.oneLine} data-tb-clock={line.retryAtMs ?? undefined}>
        <span title={words}>{words}</span>
      </span>
      {line.attempt !== null && line.maxAttempts !== null && <span className={styles.meta}>{t("conv.wait.try", { attempt: line.attempt, maxAttempts: line.maxAttempts })}</span>}
    </>
  );
}

/**
 * The live tool line (CONV-LIVE-02): one row for the whole running turn, its last, one line high, whose words alone change: the call it
 * waits on, the call answering, a wait, the steps open now, and after a Stop what it named before, until the unanswered note. Its mark is
 * the working line's.
 */
function LiveLineView({ row }: { readonly row: LiveRow }) {
  useDraw(row.key);
  const { store, threadId, onForceStop } = useScope();
  const said = useTrebellStore(store, state => liveLineText(state, threadId, row));
  if (!said) return null;
  const line = JSON.parse(said) as LiveLine;
  const many = line.state === "step" && line.more > 0;
  return (
    <div
      className={styles.row}
      data-tb-row-id={row.key}
      data-tb="turn.live"
      data-tb-key={row.key}
      data-tb-turn-id={row.turnId}
      data-tb-state={line.state}
      data-tb-step-id={line.stepId ?? undefined}
      data-tb-more={line.state === "step" ? line.more : undefined}
      data-tb-reason={line.reason ?? undefined}
    >
      <div className={`${styles.lane} ${styles.live} ${line.state === "unanswered" ? styles.liveNote : ""}`}>
        <WorkMark pulsing={line.pulsing} />
        {line.state === "retry" && line.reason !== null ? (
          <WaitWords line={line} rowKey={row.key} />
        ) : line.state === "unanswered" ? (
          <span className={styles.noteWords}>{line.words}</span>
        ) : (
          <OneLine text={many ? t("conv.live.steps", { step: line.words, count: line.more }) : line.words} data={line.data && !many} />
        )}
        {line.clockFrom !== null && <CallClock from={line.clockFrom} />}
        {line.reason === null && line.retryAtMs !== null && <Countdown at={line.retryAtMs} rowKey={row.key} />}
        {line.stepStatus !== null && <StepStatusView status={line.stepStatus} durationMs={null} />}
        {line.state === "unanswered" && onForceStop && (
          <button type="button" className={styles.reload} data-tb="turn.forceStop" onClick={pressOnce(() => onForceStop(row.turnId))}>
            {t("conv.forceStop")}
          </button>
        )}
      </div>
    </div>
  );
}

/** What a harness itself says to the person shows whole: a hook's reason for dropping their message is all the turn has to say. */
function HarnessWords({ tone, words }: { readonly tone: "info" | "warning"; readonly words: string }) {
  const warning = tone === "warning";
  const Mark = warning ? WarningIcon : WarningCircleIcon;
  return (
    <div className={`${styles.lane} ${styles.error}`} data-tb="turn.notice" data-tb-kind="harness" data-tb-tone={tone}>
      <Mark className={`${styles.mark} ${warning ? styles.warningMark : ""}`} role={warning ? "img" : undefined} aria-label={warning ? t("conv.notice.warning") : undefined} aria-hidden={warning ? undefined : "true"} focusable="false" />
      <p className={styles.errorText} dir="auto" data-tb-data="">{words}</p>
    </div>
  );
}

const WITHOUT = {
  "signed-out": "conv.without.signedOut", "not-set": "conv.without.notSet", "asks-key": "conv.without.asksKey", failed: "conv.without.failed",
  elsewhere: "conv.without.elsewhere", "not-taken": "conv.without.notTaken",
} as const;
/** One of the person's servers the turn went without, and why (CONNECT-REACH-01), with what it said where it did not start. */
function WithoutLine({ gone: { server, why, facts } }: { readonly gone: NonNullable<NoticeItem["without"]> }) {
  const names = facts.names ?? [];
  return (
    <div className={`${styles.lane} ${styles.error}`} data-tb="turn.notice" data-tb-kind="server" data-tb-tone="warning" data-tb-server={server} data-tb-why={why}>
      <WarningIcon className={`${styles.mark} ${styles.warningMark}`} role="img" aria-label={t("conv.notice.warning")} focusable="false" />
      <p className={styles.errorText} dir="auto">
        {t(WITHOUT[why], { server, names: names.join(", "), count: names.length, address: facts.address ?? "", harness: facts.harness ?? "" })}
        {facts.said && <> <span data-tb-data="">{facts.said}</span></>}
      </p>
    </div>
  );
}

/** What the harness said after the last turn, as its host that ended by itself, and what the next message does. */
function HostNoteRowView({ row }: { readonly row: HostNoteRow }) {
  useDraw(row.key);
  return <div className={styles.row} data-tb-row-id={row.key} role="status"><HarnessWords tone="warning" words={row.message} /></div>;
}

function NoticeRowView({ row }: { readonly row: NoticeRow }) {
  const item = useItem(row.turnKey, row.itemKey);
  useBreaks(item);
  useDraw(row.key);
  if (item && isContextItem(item)) {
    return (
      <div className={styles.row} {...itemHooks(row, item, "context")}>
        <p className={`${styles.lane} ${styles.notice}`} data-tb="turn.notice" data-tb-kind="context" data-tb-tone="info">
          <StackIcon className={styles.mark} aria-hidden="true" focusable="false" />
          <span className={styles.oneLine}>{t("conv.context", { count: item.files })}</span>
          <span className={styles.tokens}>{t("conv.context.tokens", { count: formatTokens(item.tokens) })}</span>
        </p>
      </div>
    );
  }
  if (item && isNoticeItem(item)) return <div className={styles.row} {...itemHooks(row, item, "notice")}>{item.without ? <WithoutLine gone={item.without} /> : <HarnessWords tone={item.tone} words={item.title} />}</div>;
  const title = item && isSessionHandoffItem(item) ? item.title : "";
  return (
    <div className={styles.row} {...itemHooks(row, item, item?.type ?? "sessionHandoff")}>
      <p className={`${styles.lane} ${styles.notice}`} data-tb="turn.notice" data-tb-kind="sessionHandoff" data-tb-tone="info">
        <ArrowsLeftRightIcon className={styles.mark} aria-hidden="true" focusable="false" />
        <OneLine text={title} data />
      </p>
    </div>
  );
}

function SendNoticeRowView({ row }: { readonly row: SendNoticeRow }) {
  useDraw(row.key);
  return (
    <div className={styles.row} data-tb-row-id={row.key} data-tb="turn.notice" data-tb-kind={row.step} data-tb-tone="warning" data-tb-turn-id={row.turnId ?? undefined}>
      <p className={`${styles.lane} ${styles.notice}`}>
        <WarningIcon className={`${styles.mark} ${styles.warningMark}`} role="img" aria-label={t("conv.notice.warning")} focusable="false" />
        <OneLine text={row.notice} data />
      </p>
    </div>
  );
}

function EndRowView({ row }: { readonly row: EndRow }) {
  useDraw(row.key);
  const { store, threadId } = useScope();
  const message = useTrebellStore(store, state => state.turns.byKey[row.turnKey]?.error?.message ?? "");
  const allowance = useTrebellStore(store, state => state.turns.byKey[row.turnKey]?.error?.limit);
  const harness = useTrebellStore(store, state => harnessOf(state, threadId));
  if (row.state === "noReply") {
    return (
      <div className={styles.row} data-tb-row-id={row.key} data-tb="turn.end" data-tb-state="noReply" data-tb-turn-id={row.turnId}>
        <p className={`${styles.lane} ${styles.quiet}`}>{t("conv.end.noReply")}</p>
      </div>
    );
  }
  // A usage limit is no failure of the work: its line reads as a warning, in the harness's words, which say when it resets where the
  // harness told (CONV-LIMIT-01). Neither is a stop by one of the person's hooks.
  const limit = row.state === "limit", warns = limit || row.state === "stopped";
  const Mark = warns ? WarningIcon : WarningCircleIcon;
  const times = useTimes();
  const known = limit ? limitWords(allowance, harness, Date.now(), times) : "";
  return (
    <div className={styles.row} data-tb-row-id={row.key} data-tb={limit ? "turn.limit" : warns ? "turn.end" : "turn.error"} data-tb-state={limit ? (allowance?.resetsAtMs == null ? "reset-unknown" : "reset-known") : warns ? "stopped" : undefined} data-tb-turn-id={row.turnId}>
      <div className={`${styles.lane} ${styles.error}`}>
        <Mark className={`${styles.mark} ${warns ? styles.warningMark : styles.errorMark}`} aria-hidden="true" focusable="false" />
        <div className={styles.errorText}>
          {message ? (
            <p dir="auto" data-tb-data="">
              {message}
            </p>
          ) : (
            <p>{t("conv.error.noMessage")}</p>
          )}
          {known && <p className={styles.why} data-tb="limit.known">{known}</p>}
        </div>
      </div>
    </div>
  );
}

/** That the thread goes on with another model or Thinking level from this message on (CONV-CHOICE-01). */
function ChoiceRowView({ row: { key, model, effort } }: { readonly row: ChoiceRow }) {
  useDraw(key);
  const name = effort === "default" ? "composer.thinking.default" : nameOf(LEVEL_NAMES, effort);
  const level = name === null ? (effort ?? "") : t(name);
  return (
    <div className={styles.row} data-tb-row-id={key} data-tb="conv.choice">
      <div className={`${styles.lane} ${styles.divider}`}>
        <span className={styles.dividerWords}>
          <span>{model === null ? t("conv.choice.level", { level }) : t(effort === null ? "conv.choice.model" : "conv.choice.both", { model, level })}</span>
        </span>
      </div>
    </div>
  );
}

const COMPACTION_WORDS: Readonly<Record<CompactionRow["state"], StringId>> = {
  running: "conv.compaction.running",
  done: "conv.compaction.done",
  failed: "conv.compaction.failed",
  stopped: "conv.compaction.stopped",
};

/** What the divider says. Once done, it says how full the context was and is, as the context meter does: a share of the model's window, or tokens where that is not known. */
function compactionWords({ state, context }: CompactionRow): string {
  if (state !== "done" || context === null) return t(COMPACTION_WORDS[state]);
  const { before, after, window } = context;
  const full = (tokens: number) => (window === undefined ? formatTokens(tokens) : `${String(Math.min(100, Math.max(1, Math.round((tokens / window) * 100))))}%`);
  if (after === undefined) return t(window === undefined ? "conv.compaction.heldTokens" : "conv.compaction.held", { before: full(before) });
  return t(window === undefined ? "conv.compaction.freedTokens" : "conv.compaction.freed", { before: full(before), after: full(after) });
}

function CompactionRowView({ row }: { readonly row: CompactionRow }) {
  useDraw(row.key);
  const { store } = useScope();
  const { turnKey, itemKey } = row;
  const startedAtMs = useTrebellStore(store, state => (turnKey === null || itemKey === null ? row.startedAtMs : (itemTimesAt(state, turnKey, itemKey)?.startedAtMs ?? null)));
  return (
    <div className={styles.row} data-tb-row-id={row.key} data-tb="conv.compaction" data-tb-state={row.state}>
      <div className={`${styles.lane} ${styles.divider}`}>
        <span className={styles.dividerWords}>
          <ArrowsInLineVerticalIcon className={styles.mark} aria-hidden="true" focusable="false" />
          <span>{compactionWords(row)}</span>
          {row.state === "running" && startedAtMs !== null && <Clock from={startedAtMs} rowKey={row.key} />}
        </span>
        {row.state === "failed" && row.reason && (
          <span className={styles.dividerReason} data-tb-data="">
            {row.reason}
          </span>
        )}
      </div>
    </div>
  );
}

function UnknownRowView({ row }: { readonly row: UnknownRow }) {
  const item = useItem(row.turnKey, row.itemKey);
  useBreaks(item);
  useDraw(row.key);
  return (
    <div className={styles.row} {...itemHooks(row, item, row.itemKind)}>
      <p className={`${styles.lane} ${styles.quiet} ${styles.step}`}>{t("conv.step.unknown", { kind: row.itemKind })}</p>
    </div>
  );
}
