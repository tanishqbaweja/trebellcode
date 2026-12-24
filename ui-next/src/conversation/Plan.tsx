import { CaretDownIcon } from "@phosphor-icons/react/dist/csr/CaretDown";
import { CaretRightIcon } from "@phosphor-icons/react/dist/csr/CaretRight";
import { CheckIcon } from "@phosphor-icons/react/dist/csr/Check";
import { XIcon } from "@phosphor-icons/react/dist/csr/X";
import { useState } from "react";
import { composerTurnId } from "../composer/turn-state";
import { pressOnce } from "../press/press-once";
import type { TurnPlan } from "../protocol/wire";
import { turnKey, useTrebell } from "../store/store";
import { t, type StringId } from "../strings/strings";
import styles from "./Plan.module.css";

// The plan a harness keeps while it works (CONV-PLAN-01): its steps in the harness's own words and order, each with how far it is. The
// conversation shows it where it came; a strip over the composer keeps the running turn's in view.

type Step = TurnPlan["steps"][number];
const WORDS: Readonly<Record<Step["status"], StringId>> = {
  pending: "conv.status.pending", inProgress: "conv.status.running", completed: "conv.status.done", cancelled: "conv.status.stopped", failed: "conv.status.failed",
};

/** How far the plan is, a step the harness gave up counted as neither done nor left. */
export function planProgress({ steps }: TurnPlan): { readonly words: string; readonly now: string | null } {
  const counted = steps.filter(step => step.status !== "cancelled");
  const now = counted.find(step => step.status === "inProgress") ?? counted.find(step => step.status === "pending");
  return { words: t("conv.plan.done", { done: counted.filter(step => step.status === "completed").length, count: counted.length }), now: now?.text ?? null };
}

export function PlanSteps({ plan }: { readonly plan: TurnPlan }) {
  return (
    <ol className={styles.steps}>
      {plan.steps.map((step, at) => (
        <li key={at} data-tb="plan.step" data-tb-state={step.status} aria-current={step.status === "inProgress" ? "step" : undefined}>
          {step.status === "completed" ? <CheckIcon className={styles.mark} aria-hidden="true" /> : step.status === "failed" || step.status === "cancelled" ? <XIcon className={styles.mark} aria-hidden="true" /> : <i className={styles.dot} aria-hidden="true" />}
          <span className={styles.hidden}>{t(WORDS[step.status])}</span>
          <span className={styles.words} dir="auto" data-tb-data="">{step.text}</span>
        </li>
      ))}
    </ol>
  );
}

/** The running turn's plan in one line over the composer, in view wherever the conversation is scrolled. Pressed, it shows every step. */
export function PlanStrip({ threadId }: { readonly threadId: string }) {
  const [open, setOpen] = useState(false);
  const plan = useTrebell(state => {
    const turnId = composerTurnId(state, threadId);
    return turnId === null ? null : (state.turns.byKey[turnKey(threadId, turnId)]?.plan ?? null);
  });
  if (!plan?.steps.length) return null;
  const { words, now } = planProgress(plan);
  const Caret = open ? CaretDownIcon : CaretRightIcon;
  return (
    <div className={styles.strip} data-tb="plan.strip">
      <button type="button" aria-expanded={open} aria-label={t(open ? "conv.plan.hide" : "conv.plan.show")} onClick={pressOnce(() => setOpen(!open))}>
        <span>{words}</span>
        {now !== null && <span className={styles.now} title={now} data-tb-data="">{now}</span>}
        <Caret className={styles.mark} aria-hidden="true" />
      </button>
      {open && <PlanSteps plan={plan} />}
    </div>
  );
}
