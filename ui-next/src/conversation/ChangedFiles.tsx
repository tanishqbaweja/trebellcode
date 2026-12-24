import { CaretDownIcon } from "@phosphor-icons/react/dist/csr/CaretDown";
import { CaretRightIcon } from "@phosphor-icons/react/dist/csr/CaretRight";
import { pressOnce } from "../press/press-once";
import type { TurnChanges } from "../protocol/wire";
import { t, type StringId } from "../strings/strings";
import { turnFileDiff, type ChangeKind } from "./step-details";
import { shownPath, type ToolItem } from "./steps";
import { CHANGE_WORDS, DiffText, LineCounts } from "./StepBody";
import styles from "./Conversation.module.css";

const KINDS: Readonly<Record<string, ChangeKind>> = { add: "added", delete: "deleted", move: "moved" };

export interface ChangedFilesProps {
  readonly changes: TurnChanges;
  /** The thread's folder, from which the files are named. */
  readonly folder: string | null;
  /** A step of the turn's, by its id, which holds the diff of what it changed. */
  readonly step: (id: string) => ToolItem | undefined;
  /** Whether a file shows its diff. The one file of a turn that changed no other does from the start. */
  readonly opened: (path: string) => boolean;
  readonly toggle: (path: string, open: boolean) => void;
}

/** The files a turn changed (CONV-CHANGES-01), a line each, which opens to that file's diff in its place. */
export function ChangedFiles({ changes, folder, step, opened, toggle }: ChangedFilesProps) {
  return (
    <ul className={styles.changedFiles} data-tb="changes.files">
      {changes.files.map(file => {
        const open = opened(file.path);
        const Caret = open ? CaretDownIcon : CaretRightIcon;
        const kind = KINDS[String(file.kind)];
        const label: StringId = open ? "conv.changes.hideFile" : "conv.changes.showFile";
        const diff = open ? turnFileDiff(file, step) : null;
        const { added, removed } = file;
        return (
          <li key={file.path} data-tb="changes.file" data-tb-change-kind={kind ?? "changed"}>
            <button type="button" className={`${styles.toggle} ${styles.stepLine}`} data-tb="changes.fileToggle" aria-expanded={open} aria-label={t(label, { file: shownPath(file.path, folder) })} onClick={pressOnce(() => toggle(file.path, !open))}>
              <Caret className={styles.mark} aria-hidden="true" focusable="false" />
              <span className={styles.oneLine} data-tb="changes.path" data-tb-data="">
                <span title={file.path}>{shownPath(file.path, folder)}</span>
              </span>
              {kind && <span className={styles.changeKind}>{t(CHANGE_WORDS[kind], { path: shownPath(file.movePath ?? "", folder) })}</span>}
              {added !== undefined && removed !== undefined && <LineCounts lines={{ added, removed }} />}
            </button>
            {diff && (
              <div className={styles.body}>
                {diff.lines.length > 0 ? <DiffText lines={diff.lines} more={diff.more} /> : <p className={styles.why}>{t(added === 0 && removed === 0 ? "conv.changes.sameLines" : "conv.changes.noLines")}</p>}
              </div>
            )}
          </li>
        );
      })}
      {changes.more !== undefined && (
        <li className={styles.cut} data-tb="changes.more">
          {t("conv.changes.more", { count: changes.more })}
        </li>
      )}
    </ul>
  );
}
