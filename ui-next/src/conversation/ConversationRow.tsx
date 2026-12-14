import { Component, createContext, memo, use, type ErrorInfo, type ReactNode } from "react";
import { ArrowsInLineVerticalIcon } from "@phosphor-icons/react/dist/csr/ArrowsInLineVertical";
import { ArrowsLeftRightIcon } from "@phosphor-icons/react/dist/csr/ArrowsLeftRight";
import { FileIcon } from "@phosphor-icons/react/dist/csr/File";
import { ImageIcon } from "@phosphor-icons/react/dist/csr/Image";
import { StackIcon } from "@phosphor-icons/react/dist/csr/Stack";
import { WarningIcon } from "@phosphor-icons/react/dist/csr/Warning";
import { WarningCircleIcon } from "@phosphor-icons/react/dist/csr/WarningCircle";
import { WaveformIcon } from "@phosphor-icons/react/dist/csr/Waveform";
import { attachmentName } from "../../../src/attachment-line.mjs";
import { formatTokens } from "../format/tokens";
import { isContextItem, isSegmentItem, isSessionHandoffItem, isTextItem, isUserMessageItem } from "../protocol/wire";
import type { ItemRecord } from "../store/records";
import { useTrebellStore, type TrebellStore } from "../store/store";
import { t, type StringId } from "../strings/strings";
import type { CompactionRow, ConversationRow, EndRow, MessageRow, NoticeRow, SendNoticeRow, TextRow, UnknownRow } from "./rows";
import { isAnswer } from "./rows";
import { textBlocks } from "./text-blocks";
import styles from "./Conversation.module.css";

// The conversation's rows as they draw (03-conversation): the person's message (CONV-MSG-01), the model's text (CONV-TEXT-01), the
// notices (CONV-NOTICE-01), how a turn ended without an answer (CONV-ERROR-01) and the compaction divider (CONV-COMPACT-01). Each row is
// given its row from the row model (rows.ts) and reads its own item from the store, so a streamed delta draws the row it grows and no
// other (PERF-P1). Words the server sends (the person's text, the model's text, an error, a file's name) are data, in elements marked
// data-tb-data; every other word is the string module's. A row is spaced by its own padding, never a margin, as the virtual list
// measures the row's own box (docs/ui-spec/notes/virtual-list.md).

/** What every row of one conversation reads: its store, its thread, and in a test build the items whose rows break while drawing. */
export interface ConversationScope {
  readonly store: TrebellStore;
  readonly threadId: string;
  readonly breaks: ReadonlySet<string> | null;
}

export const ConversationScopeContext = createContext<ConversationScope | null>(null);

function useScope(): ConversationScope {
  const scope = use(ConversationScopeContext);
  if (!scope) throw new Error("A conversation row draws inside its conversation");
  return scope;
}

function useItem(key: string): ItemRecord | null {
  const { store } = useScope();
  return useTrebellStore(store, state => state.items.byKey[key] ?? null);
}

/** A row that breaks while drawing in a test build (CONV-ROWS-01 e): its item is one of the scope's breaks. */
function useBreaks(item: ItemRecord | null): void {
  const { breaks } = useScope();
  if (item && breaks?.has(item.id)) throw new Error(`The test build breaks the row of ${item.id}`);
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
    case "text":
      return <TextRowView row={row} />;
    case "notice":
      return <NoticeRowView row={row} />;
    case "sendNotice":
      return <SendNoticeRowView row={row} />;
    case "end":
      return <EndRowView row={row} />;
    case "compaction":
      return <CompactionRowView row={row} />;
    case "unknown":
      return <UnknownRowView row={row} />;
  }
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
function itemHooks(row: { readonly key: string; readonly turnId: string }, item: ItemRecord | null, kind: string) {
  return {
    "data-tb-row-id": row.key,
    "data-tb": "turn.item",
    "data-tb-item-id": item?.id,
    "data-tb-turn-id": row.turnId,
    "data-tb-kind": kind,
  };
}

const FILE_KINDS = { localImage: "image", localAudio: "audio", mention: "file" } as const;
type FileKind = (typeof FILE_KINDS)[keyof typeof FILE_KINDS];
const FILE_MARKS: Readonly<Record<FileKind, typeof FileIcon>> = { image: ImageIcon, audio: WaveformIcon, file: FileIcon };

