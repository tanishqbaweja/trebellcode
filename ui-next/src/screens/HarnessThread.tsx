import { useCallback, useEffect, useMemo, useState } from "react";
import { appComposerCommands, appComposerSession, startAppComposer } from "../app/app-composer";
import { appSavedPicks, readAppSettings } from "../app/app-settings";
import { useAccessLimits, useEffortLimits } from "../app/access-limits";
import { useHarnessModels } from "../app/harness-models";
import { recordFolder } from "../app/new-draft";
import { useSendsTo } from "../app/shown-harness";
import { withSessionLists } from "../composer/catalog";
import { threadDraftKey } from "../composer/drafts";
import type { ComposerRuntime } from "../composer/saved-picks";
import type { ThreadLevels } from "../composer/Composer";
import { ThreadComposer } from "../composer/ThreadComposer";
import { composerTurn } from "../composer/turn-state";
import { Conversation } from "../conversation/Conversation";
import { openSettings } from "../settings/open";
import { setup } from "../socket/bootstrap";
import { appTimeline } from "../socket/connection";
import { trebellStore, useTrebell, type TrebellState } from "../store/store";
import styles from "./Screen.module.css";
import { ThreadProfile } from "./ThreadProfile";
import { canCompact, relayOf, threadActions, useComposerFocus } from "./thread-composer-parts";

const record = (value: unknown): Record<string, unknown> => (value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {});
const metaOf = (state: TrebellState, threadId: string) => record(state.threads.byId[threadId]?.providerMeta);

/**
 * Whether this window can send to a thread of another harness: the server granted that harness to this socket, and the thread is on this
 * computer and not archived. One that never recorded where it works is where the app works now, as the classic UI reads it.
 */
export function takesMessages(state: TrebellState, threadId: string, harness: string): boolean {
  const thread = state.threads.byId[threadId], listed = state.feed.records[threadId];
  if (!state.connection.harnessSends.includes(harness) || thread?.archived || listed?.archived) return false;
  return !worksElsewhere(state, threadId);
}

/** A thread in another environment opens for reading only, until the new UI can send there. */
export function worksElsewhere(state: TrebellState, threadId: string): boolean {
  const thread = state.threads.byId[threadId];
  if (!thread) return (state.feed.records[threadId]?.project?.environmentId ?? null) !== null;
  const where = metaOf(state, threadId)["environmentId"];
  return (where === undefined ? setup.getState().environmentId ?? null : where) !== null;
}

/** The profile the thread keeps, from its record or its row; null for one that names none, undefined until either is read. */
const profileOf = (state: TrebellState, threadId: string): string | null | undefined => {
  const thread = state.threads.byId[threadId], listed = state.feed.records[threadId];
  if (!thread && !listed) return undefined;
  const profile = thread?.runtimeInstanceId ?? metaOf(state, threadId)["runtimeInstanceId"] ?? listed?.runtimeInstanceId;
  return typeof profile === "string" && profile ? profile : null;
};

/**
 * A thread of another harness than Trebell Native (COMPOSER-HARNESS-01): the same conversation and composer as a Native one, in the
 * thread's own harness and profile, whichever harness the app has active. Opening it starts nothing; its next message does.
 */
export function HarnessThread({ threadId, harness, name }: { readonly threadId: string; readonly harness: ComposerRuntime; readonly name: string }) {
  // The conversation's list draws only in the browser, as a Native thread's does.
  const [inBrowser, setInBrowser] = useState(false);
  useEffect(() => {
    setInBrowser(true);
    startAppComposer();
    void readAppSettings();
  }, []);
  useComposerFocus(threadId);
  const profile = useTrebell(state => profileOf(state, threadId));
  const listed = useHarnessModels(harness, profile);
  useSendsTo(harness, listed.state.state === "failed" || listed.state.state === "empty");
  const said = useTrebell(state => state.threads.byId[threadId]?.providerMeta);
  const models = useMemo(() => withSessionLists(listed, said), [listed, said]);
  const record = useTrebell(state => state.threads.byId[threadId]);
  const project = recordFolder(record);
  const limits = useAccessLimits(harness, record ? profile : undefined, project?.path ?? null);
  const effortLimits = useEffortLimits(harness, record ? profile : undefined, project?.path ?? null);
  const session = appComposerSession();
  const draftKey = threadDraftKey(threadId);
  const { send, stop, compact, carryOn } = threadActions(threadId, session, harness);
  const compose = useCallback((words: string) => threadActions(threadId, session, harness).compose(words), [threadId, session, harness]);
  const codex = harness === "codex";
  const commands = useMemo(() => codex
    ? { ...appComposerCommands, feedback: async (reason: string) => { await appTimeline()?.sendFeedback(threadId, reason); } }
    : appComposerCommands, [codex, threadId]);
  // A pick made while Codex or Claude Code works says whether the turn that runs takes it or the next message does. Claude Code can go on at
  // the old level until the next message.
  const levelsPicked = useCallback((levels: ThreadLevels) => {
    const working = composerTurn(trebellStore.getState(), threadId) !== "none", timeline = appTimeline();
    void (codex ? timeline?.keepLevels(threadId, levels) : working ? timeline?.goOnWith(threadId, levels) : undefined)?.then(taken => {
      if (working) session.drafts.update(draftKey, draft => ({ ...draft, note: { kind: "command", lines: [!taken ? { id: "composer.levels.next" } : { id: codex || levels.model ? "composer.levels.now" : "composer.levels.soon", values: { harness: name } }] } }));
    });
  }, [codex, name, threadId, session, draftKey]);
  return (
    <section className={styles.thread} data-tb="thread" data-tb-thread-id={threadId}>
      {inBrowser && (
        <Conversation
          store={trebellStore}
          threadId={threadId}
          onRetryOpen={id => { appTimeline()?.showThread(id); }}
          onForceStop={turnId => { appTimeline()?.forceStop(threadId, turnId); }}
          onCompose={compose}
          onReadEarlier={() => { appTimeline()?.readEarlier(threadId); }}
        />
      )}
      <ThreadComposer
        key={draftKey}
        session={session}
        store={trebellStore}
        draftKey={draftKey}
        threadId={threadId}
        place="docked"
        inProject={!!project}
        project={project}
        commands={commands}
        harness={name}
        relay={relayOf(harness)}
        limits={limits}
        effortLimits={effortLimits}
        {...(codex || harness === "claude" ? { onLevels: levelsPicked } : {})}
        pickers={<ThreadProfile threadId={threadId} harness={harness} profile={profile ?? null} project={project ?? null} session={session} draftKey={draftKey} />}
        models={models}
        saved={appSavedPicks}
        followUpMode="queue"
        onSend={send}
        onStop={stop}
        onContinue={carryOn}
        onCompact={canCompact(harness) ? compact : null}
        onConfigure={() => openSettings(`harnesses.${harness}`)}
        onReadThread={id => { appTimeline()?.showThread(id); }}
      />
    </section>
  );
}
