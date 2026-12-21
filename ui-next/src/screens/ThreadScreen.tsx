import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useStore } from "zustand";
import { isProjectless } from "../adapter/thread-list";
import { appComposerCommands, appComposerSession, startAppComposer } from "../app/app-composer";
import { recordFolder } from "../app/new-draft";
import { appSavedPicks, readAppSettings } from "../app/app-settings";
import { useNativeModels } from "../app/native-models";
import { threadSubmit } from "../app/thread-send";
import { newClientMessageId } from "../composer/client-ids";
import type { ComposerSend, ComposerStop } from "../composer/Composer";
import { ThreadComposer } from "../composer/ThreadComposer";
import { threadDraftKey } from "../composer/drafts";
import { withDraftBack } from "../composer/sent-drafts";
import { composerSendId, composerTurnId } from "../composer/turn-state";
import { Conversation } from "../conversation/Conversation";
import { ThreadRequests } from "../requests/RequestView";
import { ClassicLink, EmptyState } from "../shell/EmptyState";
import { openSettings } from "../sidebar/actions";
import { harnessName } from "../sidebar/rows";
import { canSendNative, nativeSendBlock, setup } from "../socket/bootstrap";
import { appTimeline } from "../socket/connection";
import { trebellStore, useTrebell, type TrebellState } from "../store/store";
import { t } from "../strings/strings";
import styles from "./Screen.module.css";
import start from "./Start.module.css";
import { HarnessActions } from "./Home";

// A thread's screen (/next/thread/<thread id>): its conversation drawn from the app's store, which the app's socket fills through the
// timeline adapter (03-conversation), with the composer docked under it (LAYOUT-COMPOSER-01, 04-composer). The route's thread is the one
// the window shows once the window knows it is Trebell Native's: the adapter reads it as it shows, and again after a reconnect
// (WIRE-RESYNC-02). The composer offers Trebell Native's models and reads the Thinking levels and Speeds saved in the settings, both read
// as the first thread's composer draws. A send goes as one trebell/turn/submit under a new client id (WIRE-SUBMIT-01), with what the
// composer's pickers show (thread-send.ts); Stop cancels the send on its way or stops the running turn, and Force stop, Compact and the
// earlier turns go to the adapter too. A thread of another harness says which harness it runs on and that it opens in the classic UI, as
// it does in M1 (PRIN-NATIVE-01, LAYOUT-EMPTY-01), and the window shows no thread while it does, so nothing is read for it, nor for a
// Native thread Back or Forward left for it.
//
// A thread's resume starts the session of a harness that does not open its sessions lazily (Claude Code's starts its CLI with the
// person's sign-in and probes the folder), so nothing of a thread is read before the window knows its harness (DECISIONS, U1-11 review):
// a thread whose address the page loaded, or Back or Forward brought, waits for the list's first answer, which names the harness of each
// thread it lists. A thread the list leaves out, or any thread once the list failed, has its own record read without its turns, which
// starts nothing. Until then the screen shows the thread opening, and the window shows no thread. A Native thread's address costs one
// round trip this way.

/** The thread's harness, from its feed record or its own record; null until either is known. */
const harnessOf = (state: TrebellState, threadId: string): string | null => state.feed.records[threadId]?.harness ?? state.threads.byId[threadId]?.runtime ?? null;

/** Whether the thread is in a project, whose own folder its composer names: a General chat is not. */
function inProjectOf(state: TrebellState, threadId: string): boolean {
  const record = state.feed.records[threadId];
  if (record) return record.project !== null;
  return !isProjectless(state.threads.byId[threadId]?.providerMeta);
}

/**
 * Whether the window reads a thread's own record to learn its harness: neither its feed record nor its own names the harness once the
 * list has answered, listed or failed, and the socket is ready. It turns true again after each reconnect while the harness stays unknown.
 */
const readsRecordOf = (state: TrebellState, threadId: string): boolean =>
  harnessOf(state, threadId) === null && (state.threadList.listed || state.threadList.failed) && state.connection.status === "ready";

export function ThreadScreen({ threadId }: { readonly threadId: string }) {
  const harness = useTrebell(state => harnessOf(state, threadId));
  const otherHarness = harness !== null && harness !== "native";
  // Once the list or the thread's own record names another harness, the window shows no thread, as a row of another harness's thread has
  // it do (app-source.ts): neither that thread nor a Native thread Back or Forward left for it is read again by a reconnect or by its copy
  // turning out of date.
  useEffect(() => {
    if (otherHarness) appTimeline()?.showThread(null);
  }, [otherHarness, threadId]);
  // A thread the list leaves out, or any thread once the list failed, is known by its own record, read without its turns.
  const readsRecord = useTrebell(state => readsRecordOf(state, threadId));
  useEffect(() => {
    if (readsRecord) appTimeline()?.readThreadRecord(threadId);
  }, [readsRecord, threadId]);
  if (otherHarness) {
    const name = harnessName(harness);
    return (
      <section className={styles.screen} data-tb="harness.otherThread">
        <EmptyState kind="other-harness" body={t("harness.otherThread", { harness: "data" in name ? name.data : t(name.id) })} action={<ClassicLink>{t("action.backToClassic")}</ClassicLink>} />
        <ThreadRequests threadId={threadId} other />
      </section>
    );
  }
  return <NativeThread threadId={threadId} native={harness === "native"} />;
}

