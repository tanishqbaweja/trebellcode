import { Suspense, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { useStore } from "zustand";
import { appComposerCommands, appComposerSession, startAppComposer } from "../app/app-composer";
import { appSavedPicks, panelAnimationMs, readAppSettings } from "../app/app-settings";
import { dockDraft } from "../app/draft-arrival";
import { draftProject, locationOf } from "../app/draft-project";
import { followDraftSend, restorePrevious, usePreviousDraft } from "../app/draft-send";
import { readHarnessChoices, startOf, useChoicesRead, useHarnessChoices } from "../app/harness-choices";
import { useSendsTo } from "../app/shown-harness";
import { useAccessLimits, useEffortLimits } from "../app/access-limits";
import { useHarnessModels } from "../app/harness-models";
import { lazyPart } from "../app/lazy-part";
import { useNativeComposer } from "../app/native-composer";
import { recordFolder, selectDraftTarget, type DraftRequest } from "../app/new-draft";
import { useProjectPicks } from "../app/project-picks";
import { isFolder, readProjects, useProjects, type Folder } from "../app/projects";
import { composerSubmit } from "../app/thread-send";
import { newClientMessageId } from "../composer/client-ids";
import { Composer, type ComposerSend, type ComposerStop } from "../composer/Composer";
import { EMPTY_DRAFT, NEW_DRAFT_KEY } from "../composer/drafts";
import { withDraftBack } from "../composer/sent-drafts";
import { composerSendId } from "../composer/turn-state";
import { pressOnce } from "../press/press-once";
import { currentRoute } from "../router/router";
import { openProvider, openSettings } from "../settings/open";
import { useLaneWidth } from "../shell/lane";
import { harnessWords } from "../sidebar/rows";
import { canSendNative, defaultStart, nativeSendBlock, setup } from "../socket/bootstrap";
import { appTimeline } from "../socket/connection";
import { trebellStore, useTrebell } from "../store/store";
import { t } from "../strings/strings";
import { HarnessPicker } from "./HarnessPicker";
import { ProjectPicker } from "./ProjectPicker";
import styles from "./Start.module.css";
import { relayOf } from "./thread-composer-parts";

// The conversation's rows come with the thread's own code, which a send needs next anyway.
const PendingStart = lazyPart(() => import("../conversation/PendingStart"));

/** A direct address may have no row. Join its record read or start one after the list answers, without opening any session. */
function useOrigin(request: DraftRequest) {
  const { target } = request;
  const id = target && typeof target === "object" && "openingThread" in target ? target.openingThread : undefined;
  const row = useTrebell(state => id ? state.feed.records[id] : undefined);
  const thread = useTrebell(state => id ? state.threads.byId[id] : undefined);
  const ready = useTrebell(state => !!id && (state.threadList.listed || state.threadList.failed) && state.connection.status === "ready");
  const [failure, setFailure] = useState<{ request: DraftRequest; reason: string }>();
  const error = failure?.request === request ? failure.reason : undefined;
  useLayoutEffect(() => {
    const folder = row ? row.project : recordFolder(thread);
    if (id && folder !== undefined) selectDraftTarget(request, folder);
  }, [id, row, thread, request]);
  useEffect(() => {
    if (!id || !ready || row || recordFolder(thread) !== undefined || error !== undefined) return;
    let active = true;
    appTimeline()?.readThreadRecord(id, reason => {
      if (active && recordFolder(trebellStore.getState().threads.byId[id]) === undefined) setFailure({ request, reason: reason ?? "" });
    });
    return () => { active = false; };
  }, [id, ready, row, thread, request, error]);
  return { error, retry: () => setFailure(undefined) };
}

/** The start screen owns only the destination. Drafts, attachments, picks, Stop and failures use the same page session as a thread. */
export default function StartScreen({ request }: { readonly request: DraftRequest }) {
  const start = useRef<HTMLElement>(null);
  const session = appComposerSession();
  const projects = useProjects();
  const width = useLaneWidth();
  const { target } = request;
  const project = useMemo(() => projects.state === "ready" && (target === null || isFolder(target)) ? draftProject(projects.projects, target) : undefined, [projects, target]);
  // The harness belongs to the draft, as its project does, and is one that is switched on there. Picking one changes neither the app's default
  // nor any other thread.
  const place = project ?? null;
  const choices = useHarnessChoices(place);
  const picked = useSyncExternalStore(listener => session.picks.subscribe(NEW_DRAFT_KEY, listener), () => session.picks.get(NEW_DRAFT_KEY).startIn);
  const active = useStore(setup, defaultStart);
  const [opening, setOpening] = useState(false);
  const scope = useProjectPicks(appSavedPicks, request, project, opening);
  const named = useSyncExternalStore(scope.saved.subscribe, () => scope.saved.get().newThread);
  const runsIn = startOf(choices, picked, named, session.picks.lastStart, active, useChoicesRead(place));
  const native = runsIn.harness === "native";
  const { models: nativeModels, native: side } = useNativeComposer(session, NEW_DRAFT_KEY, null, native, native, named?.provider ?? null);
  const harnessModels = useHarnessModels(runsIn.harness, runsIn.profile);
  useSendsTo(native ? null : runsIn.harness, !native && (harnessModels.state.state === "failed" || harnessModels.state.state === "empty"));
  const setupBlock = useStore(setup, nativeSendBlock);
  const sendId = useTrebell(state => composerSendId(state, null));
  // Trebell Native makes its thread at once. Another harness can take seconds: then the message and what the harness does show here
  // as the conversation will show them, in place of the choices that no longer apply.
  const [slow, setSlow] = useState<string | null>(null);
  useEffect(() => {
    if (sendId === null) return undefined;
    const timer = setTimeout(() => setSlow(sendId), 300);
    return () => clearTimeout(timer);
  }, [sendId]);
  const previous = usePreviousDraft(session.drafts);
  const origin = useOrigin(request);
  const [restored] = useState(() => request.number === 0 && session.drafts.get(NEW_DRAFT_KEY) !== EMPTY_DRAFT ? session.drafts.homeTarget : undefined);
  // Resolve the initial choice once. Text typed before the list answers must not inherit a previous draft's destination.
  useLayoutEffect(() => {
    if (target !== undefined) session.drafts.setHomeTarget(target);
    else if (restored !== undefined) selectDraftTarget(request, restored);
    else if (projects.state === "ready") selectDraftTarget(request, locationOf(projects.projects[0] ?? null));
    else session.drafts.setHomeTarget("choose");
  }, [target, restored, projects, request, session]);
  const limits = useAccessLimits(runsIn.harness, runsIn.profile, project?.path ?? null);
  const effortLimits = useEffortLimits(runsIn.harness, runsIn.profile, project?.path ?? null);
  const focus = (): void => start.current?.querySelector("textarea")?.focus({ preventScroll: true });
  useLayoutEffect(() => {
    if (!request.keepRowFocus && (request.number > 0 || document.activeElement === document.body)) focus();
  }, [request.number, request.keepRowFocus]);
  useEffect(() => {
    startAppComposer();
    void readAppSettings();
  }, []);

  const pick = (next: Folder | null): void => {
    if (project === undefined || project?.path !== next?.path || project?.environmentId !== next?.environmentId) session.picks.clear(NEW_DRAFT_KEY);
    selectDraftTarget(request, locationOf(next));
    focus();
  };
  const restore = (): void => {
    if (!previous || project === undefined) return;
    selectDraftTarget(request, restorePrevious(session, previous, locationOf(project)));
    focus();
  };
  // The model Settings names is for a draft that starts in the harness, the profile and the provider it names. No profile is the harness's own, which its list has first.
  const own = choices.find(({ harness }) => harness === runsIn.harness)?.profiles[0]?.id ?? null;
  const namedModel = named !== null && named.harness === runsIn.harness && (named.profile ?? own) === (runsIn.profile ?? own) && (!native || named.provider === null || named.provider === side.provider) ? named.model : null;
  const send = (sent: ComposerSend): void => {
    const id = newClientMessageId();
    const target = project && locationOf(project);
    if (target !== undefined && scope.saved.get().state !== "loading" && (!native || canSendNative(sent.picks.provider))) {
      const submit = composerSubmit(id, sent, target ? { project: target } : { general: true }, runsIn.harness, runsIn.profile);
      if (appTimeline()?.submit(submit, sent.picks.modelLabel)) {
        followDraftSend(trebellStore, session, id, target, threadId => {
          // A new draft on the same route has its own mounted screen. Neither it nor a thread opened since belongs to this send.
          if (start.current && currentRoute().name === "home") dockDraft(threadId, start.current, panelAnimationMs);
        });
        return;
      }
    }
    session.drafts.update(sent.draftKey, held => withDraftBack(held, sent.draft, { kind: "not-sent", lines: [{ id: "composer.notSent" }] }));
  };
  const stop = ({ release }: ComposerStop): void => {
    if (!sendId || !appTimeline()?.cancelSend(sendId, release)) release();
  };
  const error = projects.state === "failed" ? projects.reason : origin.error ?? scope.error;
  const retry = (): void => {
    focus();
    if (projects.state === "failed") void readProjects();
    else if (origin.error !== undefined) origin.retry();
    else scope.retry();
  };

  const lane = (
    <div className={styles.lane} data-tb="layout.lane" data-tb-width={width}>
      {projects.state === "ready" && (project !== undefined || origin.error !== undefined || target === "choose") && (
        <>
          {project !== undefined && <h1 className={styles.heading} data-tb="start.heading">{t(project ? "start.heading.project" : "start.heading.general")}</h1>}
          <div className={styles.where}>
            <ProjectPicker projects={projects.projects} selected={project} sending={sendId !== null} opening={opening} onOpening={setOpening} onPick={pick} />
            <HarnessPicker choices={choices} start={runsIn} sending={sendId !== null} onOpen={() => void readHarnessChoices(place)} onPick={next => { session.picks.pickStart(NEW_DRAFT_KEY, next); focus(); }} />
          </div>
          {previous && project !== undefined && !sendId && !opening && (
            <button className={styles.action} type="button" data-tb="start.restore" onClick={pressOnce(restore)}>{t("start.restore")}</button>
          )}
        </>
      )}
      {error !== undefined ? (
        <div role="alert" data-tb="start.projectsFailed">
          {t(projects.state !== "failed" && origin.error !== undefined ? "composer.off.openFailed" : "projects.failed")} <span data-tb-data="">{error}</span>{" "}
          <button className={styles.action} type="button" data-tb="start.projectsRetry" onClick={pressOnce(retry)}>{t("action.retry")}</button>
        </div>
      ) : ((project === undefined && target !== "choose") || scope.waiting) && <div role="status" data-tb="start.projectsLoading">{t("projects.loading")}</div>}
    </div>
  );
  return (
    <section ref={start} className={styles.home} data-tb="home">
      <div className={styles.start} data-tb="start">
        {sendId !== null && slow === sendId ? <Suspense fallback={lane}><div role="status" data-tb="start.sending"><PendingStart sendId={sendId} /></div></Suspense> : lane}
        <Composer
          session={session}
          store={trebellStore}
          draftKey={NEW_DRAFT_KEY}
          threadId={null}
          place="centred"
          inProject={project != null}
          project={project ?? null}
          commands={appComposerCommands}
          harness={harnessWords(runsIn.harness)}
          relay={relayOf(runsIn.harness)}
          limits={limits}
          effortLimits={effortLimits}
          models={native ? nativeModels : harnessModels}
          native={native ? side : undefined}
          saved={scope.saved}
          namedModel={namedModel}
          setupBlock={native ? setupBlock : null}
          followUpMode="queue"
          onSend={send}
          onStop={stop}
          onConfigure={() => { if (native) openProvider(side.provider); else openSettings(`harnesses.${runsIn.harness}`); }}
        />
      </div>
    </section>
  );
}
