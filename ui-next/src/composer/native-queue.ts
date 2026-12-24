import { createStore } from "zustand/vanilla";
import type { TimelineAdapter } from "../adapter/timeline-adapter";
import { RpcAnswerError, RpcUnansweredError } from "../socket/agent-socket";
import { trebellStore } from "../store/store";
import { t } from "../strings/strings";
import { serverUploader } from "./browser-files";
import { DraftStore, EMPTY_DRAFT, threadDraftKey, type Draft } from "./drafts";
import { editedInput, missingFiles, queuedDraft, readQueue, type QueuedMessage } from "./queue-input";
import { withDraftBack } from "./sent-drafts";
import { ComposerSession } from "./session";
import { composerTurn, composerTurnId } from "./turn-state";

interface Edit {
  readonly original: QueuedMessage;
  readonly session: ComposerSession;
}
interface QueueView {
  readonly items: readonly QueuedMessage[];
  readonly ready: boolean;
  readonly readError: string | null;
  readonly note: string | null;
  readonly busy: string | null;
  readonly sending: boolean;
  readonly edit: Edit | null;
}

const initial: QueueView = { items: [], ready: false, readError: null, note: null, busy: null, sending: false, edit: null };
// A harness that cannot take a queued message now says what happens to it instead: it stays queued (the error's data).
function reason(error: unknown): string {
  const { queued } = (error instanceof RpcAnswerError ? error.data ?? {} : {}) as { queued?: unknown };
  if (typeof queued === "string" && queued) return queued;
  return error instanceof Error && error.message ? error.message : t("error.noMessage");
}
const sameInput = (a: QueuedMessage, b: QueuedMessage | undefined): boolean => !!b && JSON.stringify(a.input) === JSON.stringify(b.input);
// A message put back in the queue has a row, and an id, of its own. What the person sent keeps its client id.
const sameMessage = (a: QueuedMessage, b: QueuedMessage): boolean => a.id === b.id || (!!a.clientMessageId && a.clientMessageId === b.clientMessageId) ||
  (!!a.clientUserMessageId && a.clientUserMessageId === b.clientUserMessageId);
const targetOf = (threadId: string, item: QueuedMessage) => ({ threadId, queuedSubmissionId: item.id, expectedInput: item.input });
const hasMessage = (input: QueuedMessage["input"]): boolean => input.some(part => part.path || part.text?.trim());

// A thread switch can leave an edit or a press in flight. No other queue state needs to outlive its screen.
const pending = new Map<string, NativeQueue>();
export function queueFor(threadId: string, owner: ComposerSession): NativeQueue {
  return pending.get(threadId) ?? new NativeQueue(threadId, owner);
}

/** A view of the relay's queue. Only an explicit Send now can start an item here. Normal advancement belongs to the relay. */
export class NativeQueue {
  readonly view = createStore<QueueView>(() => initial);
  readonly #threadId: string;
  readonly #owner: ComposerSession;
  readonly #key: string;
  #adapter: TimelineAdapter | null = null;
  #environment: string | null = null;
  #revision = 0;
  // The message the note speaks of, once the list was read with it: the note goes when it does.
  #noted: { readonly item: QueuedMessage; readonly listed: boolean } | null = null;

  constructor(threadId: string, owner: ComposerSession) {
    this.#threadId = threadId;
    this.#key = threadDraftKey(threadId);
    this.#owner = owner;
  }

