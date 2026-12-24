import { useSyncExternalStore } from "react";
import { newClientMessageId } from "../composer/client-ids";
import { EMPTY_DRAFT, NEW_DRAFT_KEY, threadDraftKey, type DraftStore } from "../composer/drafts";
import { textBefore } from "../composer/sent-drafts";
import type { ComposerSession } from "../composer/session";
import type { TrebellStore } from "../store/store";
import { storedTarget } from "./draft-project";
import { watchNewDraft, type DraftRequest, type DraftTarget } from "./new-draft";
import { isFolder, lastUsedFolder, type Folder } from "./projects";

// A parked draft keeps its destination across a reload, but its explicit picks belong to the session alone.
const slot = (id: string, target: DraftTarget): string => `${NEW_DRAFT_KEY}:${JSON.stringify([id, storedTarget(target)])}`;

export function usePreviousDraft(drafts: DraftStore): string | undefined {
  const read = () => drafts.previousKeys()[0];
  return useSyncExternalStore(drafts.subscribePrevious, read, read);
}

/** A draft may own a dialog or a pick even before it holds text. The destination may already hold the failed message. */
function move(session: ComposerSession, from: string, to: string, after = 0): void {
  const { drafts, picks } = session;
  drafts.movePickers(from, to);
  picks.move(from, to, after);
  const extra = drafts.get(from);
  if (extra === EMPTY_DRAFT) return;
  drafts.clear(from);
  drafts.update(to, held => held === EMPTY_DRAFT ? extra : {
    text: textBefore(held.text, extra.text),
    files: [...held.files, ...extra.files],
    chips: [...held.chips, ...extra.chips],
    note: held.note ?? extra.note,
  });
}

function park(session: ComposerSession, target: DraftTarget): void {
  if (session.drafts.get(NEW_DRAFT_KEY) !== EMPTY_DRAFT || session.drafts.hasPicker(NEW_DRAFT_KEY)) {
    move(session, NEW_DRAFT_KEY, slot(newClientMessageId(), target));
  } else {
    session.picks.clear(NEW_DRAFT_KEY);
  }
}

/** A refusal may already be back in the hidden composer. Never retarget it when a different thread asks for a new draft. */
export function prepareNewDraft(session: ComposerSession, previous: DraftRequest, next: DraftRequest): void {
  const draft = session.drafts.get(NEW_DRAFT_KEY);
  const target = previous.target === undefined ? session.drafts.homeTarget : previous.target;
  // Pressed again on Home, New thread names no project, and so means the one used last. Until the list is read that is still a choice to
  // make, for the draft there as for the next one.
  const last = lastUsedFolder();
  const wanted = next.target !== undefined ? next.target : last === undefined ? "choose" : last;
  const same = target === wanted || (isFolder(target) && isFolder(wanted) && target.path === wanted.path && target.environmentId === wanted.environmentId);
  if (same && draft !== EMPTY_DRAFT && draft.note?.kind !== "not-sent" && draft.note?.kind !== "unanswered") return;
  park(session, target);
}

export function restorePrevious(session: ComposerSession, key: string, current: Folder | null): DraftTarget {
  let value: unknown;
  try {
    value = JSON.parse(key.slice(NEW_DRAFT_KEY.length + 1));
  } catch {
    // Keep the text, but require a choice rather than guessing a destination.
    value = undefined;
  }
  park(session, current);
  move(session, key, NEW_DRAFT_KEY);
  const target = storedTarget(Array.isArray(value) ? value[1] : undefined);
  session.drafts.setHomeTarget(target);
  return target;
}

/** Follows only this submit's answer and submission, never the next row to appear. The feed alone owns the row in either order. */
export function followDraftSend(store: TrebellStore, session: ComposerSession, id: string, folder: Folder | null, open: (threadId: string) => void): void {
  const sentAt = session.picks.revision;
  let release: (() => void) | undefined;
  const stopNew = watchNewDraft(() => {
    stopNew();
    const previousDraft = slot(id, folder);
    release = session.drafts.holdPrevious(previousDraft);
    move(session, NEW_DRAFT_KEY, previousDraft);
    store.setState(({ sends }) => {
      const send = sends.byClientId[id];
      return send ? { sends: { byClientId: { ...sends.byClientId, [id]: { ...send, previousDraft } } } } : {};
    });
  });
  const look = (): void => {
    const state = store.getState();
    const send = state.sends.byClientId[id];
    if (!send) return;
    const submission = send.submissionId === null ? undefined : state.submissions.byId[send.submissionId];
    const threadId = send.threadId ?? submission?.threadId;
    if (!threadId && !send.refused && !send.unanswered && submission?.state !== "failed" && submission?.state !== "unknown") return;
    stop();
    stopNew();
    if (threadId) {
      move(session, send.previousDraft ?? NEW_DRAFT_KEY, threadDraftKey(threadId), sentAt);
      if (!send.previousDraft) open(threadId);
    }
    release?.();
  };
  const stop = store.subscribe(look);
  look();
}