function MessageRowView({ row }: { readonly row: MessageRow }) {
  const item = useItem(row.itemKey);
  useBreaks(item);
  const parts = item && isUserMessageItem(item) ? item.content : [];
  const text = parts.map(part => (part.type === "text" ? part.text : "")).filter(Boolean).join("\n");
  const files = parts.flatMap(part => (part.type === "text" ? [] : [{ kind: FILE_KINDS[part.type], path: part.path, name: part.name || attachmentName(part.path) }]));
  return (
    <div className={styles.row} {...itemHooks(row, item, "userMessage")} data-tb-state={row.steered ? "steered" : "sent"}>
      <div className={`${styles.lane} ${styles.message}`}>
        {row.steered && (
          <p className={styles.steered} data-tb="message.steered">
            {t("conv.message.steered")}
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
      </div>
    </div>
  );
}

/** The phase a text row shows: an open segment's is not known yet, and a turn's reply as one text is its final text. */
function textPhase(item: ItemRecord | null, row: TextRow): "open" | "commentary" | "final" {
  if (item && isSegmentItem(item)) return item.phase ?? "open";
  return row.restartCut ? "commentary" : "final";
}

function TextRowView({ row }: { readonly row: TextRow }) {
  const item = useItem(row.itemKey);
  useBreaks(item);
  const text = item && isTextItem(item) ? item.text : "";
  // Only the turn's answer reads at full strength; commentary, a reply a restart cut off and a replaced attempt read a step lighter.
  const answer = item !== null && isAnswer(item);
  return (
    <div className={styles.row} {...itemHooks(row, item, item?.type ?? "textSegment")} data-tb-phase={textPhase(item, row)}>
      <div className={`${styles.lane} ${answer ? styles.answer : styles.commentary}`}>
        {row.restartCut && (
          <p className={styles.note} data-tb="text.restartCut">
            {t("conv.text.restartCut")}
          </p>
        )}
        <div className={styles.text} dir="auto" data-tb-data="">
          {textBlocks(text).map((block, index) =>
            block.kind === "code" ? (
              <pre key={index} className={styles.code}>
                <code>{block.text}</code>
              </pre>
            ) : (
              <p key={index} className={styles.prose}>
                {block.text}
              </p>
            ),
          )}
        </div>
      </div>
    </div>
  );
}

/** The server's words on one line: words that do not fit end with an ellipsis and show whole in the tooltip (CONV-NOTICE-01). */
function OneLine({ text }: { readonly text: string }) {
  return (
    <span className={styles.oneLine} data-tb-data="">
      <span title={text}>{text}</span>
    </span>
  );
}

function NoticeRowView({ row }: { readonly row: NoticeRow }) {
  const item = useItem(row.itemKey);
  useBreaks(item);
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
  const title = item && isSessionHandoffItem(item) ? item.title : "";
  return (
    <div className={styles.row} {...itemHooks(row, item, item?.type ?? "sessionHandoff")}>
      <p className={`${styles.lane} ${styles.notice}`} data-tb="turn.notice" data-tb-kind="sessionHandoff" data-tb-tone="info">
        <ArrowsLeftRightIcon className={styles.mark} aria-hidden="true" focusable="false" />
        <OneLine text={title} />
      </p>
    </div>
  );
}

function SendNoticeRowView({ row }: { readonly row: SendNoticeRow }) {
  return (
    <div className={styles.row} data-tb-row-id={row.key} data-tb="turn.notice" data-tb-kind={row.step} data-tb-tone="warning" data-tb-turn-id={row.turnId}>
      <p className={`${styles.lane} ${styles.notice}`}>
        <WarningIcon className={`${styles.mark} ${styles.warningMark}`} role="img" aria-label={t("conv.notice.warning")} focusable="false" />
        <OneLine text={row.notice} />
      </p>
    </div>
  );
}

function EndRowView({ row }: { readonly row: EndRow }) {
  const { store } = useScope();
  const message = useTrebellStore(store, state => state.turns.byKey[row.turnKey]?.error?.message ?? "");
  if (row.state === "noReply") {
    return (
      <div className={styles.row} data-tb-row-id={row.key} data-tb="turn.end" data-tb-state="noReply" data-tb-turn-id={row.turnId}>
        <p className={`${styles.lane} ${styles.quiet}`}>{t("conv.end.noReply")}</p>
      </div>
    );
  }
  return (
    <div className={styles.row} data-tb-row-id={row.key} data-tb="turn.error" data-tb-turn-id={row.turnId}>
      <div className={`${styles.lane} ${styles.error}`}>
        <WarningCircleIcon className={`${styles.mark} ${styles.errorMark}`} aria-hidden="true" focusable="false" />
        {message ? (
          <p className={styles.errorText} dir="auto" data-tb-data="">
            {message}
          </p>
        ) : (
          <p className={styles.errorText}>{t("conv.error.noMessage")}</p>
        )}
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

function CompactionRowView({ row }: { readonly row: CompactionRow }) {
  return (
    <div className={styles.row} data-tb-row-id={row.key} data-tb="conv.compaction" data-tb-state={row.state}>
      <div className={`${styles.lane} ${styles.divider}`}>
        <span className={styles.dividerWords}>
          <ArrowsInLineVerticalIcon className={styles.mark} aria-hidden="true" focusable="false" />
          <span>{t(COMPACTION_WORDS[row.state])}</span>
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
  const item = useItem(row.itemKey);
  useBreaks(item);
  return (
    <div className={styles.row} {...itemHooks(row, item, row.itemKind)}>
      <p className={`${styles.lane} ${styles.quiet} ${styles.step}`}>{t("conv.step.unknown", { kind: row.itemKind })}</p>
    </div>
  );
}