  watch(adapter: TimelineAdapter, environmentId: string | null): () => void {
    this.#adapter = adapter;
    this.#environment = environmentId;
    const unwatch = adapter.watchQueue(id => { if (id === this.#threadId) void this.refresh(); });
    void this.refresh();
    return () => {
      unwatch();
      this.#revision++;
      this.#adapter = null;
      this.view.setState({ ready: false });
    };
  }

  async refresh(): Promise<void> {
    const revision = ++this.#revision;
    const adapter = this.#adapter;
    // A delete followed by a steer is one press. Keep the row disabled until its outcome, then read the latest list once.
    if (!adapter || this.view.getState().busy) return;
    // The old list is still visible, but not safe to write through, even for a shortcut in the same frame.
    this.view.setState({ ready: false });
    try {
      const items = await readQueue(adapter, this.#threadId);
      if (revision !== this.#revision) return;
      const noted = this.#noted;
      const listed = noted !== null && items.some(item => sameMessage(item, noted.item));
      const over = noted !== null && noted.listed && !listed;
      if (noted) this.#noted = over ? null : { ...noted, listed };
      this.view.setState({ items, ready: true, readError: null, ...(over ? { note: null } : {}) });
    } catch (error) {
      if (revision === this.#revision) this.view.setState({ ready: false, readError: reason(error) });
    }
  }

  #blocked(view: QueueView): boolean {
    if (!view.ready || view.busy || view.items.some(item => item.starting)) return true;
    const state = trebellStore.getState();
    const sync = state.sync.byThread[this.#threadId];
    return state.sync.holdingFrames === true || (sync !== undefined && sync !== "current") ||
      (state.feed.records[this.#threadId]?.run === "starting" && !composerTurnId(state, this.#threadId));
  }

  edit(message: QueuedMessage): void {
    const view = this.view.getState();
    if (this.#blocked(view) || view.edit || !view.items.includes(message)) return;
    const session = new ComposerSession(new DraftStore(null), serverUploader);
    session.drafts.update(this.#key, () => withDraftBack(EMPTY_DRAFT, queuedDraft(message), null));
    pending.set(this.#threadId, this);
    this.view.setState({ edit: { original: message, session }, note: null });
  }

  cancel(): void {
    const { busy, edit } = this.view.getState();
    if (busy || !edit) return;
    for (const file of edit.session.drafts.get(this.#key).files) if (file.state !== "attached") edit.session.attacher.remove(this.#key, file.id);
    pending.delete(this.#threadId);
    this.view.setState({ edit: null, note: null });
  }

  // A different window may have sent, removed or edited the message. Offer the person's changed copy as a draft rather than overwrite it.
  changed(): boolean {
    const { items, edit, ready } = this.view.getState();
    return ready && !!edit && !sameInput(edit.original, items.find(item => item.id === edit.original.id));
  }

  save(draft: Draft): void {
    const view = this.view.getState();
    const { items, edit } = view;
    if (!edit || this.#blocked(view) || edit.session.drafts.get(this.#key) !== draft) return;
    if (this.changed()) {
      this.#owner.drafts.update(this.#key, held => withDraftBack(held, {
        text: draft.text, contextChips: [...draft.chips],
        attachments: draft.files.flatMap(file => file.path ? [{ path: file.path, name: file.name, size: file.size, mime: file.mime }] : []),
      }, null));
      this.cancel();
      return;
    }
    const item = items.find(entry => entry.id === edit.original.id);
    if (!item) return;
    void this.#act(item, false, async adapter => {
      const input = editedInput(item, draft);
      await adapter.queueRequest("thread/queue/update", { ...targetOf(this.#threadId, item), input });
      // Typing or attaching another file while Save waits is a new edit, not part of the one just saved.
      this.view.setState({ edit: edit.session.drafts.get(this.#key) === draft ? null : { ...edit, original: { ...item, input } } });
    });
  }

  remove(item: QueuedMessage): void {
    void this.#act(item, false, async adapter => {
      await adapter.queueRequest("thread/queue/delete", targetOf(this.#threadId, item));
    });
  }

  move(item: QueuedMessage, by: number): void {
    const ids = this.view.getState().items.map(entry => entry.id);
    const at = ids.indexOf(item.id);
    if (at < 0 || !ids[at + by]) return;
    ids.splice(at, 1);
    ids.splice(at + by, 0, item.id);
    void this.#act(item, false, async adapter => {
      await adapter.queueRequest("thread/queue/reorder", { threadId: this.#threadId, queuedSubmissionIds: ids });
    });
  }

  async #act(item: QueuedMessage, sending: boolean, run: (adapter: TimelineAdapter) => Promise<void>): Promise<void> {
    const view = this.view.getState();
    if (!this.#adapter || this.#blocked(view) || !view.items.includes(item)) return;
    this.#revision++;
    pending.set(this.#threadId, this);
    this.#noted = null;
    this.view.setState({ busy: item.id, sending, note: null });
    try {
      await run(this.#adapter);
    } catch (error) {
      this.#noted = { item, listed: false };
      this.view.setState({ note: reason(error) });
    } finally {
      this.view.setState({ busy: null, sending: false, ready: false });
      if (!this.view.getState().edit) pending.delete(this.#threadId);
      await this.refresh();
    }
  }

  sendNow(item: QueuedMessage): void {
    const threadId = this.#threadId;
    const state = trebellStore.getState();
    if (this.view.getState().edit?.original.id === item.id || composerTurn(state, threadId) === "stopping" || !hasMessage(item.input)) return;
    const turnId = composerTurnId(state, threadId);
    void this.#act(item, true, async adapter => {
      const revision = this.#revision;
      const missing = await missingFiles(item, this.#environment);
      const current = trebellStore.getState();
      if (revision !== this.#revision || composerTurnId(current, threadId) !== turnId || composerTurn(current, threadId) === "stopping") throw new Error(t("queue.changed"));
      const target = targetOf(threadId, item);
      if (missing.size) {
        const input = item.input.filter(part => !part.path || !missing.has(part.path));
        // A file-only message still has an empty text part. Leaving it in the queue would start a blank turn.
        if (hasMessage(input)) await adapter.queueRequest("thread/queue/update", { ...target, input });
        else await adapter.queueRequest("thread/queue/delete", target);
        const files = queuedDraft(item).attachments.filter(file => missing.has(file.path)).map(file => file.name).join(", ");
        this.view.setState({ note: t("queue.missing", { files }) });
        return;
      }
      if (!turnId) {
        await adapter.queueRequest("thread/queue/start", target);
        return;
      }
      const recover = (unknown: boolean) => this.#owner.drafts.update(this.#key, held => withDraftBack(held, queuedDraft(item), unknown
        ? { kind: "unanswered", lines: [{ id: "composer.sendUnknown" }] }
        : { kind: "not-sent", lines: [{ id: "composer.notSent" }] }));
      const transfer = item.clientMessageId ? { fromQueuedSubmissionId: item.id } : {};
      const removed = await adapter.queueRequest("thread/queue/delete", { ...target, forSteer: !!item.clientMessageId }).catch(error => {
        if (error instanceof RpcUnansweredError) recover(true);
        throw error;
      }) as { deleted?: boolean };
      if (!removed?.deleted) throw new Error(t("queue.changed"));
      try {
        await adapter.queueRequest("turn/steer", { threadId, expectedTurnId: turnId, input: item.input, ...transfer });
        if (item.clientMessageId) adapter.keepSentNow(threadId, turnId, item.clientMessageId, queuedDraft(item));
      } catch (error) {
        // No answer is not a refusal. Requeueing could send the same message twice after a drop.
        if (error instanceof RpcUnansweredError) {
          recover(true);
          return;
        }
        let restored: string | undefined;
        try {
          const added = await adapter.queueRequest("thread/queue/add", { threadId, input: item.input, clientUserMessageId: item.clientUserMessageId, dynamicToolNamespaces: item.dynamicToolNamespaces, ...transfer }) as { queuedSubmission?: QueuedMessage };
          restored = added?.queuedSubmission?.id;
          if (!restored) recover(true);
        } catch (restore) {
          recover(restore instanceof RpcUnansweredError);
        }
        // Add appends. Move only this replacement before its old neighbour, preserving any other window's new order.
        const before = this.view.getState().items;
        const next = before[before.indexOf(item) + 1];
        if (restored && next) {
          const ids = (await readQueue(adapter, threadId)).map(entry => entry.id);
          if (ids.includes(restored) && ids.includes(next.id)) {
            ids.splice(ids.indexOf(restored), 1);
            ids.splice(ids.indexOf(next.id), 0, restored);
            await adapter.queueRequest("thread/queue/reorder", { threadId, queuedSubmissionIds: ids });
          }
        }
        throw error;
      }
    });
  }
}
