import { useLayoutEffect, useRef } from "react";
import { sharedRuntimeCapabilities } from "../../../src/runtime-capabilities.mjs";
import { threadSubmit } from "../app/thread-send";
import { newClientMessageId } from "../composer/client-ids";
import type { ComposerProps, ComposerSend, ComposerStop } from "../composer/Composer";
import type { ComposerRuntime } from "../composer/saved-picks";
import { threadDraftKey } from "../composer/drafts";
import { withDraftBack } from "../composer/sent-drafts";
import type { ComposerSession } from "../composer/session";
import { composerSendId, composerTurnId } from "../composer/turn-state";
import { appTimeline } from "../socket/connection";
import { trebellStore } from "../store/store";
import { t } from "../strings/strings";

/** What a composer offers for a harness besides its models; nothing more for Trebell Native, whose composer is the plain one. */
export function relayOf(harness: ComposerRuntime): ComposerProps["relay"] {
  const { collaborationModes, steering, compactionStop } = sharedRuntimeCapabilities(harness);
  return harness === "native" ? undefined : { runtime: harness, plans: collaborationModes === true, steers: steering === true, stopsCompaction: compactionStop === true };
}
export const canCompact = (harness: ComposerRuntime): boolean => sharedRuntimeCapabilities(harness).compaction !== false;

// What a thread's composer does is the same whichever harness the thread runs in: one submit, one Stop, one Compact. allowed is what the
// screen checks at the press itself, in case something changed since the button was drawn.
export function threadActions(threadId: string, session: ComposerSession, harness: ComposerRuntime, allowed: (sent: ComposerSend) => boolean = () => true) {
  return {
    send(sent: ComposerSend): void {
      const params = threadSubmit(newClientMessageId(), { ...sent, threadId }, harness);
      if (allowed(sent) && appTimeline()?.submit(params, sent.picks.modelLabel) === true) return;
      // A send the window could not make (the socket went down as it was pressed) is not lost: its draft is back as it was.
      session.drafts.update(sent.draftKey, held => withDraftBack(held, sent.draft, null));
    },
    // Stop stops the thread's running turn, or before the turn exists cancels the send on its way (CONV-STOP-01, WIRE-SUBMIT-03), or with
    // neither ends the compaction that runs between the turns.
    stop({ release }: ComposerStop): void {
      const adapter = appTimeline();
      const state = trebellStore.getState();
      const turnId = composerTurnId(state, threadId);
      if (turnId !== null) {
        if (!adapter?.interrupt(threadId, turnId, release)) release();
        return;
      }
      const sendId = composerSendId(state, threadId);
      if (!(sendId ? adapter?.cancelSend(sendId, release) : adapter?.stopCompaction(threadId, release))) release();
    },
    compact: (): boolean => appTimeline()?.compact(threadId) === true,
    // What a reply offers goes after the words the message box holds, for the person to change and send (CONV-MARK-01).
    compose(words: string): void {
      session.drafts.update(threadDraftKey(threadId), held => ({ ...held, text: held.text.trim() ? `${held.text.trimEnd()}\n\n${words}` : words }));
      document.querySelector<HTMLTextAreaElement>('[data-tb="composer.input"]')?.focus({ preventScroll: true });
    },
    // The last turn goes on with no message (COMPOSER-CONTINUE-01).
    carryOn: async (turnId: string): Promise<void> => {
      const adapter = appTimeline();
      if (!adapter) throw new Error(t("composer.off.connecting"));
      await adapter.continueTurn(threadId, turnId);
    },
  };
}

/** The keyboard goes to the composer as the person opens a thread, and stays where it is when they were already using another part. */
export function useComposerFocus(threadId: string): void {
  const previousThread = useRef<string | null>(null);
  useLayoutEffect(() => {
    // On a slow first load the person may already be using another part of the window by the time the composer mounts.
    if (previousThread.current === threadId) return;
    // A row press opens the adapter first, whereas an address waits until after this layout pass. Tabbing to the current row is not
    // a press and must not take the keyboard away from the person when the screen finishes loading.
    const address = previousThread.current === null && appTimeline()?.shownThread !== threadId;
    previousThread.current = threadId;
    if ((address && document.activeElement !== document.body) || document.querySelector("[data-tb-layer]")) return;
    document.querySelector<HTMLTextAreaElement>('[data-tb="composer.input"]')?.focus({ preventScroll: true });
  }, [threadId]);
}
