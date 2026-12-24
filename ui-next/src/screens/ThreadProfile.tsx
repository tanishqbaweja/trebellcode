import { CaretDownIcon } from "@phosphor-icons/react/dist/csr/CaretDown";
import { useId, useLayoutEffect, useRef, useState } from "react";
import { useHarnessChoices } from "../app/harness-choices";
import type { Folder } from "../app/projects";
import type { ComposerSession } from "../composer/session";
import { Picker } from "../composer/Picker";
import menu from "../composer/Menu.module.css";
import styles from "../composer/Picker.module.css";
import type { ComposerRuntime } from "../composer/saved-picks";
import { composerTurn } from "../composer/turn-state";
import { pressOnce } from "../press/press-once";
import { appTimeline } from "../socket/connection";
import { useTrebell } from "../store/store";
import { t } from "../strings/strings";

interface Props {
  readonly threadId: string;
  readonly harness: ComposerRuntime;
  /** The profile the thread keeps; null for its harness's own. */
  readonly profile: string | null;
  /** The thread's project, which can have harnesses switched on that no other has. */
  readonly project: Folder | null;
  readonly session: ComposerSession;
  readonly draftKey: string;
}

/**
 * The account a thread goes on with (COMPOSER-HARNESS-03), shown only where another profile of its harness can take it over. The server
 * checks the picked one before it switches, so a refusal leaves the thread and the draft as they were, with the reason. What the harness
 * still does in the background would end with the switch, so the person is asked first.
 */
export function ThreadProfile({ threadId, harness, profile, project, session, draftKey }: Props) {
  const [open, setOpen] = useState(false);
  const [switching, setSwitching] = useState(false);
  const [asked, setAsked] = useState<{ readonly id: string; readonly work: readonly string[] } | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const question = useId();
  useLayoutEffect(() => { if (asked) dialog.current?.showModal(); }, [asked]);
  const running = useTrebell(state => composerTurn(state, threadId) !== "none");
  const profiles = useHarnessChoices(project).find(item => item.harness === harness)?.profiles ?? [];
  const own = profiles.find(item => item.id === profile) ?? (profile === null ? profiles[0] : undefined);
  if (!own?.continues?.length) return null;
  const nameOf = (id: string): string => profiles.find(item => item.id === id)?.name ?? id;
  const pick = async (id: string, endWork = false): Promise<void> => {
    if (id === own.id) return;
    setAsked(null);
    setSwitching(true);
    session.drafts.update(draftKey, draft => draft.note?.kind === "command" ? { ...draft, note: null } : draft);
    try {
      const work = await appTimeline()?.switchProfile(threadId, id, endWork);
      if (work) setAsked({ id, work });
    } catch (error) {
      session.drafts.update(draftKey, draft => ({ ...draft, note: { kind: "command", lines: [{ id: "composer.profile.failed", values: { profile: nameOf(id) }, reason: error instanceof Error ? error.message : undefined }] } }));
    } finally {
      setSwitching(false);
    }
  };
  return (<>
    {asked && (
      <dialog ref={dialog} className={menu.dialog} aria-labelledby={question} data-tb="dialog.endsWork" data-tb-layer="dialog"
        onClose={() => setAsked(null)} onKeyDown={event => { event.stopPropagation(); }}>
        <p id={question} data-tb-data="">{t("composer.profile.endsWork", { count: asked.work.length, work: asked.work.join(", "), profile: nameOf(asked.id) })}</p>
        <div className={menu.actions}>
          <button type="button" data-tb="dialog.cancel" onClick={pressOnce(() => dialog.current?.close())}>{t("composer.profile.keepWork", { count: asked.work.length })}</button>
          <button type="button" data-tb="dialog.confirm" onClick={pressOnce(() => { void pick(asked.id, true); })}>{t("composer.profile.endWork", { count: asked.work.length })}</button>
        </div>
      </dialog>
    )}
    <Picker hook="composer.profile" data={{ "data-tb-profile": own.id }} listName={t("composer.profile")} open={open} onOpen={setOpen}
      off={running ? t("composer.profile.running") : switching ? t("composer.profile.switching") : null}
      options={profiles.filter(item => item === own || own.continues?.includes(item.id)).map(item => ({
        value: item.id, checked: item === own, data: { "data-tb-profile": item.id }, children: <span data-tb-data="">{item.name}</span>,
      }))}
      onPick={id => { void pick(id); return false; }}>
      <span className={styles.hidden}>{t("composer.profile")} </span>
      <span className={styles.value} data-tb-data="">{own.name}</span>
      <CaretDownIcon className={styles.caret} aria-hidden="true" />
    </Picker>
  </>);
}
