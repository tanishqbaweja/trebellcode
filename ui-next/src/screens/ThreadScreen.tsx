import { useEffect, useState } from "react";
import { appComposerSession, startAppComposer } from "../app/app-composer";
import { useNativeModels } from "../app/native-models";
import { sendModel, threadSettings, threadSubmit } from "../app/thread-send";
import { newClientMessageId } from "../composer/client-ids";
import { Composer, type ComposerSend } from "../composer/Composer";
import { threadDraftKey } from "../composer/drafts";
import { withDraftBack } from "../composer/sent-drafts";
import { composerSendId, composerTurnId } from "../composer/turn-state";
import { Conversation } from "../conversation/Conversation";
import { ClassicLink, EmptyState } from "../shell/EmptyState";
import { harnessName } from "../sidebar/rows";
import { appTimeline } from "../socket/connection";
import { trebellStore, useTrebell, type TrebellState } from "../store/store";
import { t } from "../strings/strings";
import styles from "./Screen.module.css";

// A thread's screen (/next/thread/<thread id>): its conversation drawn from the app's store, which the app's socket fills through the
// timeline adapter (03-conversation), with the composer docked under it (LAYOUT-COMPOSER-01, 04-composer). The route's thread is the one
// the window shows: the adapter reads it as it shows, and again after a reconnect (WIRE-RESYNC-02). A send goes as one
// trebell/turn/submit under a new client id (WIRE-SUBMIT-01), with the thread's own model and access level (thread-send.ts); Stop cancels
// the send on its way or stops the running turn, and Force stop, Compact and the earlier turns go to the adapter too. A thread of another
// harness says which harness it runs on and that it opens in the classic UI, as it does in M1 (PRIN-NATIVE-01, LAYOUT-EMPTY-01), and the
// window shows no thread while it does, so nothing is read for it, nor for a Native thread left for it: one whose address the page loaded
// was shown before the window knew its harness, and is let go once it does.

const isRecord = (value: unknown): value is Readonly<Record<string, unknown>> => value !== null && typeof value === "object" && !Array.isArray(value);

/** The thread's harness, from its feed record or its own record; null until either is known. */
const harnessOf = (state: TrebellState, threadId: string): string | null => state.feed.records[threadId]?.harness ?? state.threads.byId[threadId]?.runtime ?? null;

/** Whether the thread is in a project, whose own folder its composer names: a General chat is not. */
function inProjectOf(state: TrebellState, threadId: string): boolean {
  const record = state.feed.records[threadId];
  if (record) return record.project !== null;
  const meta = state.threads.byId[threadId]?.providerMeta;
  return !(isRecord(meta) && meta["projectless"] === true);
}

export function ThreadScreen({ threadId }: { readonly threadId: string }) {
  const harness = useTrebell(state => harnessOf(state, threadId));
  const otherHarness = harness !== null && harness !== "native";
  // The window shows a thread whose harness it does not know yet, so that a Native thread opens at once. Once the list or the thread's
  // own record names another harness, the window shows no thread, as a row of another harness's thread has it do (app-source.ts): neither
  // that thread nor a Native thread Back or Forward left for it is read again by a reconnect or by its copy turning out of date.
  useEffect(() => {
    if (otherHarness) appTimeline()?.showThread(null);
  }, [otherHarness, threadId]);
  if (otherHarness) {
    const name = harnessName(harness);
    return (
      <section className={styles.screen} data-tb="harness.otherThread">
        <EmptyState kind="other-harness" body={t("harness.otherThread", { harness: "data" in name ? name.data : t(name.id) })} action={<ClassicLink>{t("action.backToClassic")}</ClassicLink>} />
      </section>
    );
  }
  return <NativeThread threadId={threadId} />;
}

function NativeThread({ threadId }: { readonly threadId: string }) {
  // The conversation's list draws only in the browser: a drawing outside it (the strings check) draws the composer alone.
  const [inBrowser, setInBrowser] = useState(false);
  useEffect(() => {
    setInBrowser(true);
    startAppComposer();
  }, []);
  // The route's thread is the one the window shows. A row of the sidebar opens it before the route changes (app-source.ts), so this opens
  // only a thread the window does not show yet: one the address named as the page loaded, or Back and Forward brought.
  useEffect(() => {
    const adapter = appTimeline();
    if (adapter && adapter.shownThread !== threadId) adapter.openThread(threadId);
  }, [threadId]);
  const models = useNativeModels();
  const inProject = useTrebell(state => inProjectOf(state, threadId));
  const session = appComposerSession();
  const draftKey = threadDraftKey(threadId);

  const send = (sent: ComposerSend): void => {
    const settings = threadSettings(trebellStore.getState(), threadId);
    const model = sendModel(models, settings.model);
    const params = threadSubmit(newClientMessageId(), { ...sent, threadId }, model?.id ?? settings.model, settings);
    if (appTimeline()?.submit(params, model?.label ?? null) === true) return;
    // A send the window could not make (the socket went down as it was pressed) is not lost: its draft is back as it was.
    session.drafts.update(sent.draftKey, held => withDraftBack(held, sent.draft, null));
  };
  // Stop stops the thread's running turn, or before the turn exists cancels the send on its way (CONV-STOP-01, WIRE-SUBMIT-03).
  const stop = (): void => {
    const adapter = appTimeline();
    const state = trebellStore.getState();
    const turnId = composerTurnId(state, threadId);
    if (turnId !== null) {
      adapter?.interrupt(threadId, turnId);
      return;
    }
    const sendId = composerSendId(state, threadId);
    if (sendId !== null) adapter?.cancelSend(sendId);
  };
  const compact = (): void => {
    appTimeline()?.compact(threadId);
  };
  // Configure opens LAYOUT-MODAL-01's Settings dialog, which comes with its own item; until then the note's reason says what to set.
  const configure = (): void => {};

  return (
    <section className={styles.thread} data-tb="thread" data-tb-thread-id={threadId}>
      {inBrowser && (
        <Conversation
          store={trebellStore}
          threadId={threadId}
          onForceStop={turnId => {
            appTimeline()?.forceStop(threadId, turnId);
          }}
          onReadEarlier={() => {
            appTimeline()?.readEarlier(threadId);
          }}
        />
      )}
      <Composer
        key={draftKey}
        session={session}
        store={trebellStore}
        draftKey={draftKey}
        threadId={threadId}
        place="docked"
        inProject={inProject}
        harness={t("harness.native")}
        models={models.state}
        switching={false}
        followUpMode="queue"
        onSend={send}
        onStop={stop}
        onCompact={compact}
        onConfigure={configure}
      />
    </section>
  );
}
