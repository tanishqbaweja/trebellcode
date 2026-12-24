import { useEffect, useRef, useState } from "react";
import { CheckIcon } from "@phosphor-icons/react/dist/csr/Check";
import { CopyIcon } from "@phosphor-icons/react/dist/csr/Copy";
import { WarningIcon } from "@phosphor-icons/react/dist/csr/Warning";
import { writeClipboardText } from "../markdown/clipboard";
import { pressOnce } from "../press/press-once";
import { t } from "../strings/strings";
import styles from "./Conversation.module.css";

/**
 * A quiet Copy that says how it went, in its own place: Copied for a moment, or that it failed until the next press. An answer is copied by
 * its source, never the rendered blocks or the rest of the turn (CONV-REPLY-01), and an opened command's log by its path (CONV-STEP-02).
 */
export function CopyButton({ text, name, hook }: { readonly text: string; readonly name: string; readonly hook: string }) {
  const [state, setState] = useState<"idle" | "copied" | "refused">("idle");
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const latest = useRef(0);
  useEffect(() => () => {
    latest.current++;
    if (timer.current !== null) clearTimeout(timer.current);
  }, []);
  const copy = async (): Promise<void> => {
    const press = ++latest.current;
    const copied = await writeClipboardText(text).catch(() => false);
    if (press !== latest.current) return;
    if (timer.current !== null) clearTimeout(timer.current);
    setState(copied ? "copied" : "refused");
    if (copied) timer.current = setTimeout(() => setState("idle"), 1_500);
  };
  const Mark = state === "copied" ? CheckIcon : state === "refused" ? WarningIcon : CopyIcon;
  return (
    <button type="button" className={styles.replyCopy} data-tb={hook} data-tb-state={state}
      aria-label={state === "idle" ? name : undefined} aria-live="polite" onClick={pressOnce(() => void copy())}>
      <Mark className={styles.mark} aria-hidden="true" focusable="false" />
      {t(state === "copied" ? "conv.reply.copied" : state === "refused" ? "conv.reply.copyFailed" : "conv.reply.copy")}
    </button>
  );
}
