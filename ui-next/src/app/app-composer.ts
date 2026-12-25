import { threadDraftKey } from "../composer/drafts";
import { giveBackEndedDrafts, withDraftBack } from "../composer/sent-drafts";
import { pageComposerSession, type ComposerSession } from "../composer/session";
import { composerSendId } from "../composer/turn-state";
import type { SubmitDraft } from "../protocol/wire";
import { trebellStore } from "../store/store";
import { prepareNewDraft } from "./draft-send";
import { currentDraftRequest, watchNewDraft } from "./new-draft";
import { togglePalette } from "../palette/Palette";
import { appSidebarSource } from "../sidebar/app-source";
import { openUsage } from "../usage/open";

/** Both composers offer page commands independently of whether the model list has answered. */
export const appComposerCommands = { newChat: () => appSidebarSource().newThread(), commandPalette: togglePalette, usage: () => openUsage() };

// The app's composers' session (COMPOSER-DRAFT-01): one for the page, made the first time it is asked for, so each thread's composer, and
// the start screen's, finds there its draft, its files on their way and the Stop it sent, as it left them (DECISIONS, U1-10 build
// question 3). The first composer drawn starts it, once for the page's life: its drafts are written to the browser as the page goes or is
// hidden, and the draft of each send that ends before its turn starts goes back to the composer it came from (sent-drafts.ts). A send
// needs a composer, so nothing of it waits on the app's first load (PERF-BUDGET-01).

let session: ComposerSession | null = null;
let started = false;

/** The app's composers' session, made the first time it is asked for. */
export function appComposerSession(): ComposerSession {
  if (session) return session;
  const composer = pageComposerSession();
  // The shell can accept New thread before the first composer loads. Park the saved Home before drawing its replacement.
  const request = currentDraftRequest();
  if (request.number > 0) prepareNewDraft(composer, { number: 0 }, request);
  watchNewDraft((previous, next, state) => {
    // A send still waiting for its thread owns the handoff, including any picks made since the press.
    if (composerSendId(state, null) === null) prepareNewDraft(composer, previous, next);
  });
  session = composer;
  return composer;
}

/** Words written in a request's card that ended without them go to its thread's composer, in front of what is there (REQUEST-REFUSE-01). */
export function keepWords(threadId: string, words: SubmitDraft): void {
  appComposerSession().drafts.update(threadDraftKey(threadId), held => withDraftBack(held, words, null));
}

/** Starts the app's composers' session, once: its drafts persisted, and the drafts of the sends that end before their turn given back. */
export function startAppComposer(): void {
  if (started) return;
  started = true;
  const composer = appComposerSession();
  composer.persist();
  giveBackEndedDrafts(trebellStore, composer.drafts);
}
