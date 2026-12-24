import { useMemo, useState, type ReactNode } from "react";
import { ChatTextIcon } from "@phosphor-icons/react/dist/csr/ChatText";
import { DownloadSimpleIcon } from "@phosphor-icons/react/dist/csr/DownloadSimple";
import { FilePlusIcon } from "@phosphor-icons/react/dist/csr/FilePlus";
import { Picker } from "../composer/Picker";
import { pressOnce } from "../press/press-once";
import { t } from "../strings/strings";
import { CopyButton } from "./CopyButton";
import { addToProject, saveAsFile } from "./plan-file";
import { answerTo, planFile, planPoints } from "./proposed-plan";
import styles from "./Conversation.module.css";

// What a person does with a plan its harness proposes (CONV-PROPOSAL-01): copy it, save it as a file, add it to the project, or answer one
// of its points in the message box. children: what else the line says, when the turn ended.

export function PlanActions({ text, turnId, folder, environmentId, onAnswer, children }: {
  readonly text: string;
  readonly turnId: string;
  readonly folder: string | null;
  readonly environmentId: string | null;
  readonly onAnswer: ((words: string) => void) | null;
  readonly children?: ReactNode;
}) {
  const file = planFile(text);
  const points = useMemo(() => planPoints(text), [text]);
  const [choosing, setChoosing] = useState(false);
  const [added, setAdded] = useState<{ readonly state: "adding" } | { readonly state: "added"; readonly path: string } | { readonly state: "failed"; readonly reason: string } | null>(null);
  const add = (root: string): void => {
    if (added?.state === "adding") return;
    setAdded({ state: "adding" });
    addToProject({ root, environmentId, file, text }).then(
      path => setAdded({ state: "added", path }),
      (error: unknown) => setAdded({ state: "failed", reason: error instanceof Error ? error.message : String(error) }),
    );
  };
  return (
    <>
      <div className={styles.planActions} data-tb="reply.actions" data-tb-turn-id={turnId}>
        <CopyButton text={text} name={t("conv.proposal.copy")} hook="reply.copy" />
        <button type="button" className={styles.replyCopy} data-tb="plan.save" title={file} onClick={pressOnce(() => saveAsFile(file, text))}>
          <DownloadSimpleIcon className={styles.mark} aria-hidden="true" focusable="false" />
          {t("conv.proposal.save")}
        </button>
        {folder !== null && (
          <button type="button" className={styles.replyCopy} data-tb="plan.add" data-tb-state={added?.state ?? "idle"} aria-disabled={added?.state === "adding" ? true : undefined} onClick={pressOnce(() => add(folder))}>
            <FilePlusIcon className={styles.mark} aria-hidden="true" focusable="false" />
            {t("conv.proposal.add")}
          </button>
        )}
        {onAnswer && points.length > 0 && (
          <Picker
            hook="plan.answer" listName={t("conv.proposal.points")} actions start="first" open={choosing} onOpen={setChoosing}
            options={points.map((point, index) => ({ value: String(index), checked: false, hook: "plan.point", children: point }))}
            onPick={value => { onAnswer(answerTo(points[Number(value)] ?? "")); return true; }}
          >
            <ChatTextIcon className={styles.mark} aria-hidden="true" focusable="false" />
            {t("conv.proposal.answer")}
          </Picker>
        )}
        {children}
      </div>
      <p className={styles.planNote} role="status" data-tb="plan.note">
        {added?.state === "added" ? t("conv.proposal.added", { path: added.path }) : added?.state === "failed" ? t("conv.proposal.addFailed", { reason: added.reason }) : null}
      </p>
    </>
  );
}
