import { useEffect, useLayoutEffect, useState } from "react";
import { useStore } from "zustand";
import { appComposerCommands, appComposerSession, startAppComposer } from "../app/app-composer";
import { appSavedPicks, readAppSettings } from "../app/app-settings";
import { recordFolder } from "../app/new-draft";
import { threadSubmit } from "../app/thread-send";
import { Composer, type ComposerSend, type ComposerStop } from "../composer/Composer";
import { LOADING_MODELS, nativeModelsOf } from "../composer/catalog";
import { newClientMessageId } from "../composer/client-ids";
import { threadDraftKey } from "../composer/drafts";
import { withDraftBack } from "../composer/sent-drafts";
import { composerSendId, composerTurnId } from "../composer/turn-state";
import { pressOnce } from "../press/press-once";
import { ClassicLink } from "../shell/EmptyState";
import { openSettings } from "../sidebar/actions";
import { setup } from "../socket/bootstrap";
import { appTimeline } from "../socket/connection";
import { trebellStore, useTrebell, type TrebellState } from "../store/store";
import { t } from "../strings/strings";
import styles from "./Screen.module.css";

const fields = (value: unknown): Record<string, unknown> => value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {};
type Selection = ReturnType<typeof setup.getState>;

// A matching name in a model list is not a profile. Keep the viewer passive when the feed, record or latest
// selection disagree. Only a current view can authorize a new press; a previously sent draft stays its own.
function matches(state: TrebellState, id: string, selection: Selection): boolean {
  const { connection, threads, feed, sync } = state;
  const record = threads.byId[id], listed = feed.records[id];
  if (selection.harness !== "cursor" || !selection.instanceId || selection.environmentId !== null || !selection.pickProvider || !selection.ready || selection.switching ||
      connection.status !== "ready" || !connection.relaySubmit.includes("cursor") || !connection.relayThreads.includes("cursor") ||
      sync.holdingFrames || sync.byThread[id] !== "current" || sync.openFailures?.[id] !== undefined ||
      record?.runtime !== "cursor" || !record.cwd || record.archived || listed?.archived || (listed && listed.harness !== "cursor")) return false;
  const meta = fields(record.providerMeta);
  const instance = fields(record).runtimeInstanceId ?? meta.runtimeInstanceId;
  if (instance !== selection.instanceId || (meta.runtimeInstanceId ?? instance) !== instance ||
      (listed?.runtimeInstanceId ?? instance) !== instance || meta.environmentId !== null || fields(fields(record).recovery).pending === true) return false;
  if (listed?.project && (listed.project.environmentId !== selection.environmentId || listed.project.path !== record.cwd)) return false;
  return true;
}

function idle(state: TrebellState, id: string): boolean {
  return state.threads.byId[id]?.status.type === "idle" && (state.feed.records[id]?.run ?? "idle") === "idle" &&
    composerTurnId(state, id) === null && composerSendId(state, id) === null;
}

export function RelayReply({ threadId, owner }: { readonly threadId: string; readonly owner: string }) {
  const selection = useStore(setup);
  const enabled = useTrebell(state => matches(state, threadId, selection));
  const available = useTrebell(state => idle(state, threadId));
  // A replacement socket or a different profile must not reopen a composer on its own. A focus check can
  // leave it mounted with the same draft and the Send button off until the check answers.
  if (enabled) return <ReplyChoice key={JSON.stringify([selection.instanceId, selection.environmentId, selection.pickProvider])}
    threadId={threadId} owner={owner} available={available} selection={selection} />;
  return <ViewerBar owner={owner} />;
}

function ViewerBar({ owner, reply }: { owner: string; reply?: () => void }) {
  return <div className={styles.viewer} data-tb="harness.relayThread">
    <span>{owner}</span>
    {reply && <span className={styles.actions}><button type="button" data-tb="harness.reply" onClick={pressOnce(reply)}>{t("harness.reply", { harness: owner })}</button></span>}
    <ClassicLink>{t("action.backToClassic")}</ClassicLink>
  </div>;
}

