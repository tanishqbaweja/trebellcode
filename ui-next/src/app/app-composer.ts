import { giveBackEndedDrafts } from "../composer/sent-drafts";
import { pageComposerSession, type ComposerSession } from "../composer/session";
import { trebellStore } from "../store/store";

// The app's composers' session (COMPOSER-DRAFT-01): one for the page, made the first time it is asked for, so each thread's composer, and
// the start screen's, finds there its draft, its files on their way and the Stop it sent, as it left them (DECISIONS, U1-10 build
// question 3). The first composer drawn starts it, once for the page's life: its drafts are written to the browser as the page goes or is
// hidden, and the draft of each send that ends before its turn starts goes back to the composer it came from (sent-drafts.ts). A send
// needs a composer, so nothing of it waits on the app's first load (PERF-BUDGET-01).

let session: ComposerSession | null = null;
let started = false;

/** The app's composers' session, made the first time it is asked for. */
export function appComposerSession(): ComposerSession {
  session ??= pageComposerSession();
  return session;
}

/** Starts the app's composers' session, once: its drafts persisted, and the drafts of the sends that end before their turn given back. */
export function startAppComposer(): void {
  if (started) return;
  started = true;
  const composer = appComposerSession();
  composer.persist();
  giveBackEndedDrafts(trebellStore, composer.drafts);
}
