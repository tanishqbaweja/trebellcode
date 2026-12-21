import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useStore } from "zustand";
import { appComposerCommands, appComposerSession, startAppComposer } from "../app/app-composer";
import { appSavedPicks, panelAnimationMs, readAppSettings } from "../app/app-settings";
import { dockDraft } from "../app/draft-arrival";
import { draftProject, locationOf } from "../app/draft-project";
import { followDraftSend, restorePrevious, usePreviousDraft } from "../app/draft-send";
import { useNativeModels } from "../app/native-models";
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
import { openSettings } from "../sidebar/actions";
import { canSendNative, nativeSendBlock, setup } from "../socket/bootstrap";
import { appTimeline } from "../socket/connection";
import { trebellStore, useTrebell } from "../store/store";
import { t } from "../strings/strings";
import { ProjectPicker } from "./ProjectPicker";
import styles from "./Start.module.css";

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
  const models = useNativeModels(NEW_DRAFT_KEY);
  const switching = useStore(setup, state => state.switching);
  const setupBlock = useStore(setup, nativeSendBlock);
  const projects = useProjects();
  const sendId = useTrebell(state => composerSendId(state, null));
  const previous = usePreviousDraft(session.drafts);
  const [opening, setOpening] = useState(false);
  const origin = useOrigin(request);
  const { target } = request;
  const [restored] = useState(() => request.number === 0 && session.drafts.get(NEW_DRAFT_KEY) !== EMPTY_DRAFT ? session.drafts.homeTarget : undefined);
  // Resolve the initial choice once. Text typed before the list answers must not inherit a previous draft's destination.
  useLayoutEffect(() => {
    if (target !== undefined) session.drafts.setHomeTarget(target);
    else if (restored !== undefined) selectDraftTarget(request, restored);
    else if (projects.state === "ready") selectDraftTarget(request, locationOf(projects.projects[0] ?? null));
    else session.drafts.setHomeTarget("choose");
  }, [target, restored, projects, request, session]);
  const project = useMemo(() => projects.state === "ready" && (target === null || isFolder(target)) ? draftProject(projects.projects, target) : undefined, [projects, target]);
  const scope = useProjectPicks(appSavedPicks, request, project, opening);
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
  const send = (sent: ComposerSend): void => {
    const id = newClientMessageId();
    const target = project && locationOf(project);
    if (target !== undefined && scope.saved.get().state !== "loading" && canSendNative(sent.picks.provider)) {
      const submit = composerSubmit(id, sent, target ? { project: target } : { general: true });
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

  return (
    <section ref={start} className={styles.home} data-tb="home">
      <div className={styles.start} data-tb="start">
        <div className={styles.lane} data-tb="layout.lane" data-tb-width="reading">
          {projects.state === "ready" && (project !== undefined || origin.error !== undefined || target === "choose") && (
            <>
              {project !== undefined && <h1 className={styles.heading} data-tb="start.heading">{t(project ? "start.heading.project" : "start.heading.general")}</h1>}
              <ProjectPicker projects={projects.projects} selected={project} sending={sendId !== null} opening={opening} onOpening={setOpening} onPick={pick} />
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
        <Composer
          session={session}
          store={trebellStore}
          draftKey={NEW_DRAFT_KEY}
          threadId={null}
          place="centred"
          inProject={project != null}
          project={project ?? null}
          commands={appComposerCommands}
          harness={t("harness.native")}
          models={models}
          saved={scope.saved}
          switching={switching}
          setupBlock={setupBlock}
          followUpMode="queue"
          onSend={send}
          onStop={stop}
          onConfigure={openSettings}
        />
      </div>
    </section>
  );
}