function ReplyChoice({ threadId, owner, available, selection }: { threadId: string; owner: string; available: boolean; selection: Selection }) {
  const [open, setOpen] = useState(false);
  const reply = () => {
    const state = trebellStore.getState(), current = setup.getState();
    if (current.refresh !== "current" || !matches(state, threadId, current) || !idle(state, threadId)) return;
    startAppComposer();
    void readAppSettings();
    setOpen(true);
  };
  if (!open) return <ViewerBar owner={owner} reply={available && selection.refresh === "current" ? reply : undefined} />;
  return <CursorComposer threadId={threadId} selection={selection} />;
}

function CursorComposer({ threadId, selection }: { threadId: string; selection: Selection }) {
  const thread = useTrebell(state => state.threads.byId[threadId]);
  const project = recordFolder(thread);
  const [models, setModels] = useState(LOADING_MODELS);
  const [plan, setPlan] = useState(() => fields(fields(fields(thread).settings).collaborationMode).mode === "plan");
  const session = appComposerSession();
  useLayoutEffect(() => {
    if (!document.querySelector("[data-tb-layer]")) document.querySelector<HTMLTextAreaElement>('[data-tb="composer.input"]')?.focus({ preventScroll: true });
  }, []);
  useEffect(() => {
    // Read the selected profile's catalog after Reply. A speculative Native catalog cannot supply this list.
    if (selection.refresh !== "current") return;
    const controller = new AbortController();
    const from = (data: unknown, ok: boolean) => nativeModelsOf(data, ok, { runtime: "cursor", provider: selection.pickProvider });
    setModels(LOADING_MODELS);
    const scope = { agentRuntime: "cursor", agentRuntimeInstanceId: selection.instanceId, environmentId: null, provider: selection.pickProvider };
    void fetch(`/api/models?replyTo=${encodeURIComponent(JSON.stringify(scope))}`, { signal: controller.signal, cache: "no-store" })
      .then(async response => from(await response.json(), response.ok))
      .catch(() => from(null, false))
      .then(result => { if (!controller.signal.aborted) setModels(result); });
    return () => controller.abort();
  }, [selection.refresh, selection.instanceId, selection.pickProvider]);

  // A refresh blocks a new message, not a Stop already bound to a live turn on this socket.
  const current = (state: TrebellState) => {
    const live = setup.getState();
    return live.instanceId === selection.instanceId && live.pickProvider === selection.pickProvider &&
      live.environmentId === selection.environmentId && matches(state, threadId, live) && appTimeline()?.shownThread === threadId;
  };
  const send = (sent: ComposerSend) => {
    const state = trebellStore.getState();
    if (setup.getState().refresh === "current" && current(state) && idle(state, threadId) && sent.threadId === threadId && sent.followUp === null &&
        models.models.some(model => model.id === sent.picks.model) &&
        appTimeline()?.submit(threadSubmit(newClientMessageId(), { ...sent, threadId }, { plan }), sent.picks.modelLabel)) return;
    session.drafts.update(sent.draftKey, held => withDraftBack(held, sent.draft, null));
  };
  const stop = ({ release }: ComposerStop) => {
    const state = trebellStore.getState(), adapter = appTimeline();
    if (!adapter || !current(state)) return release();
    const turn = composerTurnId(state, threadId), pending = composerSendId(state, threadId);
    if (!(turn ? adapter.interrupt(threadId, turn, release) : pending && adapter.cancelSend(pending, release))) release();
  };
  return <Composer session={session} store={trebellStore} draftKey={threadDraftKey(threadId)} threadId={threadId} place="docked"
    inProject={!!project} project={project} commands={appComposerCommands} harness={t("harness.cursor")} relay={{ runtime: "cursor", plan, setPlan }}
    models={models} saved={appSavedPicks} switching={selection.switching} followUpMode="queue"
    setupBlock={selection.refresh === "current" ? null : selection.refresh === "failed" ? "unconfirmed" : "checking"}
    onSend={send} onStop={stop} onConfigure={openSettings} />;
}
