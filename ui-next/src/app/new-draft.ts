import { useSyncExternalStore } from "react";
import { createStore, useStore } from "zustand";
import type { TrebellState } from "../store/store";
import type { Folder } from "./projects";

// New thread is a command even on Home, where the address does not change. Keep its request separate from the route so a late
// submission can never mistake a second visit to Home, or a second press on Home, for the draft it started from.
export type DraftTarget = Folder | null | { readonly openingThread: string } | "choose";
export interface DraftRequest {
  readonly number: number;
  /** Undefined takes the last project, null means General chat. Only a row or a record can resolve a thread address. */
  readonly target?: DraftTarget;
  /** When a row disappears, the keyboard belongs to its neighbour, not the newly shown composer. */
  readonly keepRowFocus?: boolean;
}

type NewDraftListener = (previous: DraftRequest, next: DraftRequest, state: TrebellState) => void;
let current: DraftRequest = { number: 0 };
const commands = new Set<NewDraftListener>();
const listeners = new Set<() => void>();
export function watchNewDraft(listener: NewDraftListener): () => void {
  commands.add(listener);
  return () => commands.delete(listener);
}
function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
export const currentDraftRequest = (): DraftRequest => current;
export const useDraftRequest = (): DraftRequest => useSyncExternalStore(subscribe, currentDraftRequest, currentDraftRequest);

/** Back returns to the current choice, not the folder that originally opened this draft. A choice is not another New thread. */
export function selectDraftTarget(request: DraftRequest, target: DraftTarget): void {
  if (current !== request) return;
  current = { number: request.number, target };
  for (const listener of listeners) listener();
}

export function recordFolder(thread: TrebellState["threads"]["byId"][string] | undefined): Folder | null | undefined {
  const meta = thread?.providerMeta;
  if (meta && typeof meta === "object" && "projectless" in meta && meta.projectless === true) return null;
  if (!thread?.cwd) return undefined;
  const env = meta && typeof meta === "object" && "environmentId" in meta ? meta.environmentId : null;
  return { path: thread.cwd, environmentId: typeof env === "string" ? env : null };
}

/** The feed can name the new row before the turn stores its first message. While that row says Sending, the submitting window
 * already holds the message that its own submission put there. Never infer a row, a section or a status from a submit. */
export function pendingFirstMessage(state: TrebellState, threadId: string): string | null {
  const row = state.feed.records[threadId];
  if (!row || row.title || row.run !== "starting") return null;
  for (const send of Object.values(state.sends.byClientId)) {
    if (send.threadId !== null || !send.submissionId) continue;
    const submission = state.submissions.byId[send.submissionId];
    if (submission?.threadId === threadId && submission.state === "running") return send.draft.text.slice(0, 80).trim() || null;
  }
  return null;
}

export type NewDraftChoice = Folder | null | "openFolder";
let pickerRequested = false;
const picker = createStore<{ open: (() => void) | null }>(() => ({ open: null }));
export const useFolderPickerReady = (): boolean => useStore(picker, state => state.open !== null);

/** A request from a thread waits for Home to mount. Going Back to the same draft never asks for a folder twice. */
export function onFolderRequest(open: () => void): () => void {
  picker.setState({ open });
  if (pickerRequested) {
    pickerRequested = false;
    open();
  }
  return () => picker.setState({ open: null });
}

export function requestNewDraft(state: TrebellState, threadId: string | null, choice?: NewDraftChoice): void {
  // A picker already on Home owns its draft. Cancelling it leaves the project and access choices alone.
  if (choice === "openFolder" && threadId === null) return picker.getState().open?.();
  pickerRequested = choice === "openFolder";
  if (choice !== undefined) {
    beginDraft(state, { target: choice === "openFolder" ? "choose" : choice });
    return;
  }
  const row = threadId === null ? undefined : state.feed.records[threadId];
  const folder = threadId === null ? undefined : row ? row.project : recordFolder(state.threads.byId[threadId]);
  const target = threadId !== null && folder === undefined ? { openingThread: threadId } : folder;
  beginDraft(state, { target });
}

/** The removal may have already erased the row and its stored thread. Use the destination of the row that was acted on. */
export function requestAfterRemoval(state: TrebellState, project: Folder | null): void {
  pickerRequested = false;
  beginDraft(state, { target: project, keepRowFocus: true });
}

function beginDraft(state: TrebellState, choice: Omit<DraftRequest, "number">): void {
  const next = { ...choice, number: current.number + 1 };
  for (const listener of [...commands]) listener(current, next, state);
  current = next;
  for (const listener of listeners) listener();
}
