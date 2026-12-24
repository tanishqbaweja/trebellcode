import { CaretDownIcon } from "@phosphor-icons/react/dist/csr/CaretDown";
import { useState } from "react";
import { useHarnessChoices } from "../app/harness-choices";
import type { Folder } from "../app/projects";
import type { ComposerSession } from "../composer/session";
import { Picker } from "../composer/Picker";
import styles from "../composer/Picker.module.css";
import type { ComposerRuntime } from "../composer/saved-picks";
import { composerTurn } from "../composer/turn-state";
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
 * checks the picked one before it switches, so a refusal leaves the thread and the draft as they were, with the reason.
 */
export function ThreadProfile({ threadId, harness, profile, project, session, draftKey }: Props) {
  const [open, setOpen] = useState(false);
  const [switching, setSwitching] = useState(false);
  const running = useTrebell(state => composerTurn(state, threadId) !== "none");
  const profiles = useHarnessChoices(project).find(item => item.harness === harness)?.profiles ?? [];
  const own = profiles.find(item => item.id === profile) ?? (profile === null ? profiles[0] : undefined);
  if (!own?.continues?.length) return null;
  const pick = async (id: string): Promise<void> => {
    if (id === own.id) return;
    setSwitching(true);
    session.drafts.update(draftKey, draft => draft.note?.kind === "command" ? { ...draft, note: null } : draft);
    try {
      await appTimeline()?.switchProfile(threadId, id);
    } catch (error) {
      session.drafts.update(draftKey, draft => ({ ...draft, note: { kind: "command", lines: [{ id: "composer.profile.failed", values: { profile: profiles.find(item => item.id === id)?.name ?? id }, reason: error instanceof Error ? error.message : undefined }] } }));
    } finally {
      setSwitching(false);
    }
  };
  return (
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
  );
}
