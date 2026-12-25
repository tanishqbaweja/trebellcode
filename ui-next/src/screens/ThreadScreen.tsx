import { useEffect, useLayoutEffect, useState } from "react";
import { useStore } from "zustand";
import { isProjectless } from "../adapter/thread-list";
import { appComposerCommands, appComposerSession, startAppComposer } from "../app/app-composer";
import { recordFolder } from "../app/new-draft";
import { appSavedPicks, readAppSettings } from "../app/app-settings";
import { useNativeComposer } from "../app/native-composer";
import type { ComposerRuntime } from "../composer/saved-picks";
import { ThreadComposer } from "../composer/ThreadComposer";
import { threadDraftKey } from "../composer/drafts";
import { composerSendId } from "../composer/turn-state";
import { Conversation } from "../conversation/Conversation";
import { ThreadRequests } from "../requests/RequestView";
import { ClassicLink, EmptyState } from "../shell/EmptyState";
import { openProvider } from "../settings/open";
import { harnessWords } from "../sidebar/rows";
import { canSendNative, nativeSendBlock, setup } from "../socket/bootstrap";
import { appTimeline } from "../socket/connection";
import { readsThread, threadOwner, trebellStore, useTrebell, type TrebellState } from "../store/store";
import { t } from "../strings/strings";
import styles from "./Screen.module.css";
import start from "./Start.module.css";
import { HarnessThread, takesMessages, worksElsewhere } from "./HarnessThread";
import { threadActions, useComposerFocus } from "./thread-composer-parts";

// The feed or a safe record read names the owner, never a session start. A thread of a harness this window can send to gets the same
// composer as a Native one. Any other harness's thread opens for reading.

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
  // The grant goes with a dropped socket. The composer stays, with its draft and the keyboard, until the next hello answers.
  const granted = useTrebell(state => harness !== null && harness !== "native" && takesMessages(state, threadId, harness));
  const [composing, setComposing] = useState<string | null>(null);
  useEffect(() => {
    if (ready) setComposing(granted ? threadId : null);
  }, [ready, granted, threadId]);
  const relayWindow = useTrebell(state => state.connection.relayThreads.length > 0);
  if (harness === null && relayWindow) return <Viewer threadId={threadId} owner={null} />;
  if (harness !== null && harness !== "native") {
    const name = harnessWords(harness);
    if (shown && (granted || (!ready && composing === threadId))) return <HarnessThread key={threadId} threadId={threadId} harness={harness as ComposerRuntime} name={name} />;
    if (shown) return <Viewer threadId={threadId} owner={name} />;
    return (
      <section className={styles.screen} data-tb="harness.otherThread">
        <EmptyState kind="other-harness" body={t("harness.otherThread", { harness: name })} action={<ClassicLink>{t("action.backToClassic")}</ClassicLink>} />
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
      {owner && <ViewerBar threadId={threadId} owner={owner} />}
    </section>
  );
}

function ViewerBar({ threadId, owner }: { readonly threadId: string; readonly owner: string }) {
  const elsewhere = useTrebell(state => worksElsewhere(state, threadId));
  return <div className={styles.viewer} data-tb="harness.relayThread">
    <span>{elsewhere ? t("harness.elsewhere", { harness: owner }) : owner}</span>
    <ClassicLink>{t("action.backToClassic")}</ClassicLink>
  </div>;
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
  useComposerFocus(threadId);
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
  const { models, native: side } = useNativeComposer(session, draftKey, threadId, true, native);

  const { send, stop, compact, carryOn } = threadActions(threadId, session, "native", sent => canSendNative(sent.picks.provider));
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
        native={side}
        saved={appSavedPicks}
        setupBlock={setupBlock}
        followUpMode="queue"
        onSend={send}
        onStop={stop}
        onContinue={native ? carryOn : null}
        onCompact={native ? compact : null}
        onConfigure={() => openProvider(side.provider)}
        waitingForHarness={!native}
        onReadThread={readThread}
      />
    </section>
  );
}
