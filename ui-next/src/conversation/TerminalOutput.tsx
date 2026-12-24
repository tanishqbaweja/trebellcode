import { useLayoutEffect, useMemo, useRef, type ReactNode } from "react";
import { t } from "../strings/strings";
import { TEXT_LINE_LIMIT } from "./step-details";
import { terminalView } from "./terminal-text";
import styles from "./Conversation.module.css";

const HUES = { red: styles.termRed, green: styles.termGreen, yellow: styles.termYellow, blue: styles.termBlue, magenta: styles.termMagenta, cyan: styles.termCyan, dim: styles.termDim } as const;

/**
 * What a command printed (CONV-STEP-02), its last lines when it is long, in the colours the program gave its words. A long one stands at its
 * end, where a failure shows, and stays there as more comes, unless the person has scrolled up in it.
 */
export function TerminalOutput({ output }: { readonly output: string }) {
  const { lines, left } = useMemo(() => terminalView(output, TEXT_LINE_LIMIT), [output]);
  const box = useRef<HTMLPreElement>(null);
  const follows = useRef(true);
  useLayoutEffect(() => {
    if (box.current && follows.current) box.current.scrollTop = box.current.scrollHeight;
  }, [lines]);
  // Words without a look of their own are one text, however many lines they are.
  const shown: ReactNode[] = [];
  let plain = "";
  for (const [index, line] of lines.entries()) {
    if (index > 0) plain += "\n";
    for (const piece of line) {
      if (piece.hue === null && !piece.strong) {
        plain += piece.text;
        continue;
      }
      if (plain) shown.push(plain);
      plain = "";
      shown.push(
        <span key={shown.length} className={[piece.hue && HUES[piece.hue], piece.strong && styles.termStrong].filter(Boolean).join(" ")} data-tb-hue={piece.hue ?? undefined}>
          {piece.text}
        </span>,
      );
    }
  }
  if (plain) shown.push(plain);
  return (
    <>
      {left > 0 && (
        <p className={styles.cut} data-tb="step.cut">
          {t("conv.step.cutBefore", { count: left })}
        </p>
      )}
      {shown.length > 0 && (
        <pre
          ref={box}
          className={styles.output}
          data-tb="step.output"
          data-tb-data=""
          onScroll={event => {
            const { scrollHeight, scrollTop, clientHeight } = event.currentTarget;
            follows.current = scrollHeight - scrollTop - clientHeight < 8;
          }}
        >
          {shown}
        </pre>
      )}
    </>
  );
}
