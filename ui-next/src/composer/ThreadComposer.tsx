import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useStore } from "zustand";
import { pressOnce } from "../press/press-once";
import { appTimeline } from "../socket/connection";
import { PlanStrip } from "../conversation/Plan";
import { useTrebell } from "../store/store";
import { t } from "../strings/strings";
import { Composer, type ComposerProps } from "./Composer";
import { queueFor, type NativeQueue } from "./native-queue";
import { Picker } from "./Picker";
import { queuedDraft, type QueuedMessage } from "./queue-input";
import { agentCommandIn } from "./slash";
import { bindSendNow } from "./turn-commands";
import { composerTurn } from "./turn-state";
import styles from "./Queue.module.css";

/** ThreadScreen keys this by thread. The normal composer keeps its session throughout an edit, including any uploads still coming in. */
export function ThreadComposer(props: ComposerProps & { readonly threadId: string }) {
  const { threadId, session } = props;
  const [queue] = useState(() => queueFor(threadId, session));
  const { items, busy, sending, readError, note, edit, ready } = useStore(queue.view);
  const current = useTrebell(state => state.connection.status === "ready" && !state.sync.holdingFrames && state.sync.byThread[threadId] === "current" &&
    state.connection.features.includes("submit") && (state.feed.records[threadId]?.harness === "native" || !!props.relay || composerTurn(state, threadId) !== "none"));
  const environment = props.project?.environmentId ?? null;
  const stopping = useTrebell(state => composerTurn(state, threadId) === "stopping");
  // The list names a claimed row, even if another window chose a later one. The feed can arrive before that list.
  const claimed = items.find(item => item.starting);
  const starting = useTrebell(state => state.feed.records[threadId]?.run === "starting" && composerTurn(state, threadId) === "none");
  // Nothing starts by itself behind a turn that did not complete, or a message the server could not start.
  const waiting = useTrebell(state => {
    const key = state.turns.byThread[threadId]?.at(-1);
    const status = key && state.turns.byKey[key]?.status;
    return status === "cancelled" || status === "failed" || (status === "completed" && items.some(item => item.notStarted && !item.starting));
  });
  useEffect(() => {
    const adapter = appTimeline();
    return current && adapter ? queue.watch(adapter, environment) : undefined;
  }, [current, queue, environment]);
  const running = useTrebell(state => composerTurn(state, threadId) !== "none");
  // Why a queued message cannot go into the running turn: its harness takes none in, or it is a command, which runs as a turn of its own.
  const alone = (item: QueuedMessage): string | null => {
    if (!running || !props.relay) return null;
    if (!props.relay.steers) return t("queue.sendNow.off", { harness: props.harness });
    const command = agentCommandIn(queuedDraft(item).text, { plans: props.relay.plans, listed: props.models.commands ?? [] });
    return command === null ? null : t("queue.sendNow.command", { command: `/${command}` });
  };
  const off = !current || !ready || !!busy || !!claimed || starting || !!props.setupBlock;
  const first = items[0];
  const firstJoins = first !== undefined && alone(first) === null;
  useLayoutEffect(() => {
    if (!first) return undefined;
    return bindSendNow(threadId, () => { if (!off && !stopping && firstJoins) queue.sendNow(first); });
  }, [threadId, first, queue, off, stopping, firstJoins]);
  // Send now and Remove take their own message out of the list. The keyboard goes on to the same button of the next one, or of the one
  // before, and to the text box once none is left, unless the person has put it elsewhere meanwhile (KEYS-RETURN-01).
  const pressed = useRef<{ readonly id: string; readonly at: number; readonly hook: string } | null>(null);
  const list = useRef<HTMLOListElement>(null);
  useLayoutEffect(() => {
    const was = pressed.current;
    if (!was || !ready || items.some(item => item.id === was.id)) return;
    pressed.current = null;
    if (document.activeElement !== document.body || document.querySelector("[data-tb-layer]")) return;
    const row = list.current?.children[Math.min(was.at, items.length - 1)];
    for (const next of [row?.querySelector<HTMLElement>(`[data-tb="${was.hook}"]`), document.querySelector<HTMLElement>('[data-tb="composer.input"]')]) {
      next?.focus({ preventScroll: true });
      if (next && document.activeElement === next) return;
    }
  }, [items, ready]);
  const previous = useRef(edit?.session);
  useLayoutEffect(() => {
    if (previous.current === edit?.session) return;
    previous.current = edit?.session;
    if (document.activeElement === document.body && !document.querySelector("[data-tb-layer]")) {
      document.querySelector<HTMLTextAreaElement>('[data-tb="composer.input"]')?.focus({ preventScroll: true });
    }
  }, [edit]);
  const changed = queue.changed();
  return (
    <>
      <PlanStrip threadId={threadId} />
      {(items.length > 0 || note || changed || readError) && (
        <div className={styles.queue} data-tb="queue" data-tb-state={waiting ? "waiting" : "following"}>
          {waiting && items.length > 0 && <p>{t("queue.waiting")}</p>}
          {items.length > 0 && (
            <ol ref={list} aria-label={t("queue.label")}>
              {items.map((item, at) => {
                const editing = item.id === edit?.original.id;
                const onWay = (sending && busy === item.id) || (claimed ? claimed === item : starting && !waiting && at === 0);
                const draft = queuedDraft(item), why = alone(item);
                return (
                  <li key={item.id} data-tb="queue.item" data-tb-queue-id={item.id} data-tb-state={onWay ? "sending" : editing ? "editing" : "waiting"}>
                    <span className={styles.text} data-tb-data="" title={draft.text} dir="auto">{draft.text}</span>
                    {draft.attachments.length > 0 && <span>{t("queue.files", { count: draft.attachments.length })}</span>}
                    <button type="button" disabled={off || editing || stopping || (!draft.text.trim() && !draft.attachments.length)}
                      aria-disabled={why === null ? undefined : true} title={why ?? undefined}
                      data-tb="queue.sendNow" onClick={pressOnce(() => {
                        if (why !== null) return;
                        pressed.current = { id: item.id, at, hook: "queue.sendNow" };
                        queue.sendNow(item);
                      })}>
                      {t(onWay ? "queue.sending" : "queue.sendNow")}
                    </button>
                    <button type="button" disabled={off || !!edit} data-tb="queue.edit" onClick={pressOnce(() => queue.edit(item))}>{t("queue.edit")}</button>
                    <button type="button" disabled={off || editing} data-tb="queue.remove" onClick={pressOnce(() => { pressed.current = { id: item.id, at, hook: "queue.remove" }; queue.remove(item); })}>{t("queue.remove")}</button>
                    {items.length > 1 && <Move queue={queue} item={item} up={at > 0} down={at < items.length - 1} off={off || editing} />}
                    {item.notStarted && !onWay && <p className={styles.why} data-tb="queue.notSent">{t("queue.notSent")} <span data-tb-data="" dir="auto">{item.notStarted}</span></p>}
                  </li>
                );
              })}
            </ol>
          )}
          {readError && <p role="alert">{t("queue.readFailed")} <span data-tb-data="">{readError}</span>{" "}
            <button type="button" disabled={!current} onClick={pressOnce(() => void queue.refresh())}>{t("action.retry")}</button>
          </p>}
          {changed && <p role="status">{t("queue.changed")}</p>}
          {note && <p role="status" data-tb="composer.note" data-tb-kind="queue"><span data-tb-data="">{note}</span></p>}
        </div>
      )}
      <Composer key={edit ? "editing" : "draft"} {...props} editing={edit ? {
        session: edit.session, busy: !!busy, ready: !off, changed,
        save: draft => queue.save(draft), cancel: () => queue.cancel(),
      } : undefined} />
    </>
  );
}

function Move({ queue, item, up, down, off }: { queue: NativeQueue; item: QueuedMessage; up: boolean; down: boolean; off: boolean }) {
  const [open, setOpen] = useState(false);
  return (
    <Picker hook="queue.menu" listName={t("queue.move")} open={open} onOpen={setOpen} off={off ? t("queue.move") : null}
      options={[
        ...(up ? [{ value: "up", checked: false, hook: "queue.up", children: t("queue.up") }] : []),
        ...(down ? [{ value: "down", checked: false, hook: "queue.down", children: t("queue.down") }] : []),
      ]}
      onPick={value => { if (!off) queue.move(item, value === "up" ? -1 : 1); return false; }}
    >{t("queue.move")}</Picker>
  );
}
