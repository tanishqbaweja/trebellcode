import { createStore } from "zustand/vanilla";
import type { TimelineAdapter } from "../adapter/timeline-adapter";
import { requestAfterRemoval } from "../app/new-draft";
import { removal, UNDO_MS } from "../app/undo";
import { writeClipboardText } from "../markdown/clipboard";
import type { ThreadFeedRecord } from "../protocol/wire";
import { currentRoute, navigate } from "../router/router";
import { HOME } from "../router/routes";
import { asksBefore } from "../settings/next-ui";
import { appTimeline } from "../socket/connection";
import { trebellStore } from "../store/store";
import { t, type StringId } from "../strings/strings";
import type { MenuAction } from "./source";

type Action = MenuAction | "undo";
type Reversible = Exclude<MenuAction, "fork" | "copyId" | "delete">;
interface Undo {
  readonly action: Reversible;
  readonly record: ThreadFeedRecord;
  readonly expires: number;
}
interface Feedback {
  readonly dialog: { kind: "snooze" | "delete" | "unpin" | "archive"; record: ThreadFeedRecord } | { kind: "classic" } | null;
  readonly undo: Undo | null;
  /** A delete that did not ask says that it is done, for as long as an Undo would show. */
  readonly deleted: number | null;
  readonly failure: { action: Action; message: string; reason: string } | null;
  readonly metaFailed: { message: string; reason: string } | null;
}

// The toast belongs to the window rather than a row. A move into a folded section or the archive can unmount the row before it lands.
export const feedback = createStore<Feedback>(() => ({ dialog: null, undo: null, deleted: null, failure: null, metaFailed: null }));
export const clearFailure = (): void => {
  const { failure, metaFailed } = feedback.getState();
  if (failure || metaFailed) feedback.setState({ failure: null, metaFailed: null });
};
export const titleOf = (record: ThreadFeedRecord): string => record.title || t("sidebar.row.untitled");
export const DONE: Record<Reversible, StringId> = {
  pin: "sidebar.undo.pinned", unpin: "sidebar.undo.unpinned", settle: "sidebar.undo.settled", unsettle: "sidebar.undo.unsettled",
  snooze: "sidebar.undo.snoozed", wake: "sidebar.undo.woken", archive: "sidebar.undo.archived",
};
const FAILED: Record<Action, StringId> = {
  pin: "sidebar.fail.pin", unpin: "sidebar.fail.unpin", settle: "sidebar.fail.settle", unsettle: "sidebar.fail.unsettle", fork: "sidebar.fail.fork",
  snooze: "sidebar.fail.snooze", wake: "sidebar.fail.wake", archive: "sidebar.fail.archive", delete: "sidebar.fail.delete", copyId: "sidebar.fail.copy", undo: "sidebar.undo.failed",
};
const SECTION = { pin: "Pinned", unpin: null, settle: "Settled", unsettle: null, snooze: "Snoozed", wake: null };
const acting = new Set<string>();
// A reply can arrive out of order. Only changes to a thread's placement or removal compete for the Undo toast.
let latestAction = 0;
let latestChange = 0;
const reasonOf = (error: unknown): string => error instanceof Error ? error.message : String(error);

function original({ section }: ThreadFeedRecord): string | null {
  switch (section.kind) {
    case "pinned": return "Pinned";
    case "snoozed": return "Snoozed";
    case "settled": return "Settled";
    case "named": return section.name;
    default: return null;
  }
}

/** The classic's sweep and wake checks read the thread's meta, not only the relay's section. */
async function writeMeta(threadId: string, patch: Record<string, unknown>): Promise<void> {
  const response = await fetch("/api/thread-meta", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ threadId, patch }) });
  if (!response.ok) {
    const answer = await response.json().catch(() => null) as { error?: string } | null;
    throw new Error(answer?.error ?? response.statusText);
  }
}

async function move(adapter: TimelineAdapter, record: ThreadFeedRecord, sectionId: string | null, snoozedUntil: number | null): Promise<Record<string, unknown>> {
  const { id } = record;
  const snooze = sectionId === "Snoozed";
  if (snooze) await writeMeta(id, { snoozedUntil });
  try {
    await adapter.moveSection(id, sectionId);
  } catch (error) {
    if (snooze) await writeMeta(id, { snoozedUntil: record.snoozedUntil });
    throw error;
  }
  return { sectionName: sectionId ?? "Active", ...(!snooze && (!sectionId || record.snoozedUntil !== null) ? { snoozedUntil: null } : {}) };
}