/** A Trebell Native thread's screen, or that of a thread whose harness the window does not know yet (native false), which it waits for. */
function NativeThread({ threadId, native }: { readonly threadId: string; readonly native: boolean }) {
  // The conversation's list draws only in the browser: a drawing outside it (the strings check) draws the composer alone.
  const [inBrowser, setInBrowser] = useState(false);
  useEffect(() => {
    setInBrowser(true);
    startAppComposer();
    void readAppSettings();
  }, []);
  // The route's thread is the one the window shows, once its harness is known to be Native; until then the window shows none, so neither
  // this thread nor one left for it is read. A row of the sidebar opens its thread before the route changes (app-source.ts), so this opens
  // only a thread the window does not show yet: one the address named as the page loaded, or Back and Forward brought.
  useEffect(() => {
    const adapter = appTimeline();
    if (!native) adapter?.showThread(null);
    else if (adapter && adapter.shownThread !== threadId) adapter.openThread(threadId);
  }, [threadId, native]);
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
  const models = useNativeModels(threadId);
  const switching = useStore(setup, state => state.switching);
  const setupBlock = useStore(setup, nativeSendBlock);
  const inProject = useTrebell(state => inProjectOf(state, threadId));
  // A stopped first send can leave a real thread with no turns. Wait for its history before showing the heading, and never
  // replace an open error, a live submission, a question or a compaction with an empty state.
  const empty = useTrebell(state => {
    if (!native || state.turns.byThread[threadId]?.length || state.sync.byThread[threadId] !== "current") return false;
    const history = state.history.byThread[threadId];
    return history?.state === "idle" && history.cursor === null && state.sync.openFailures?.[threadId] === undefined &&
      (state.feed.records[threadId]?.run ?? "idle") === "idle" && !state.requestCards[threadId]?.length &&
      !state.compactions.byThread[threadId]?.length && composerSendId(state, threadId) === null;
  });
  const path = useTrebell(state => state.feed.records[threadId]?.project?.path ?? state.threads.byId[threadId]?.cwd);
  const environmentId = useTrebell(state => {
    const listed = state.feed.records[threadId];
    if (listed) return listed.project?.environmentId ?? null;
    return recordFolder(state.threads.byId[threadId])?.environmentId ?? null;
  });
  const session = appComposerSession();
  const draftKey = threadDraftKey(threadId);

  const send = (sent: ComposerSend): void => {
    const params = threadSubmit(newClientMessageId(), { ...sent, threadId });
    if (canSendNative(sent.picks.provider) && appTimeline()?.submit(params, sent.picks.modelLabel) === true) return;
    // A send the window could not make (the socket went down as it was pressed) is not lost: its draft is back as it was.
    session.drafts.update(sent.draftKey, held => withDraftBack(held, sent.draft, null));
  };
  // Stop stops the thread's running turn, or before the turn exists cancels the send on its way (CONV-STOP-01, WIRE-SUBMIT-03).
  const stop = ({ release }: ComposerStop): void => {
    const adapter = appTimeline();
    const state = trebellStore.getState();
    const turnId = composerTurnId(state, threadId);
    if (turnId !== null) {
      if (!adapter?.interrupt(threadId, turnId, release)) release();
      return;
    }
    const sendId = composerSendId(state, threadId);
    if (!sendId || !adapter?.cancelSend(sendId, release)) release();
  };
  const compact = (): boolean => appTimeline()?.compact(threadId) === true;
  // Retry, once the thread's read failed, reads the thread the window shows again. A thread whose harness is not known yet is not shown,
  // so its retry reads only the safe record until the harness is known.
  const readThread = (id: string): void => {
    if (native) appTimeline()?.showThread(id);
    else appTimeline()?.readThreadRecord(id);
  };

  return (
    <section className={empty ? `${start.home} ${styles.emptyThread}` : styles.thread} data-tb="thread" data-tb-thread-id={threadId}>
      {empty ? (
        <div className={start.lane} data-tb="empty" data-tb-kind="no-turns">
          <h1 className={start.heading} data-tb="start.heading">{t(inProject ? "start.heading.project" : "start.heading.general")}</h1>
        </div>
      ) : inBrowser && (
        <Conversation
          store={trebellStore}
          threadId={threadId}
          onRetryOpen={readThread}
          onForceStop={turnId => {
            appTimeline()?.forceStop(threadId, turnId);
          }}
          onReadEarlier={() => {
            appTimeline()?.readEarlier(threadId);
          }}
        />
      )}
      {native && setupBlock === "inactive" && <HarnessActions />}
      <ThreadComposer
        key={draftKey}
        session={session}
        store={trebellStore}
        draftKey={draftKey}
        threadId={threadId}
        place={empty ? "centred" : "docked"}
        inProject={inProject}
        project={inProject && path ? { path, environmentId } : null}
        commands={appComposerCommands}
        harness={t("harness.native")}
        models={models}
        saved={appSavedPicks}
        switching={switching}
        setupBlock={setupBlock}
        followUpMode="queue"
        onSend={send}
        onStop={stop}
        onCompact={native ? compact : null}
        onConfigure={openSettings}
        waitingForHarness={!native}
        onReadThread={readThread}
      />
    </section>
  );
}
