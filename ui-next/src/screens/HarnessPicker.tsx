import { CaretDownIcon } from "@phosphor-icons/react/dist/csr/CaretDown";
import { useState } from "react";
import type { HarnessChoice } from "../app/harness-choices";
import type { StartIn } from "../composer/picks";
import { Picker, type PickerOption } from "../composer/Picker";
import { harnessWords } from "../sidebar/rows";
import { t } from "../strings/strings";
import styles from "./Start.module.css";

interface Start {
  readonly harness: StartIn["harness"];
  readonly profile: HarnessChoice["profiles"][number] | null;
  readonly checked: boolean;
}
interface Props {
  readonly choices: readonly HarnessChoice[];
  readonly start: StartIn;
  readonly sending: boolean;
  /** The list opens: it is read again, so a profile added in the classic UI stands in it. */
  readonly onOpen: () => void;
  readonly onPick: (start: StartIn) => void;
}

/** The harness a new thread runs in, beside its project. A harness with several profiles has an option for each, named under it. */
export function HarnessPicker({ choices, start, sending, onOpen, onPick }: Props) {
  const [open, setOpen] = useState(false);
  // The server lists the profile a harness runs in by itself first, so no profile picked is that one.
  const starts = choices.flatMap(({ harness, profiles }): Start[] => profiles.length > 1
    ? profiles.map(profile => ({ harness, profile, checked: start.harness === harness && (start.profile ?? profiles[0]?.id) === profile.id }))
    : [{ harness, profile: null, checked: start.harness === harness }]);
  const options: PickerOption[] = starts.map(({ harness, profile, checked }, at) => ({
    value: String(at), checked, hook: "start.harness", data: { "data-tb-harness": harness, ...(profile ? { "data-tb-profile": profile.id } : {}) },
    children: <span className={styles.option}>{harnessWords(harness)}{profile && <span data-tb-data="">{profile.name}</span>}</span>,
  }));
  const shown = starts.find(item => item.checked)?.profile;
  return (
    <div className={styles.picker}>
      <Picker hook="start.harnessPicker" data={{ "data-tb-harness": start.harness }} listName={t("start.harness")} options={options} open={open}
        onOpen={next => { if (next) onOpen(); setOpen(next); }}
        onPick={value => { const next = starts[Number(value)]; if (next) onPick({ harness: next.harness, profile: next.profile?.id ?? null }); return true; }}
        off={sending ? t("sidebar.status.sending") : null}>
        <span className={styles.label}>{t("start.harness")}</span>
        <span className={styles.name}>{shown ? t("start.harness.named", { harness: harnessWords(start.harness), profile: shown.name }) : harnessWords(start.harness)}</span>
        <CaretDownIcon className={styles.caret} aria-hidden="true" />
      </Picker>
    </div>
  );
}
