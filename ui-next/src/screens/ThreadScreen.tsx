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
import { readsThread, threadOwner, trebellStore, useTrebell, type TrebellState } from "../store/store";
import { t } from "../strings/strings";
import styles from "./Screen.module.css";
import start from "./Start.module.css";
import { HarnessActions } from "./Home";

// A thread's address waits for its owner. The list or a safe record read names it, never a session start. Only Native gets a
// composer. A relay viewer shares the conversation and its request cards, but no send, queue or harness controls.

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
  threadOwner(state, threadId) === null && (state.threadList.listed || state.threadList.failed) && state.connection.status === "ready";

export function ThreadScreen({ threadId }: { readonly threadId: string }) {
  const harness = useTrebell(state => threadOwner(state, threadId));
  const readable = useTrebell(state => readsThread(state, threadId));
  const ready = useTrebell(state => state.connection.status === "ready");
  // A drop revokes the socket's grant, not the view already on screen. Keep its scroll anchor until the new hello answers.
  const shown = readable || (!ready && appTimeline()?.shownThread === threadId);
  // The sidebar opens a row immediately. The same rule covers an address, Back, Forward and a new hello.
  useEffect(() => {
    const adapter = appTimeline();
    if (!shown) adapter?.showThread(null);
    else if (adapter && adapter.shownThread !== threadId) adapter.openThread(threadId);
  }, [threadId, shown]);
  // A thread the list leaves out, or any thread once the list failed, is known by its own record, read without its turns.
  const readsRecord = useTrebell(state => readsRecordOf(state, threadId));
  useEffect(() => {
    if (readsRecord) appTimeline()?.readThreadRecord(threadId);
  }, [readsRecord, threadId]);
  const relayWindow = useTrebell(state => state.connection.relayThreads.length > 0);
  if (harness === null && relayWindow) return <Viewer threadId={threadId} owner={null} />;
  if (harness !== null && harness !== "native") {
    const name = harnessName(harness);
    if (shown) return <Viewer threadId={threadId} owner={"data" in name ? name.data : t(name.id)} />;
    return (
      <section className={styles.screen} data-tb="harness.otherThread">
        <EmptyState kind="other-harness" body={t("harness.otherThread", { harness: "data" in name ? name.data : t(name.id) })} action={<ClassicLink>{t("action.backToClassic")}</ClassicLink>} />
        <ThreadRequests threadId={threadId} other />
      </section>
    );
  }
  return <NativeThread threadId={threadId} native={harness === "native"} />;
}

/** A row press hands the keyboard to the conversation, never to a waiting choice or the link that leaves the app. */
function Viewer({ threadId, owner }: { readonly threadId: string; readonly owner: string | null }) {
  useLayoutEffect(() => {
    if (document.querySelector("[data-tb-layer]") || (appTimeline()?.shownThread !== threadId && document.activeElement !== document.body)) return;
    document.querySelector<HTMLElement>('[data-tb-area="conversation"]')?.focus({ preventScroll: true });
  }, [threadId]);
  return (
    <section className={styles.thread} data-tb="thread" data-tb-thread-id={threadId}>
      <Conversation
        store={trebellStore}
        threadId={threadId}
        onRetryOpen={id => { if (owner) appTimeline()?.showThread(id); else appTimeline()?.readThreadRecord(id); }}
        onReadEarlier={owner ? () => { appTimeline()?.readEarlier(threadId); } : null}
      />
      {owner && <div className={styles.viewer} data-tb="harness.relayThread">
        <span>{owner}</span>
        <ClassicLink>{t("action.backToClassic")}</ClassicLink>
      </div>}
    </section>
  );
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