async function restore(adapter: TimelineAdapter, undo: Undo): Promise<Record<string, unknown>> {
  const { record } = undo;
  const sectionId = original(record);
  if (undo.action === "archive") {
    const section = await adapter.unarchive(record.id);
    if (section !== sectionId) await adapter.moveSection(record.id, sectionId);
  } else await adapter.moveSection(record.id, sectionId);
  return { sectionName: sectionId ?? "Active", snoozedUntil: record.snoozedUntil, ...(undo.action === "archive" ? { archived: false } : {}) };
}

function offline(action: Action): boolean {
  if (action === "copyId" || (trebellStore.getState().connection.status === "ready" && appTimeline())) return false;
  feedback.setState({ failure: { action, message: t("sidebar.fail.offline"), reason: "" } });
  return true;
}

async function perform(intent: number, action: Action, record: ThreadFeedRecord, until?: number, undo?: Undo, asked = true): Promise<void> {
  if (action === "copyId") {
    if (!await writeClipboardText(record.id) && intent === latestAction) feedback.setState({ failure: { action, message: t(FAILED.copyId, { title: titleOf(record) }), reason: "" } });
    return;
  }
  const adapter = appTimeline();
  if (!adapter) return;
  if (action === "fork") {
    const from = currentRoute();
    const threadId = await adapter.fork(record.id);
    if (currentRoute() !== from) return;
    trebellStore.getState().setSidebarOver(false);
    navigate({ name: "thread", threadId });
    return;
  }
  let patch: Record<string, unknown>;
  if (action === "undo") {
    if (!undo) return;
    patch = await restore(adapter, undo);
  } else if (action === "archive" || action === "delete") {
    await adapter.removeThread(record.id, action);
    const route = currentRoute();
    if (route.name === "thread" && route.threadId === record.id) {
      requestAfterRemoval(trebellStore.getState(), record.project);
      adapter.showThread(null);
      navigate(HOME, { replace: true });
    }
    if (action === "delete") {
      if (intent !== latestChange) return;
      removal.setState({ last: null });
      feedback.setState({ undo: null, deleted: asked ? null : Date.now() + UNDO_MS });
      return;
    }
    patch = { archived: true };
  } else patch = await move(adapter, record, SECTION[action], until ?? null);

  // The relay already accepted the change. A failed write for the classic UI is not a refusal and must not cost the person Undo.
  try {
    await writeMeta(record.id, patch);
  } catch (error) {
    if (intent === latestAction) feedback.setState({ metaFailed: { message: t("sidebar.metaFailed", { title: titleOf(record) }), reason: reasonOf(error) } });
  }
  if (intent !== latestChange || action === "undo") return;
  // The last thing done is the one that can be undone.
  removal.setState({ last: null });
  feedback.setState({ undo: { record, action, expires: Date.now() + UNDO_MS }, deleted: null });
}

/** A second press while this thread's operation is in flight must not open a second dialog or write twice. */
function execute(action: Action, record: ThreadFeedRecord, until?: number, undo?: Undo, asked?: boolean): void {
  if (acting.has(record.id) || offline(action)) return;
  clearFailure();
  acting.add(record.id);
  const intent = ++latestAction;
  if (action !== "copyId" && action !== "fork") latestChange = intent;
  void perform(intent, action, record, until, undo, asked).catch((error: unknown) => {
    if (intent !== latestAction) return;
    feedback.setState({ failure: { action, message: t(FAILED[action], { title: titleOf(record) }), reason: reasonOf(error) } });
  }).finally(() => acting.delete(record.id));
}

export function runAction(action: MenuAction, record: ThreadFeedRecord): void {
  if (acting.has(record.id) || offline(action)) return;
  clearFailure();
  // Snoozing asks until when. What else asks first is the person's own choice, taken as it is at the press.
  if (action === "snooze" || ((action === "delete" || action === "unpin" || action === "archive") && asksBefore(action))) feedback.setState({ dialog: { kind: action, record } });
  else execute(action, record, undefined, undefined, false);
}

export function finishDialog(confirm: boolean, until?: number): void {
  const { dialog } = feedback.getState();
  feedback.setState({ dialog: null });
  if (confirm && dialog && dialog.kind !== "classic") execute(dialog.kind, dialog.record, until);
}

export function undoLast(): void {
  const { undo } = feedback.getState();
  if (!undo || acting.has(undo.record.id)) return;
  feedback.setState({ undo: null });
  if (Date.now() < undo.expires) execute("undo", undo.record, undefined, undo);
}
