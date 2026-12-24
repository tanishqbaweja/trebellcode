import { useMemo, useSyncExternalStore, type CSSProperties } from "react";
import type * as ColoursModule from "./colours";
import styles from "./Code.module.css";

// A piece of code in the code face (CONV-STEP-02), in the colours of its language once they have loaded. They are code of their own that the
// first opened step asks for, so nothing of them loads with a thread (PERF-BUDGET-01). Until then, for a language nothing here knows, and
// when they could not be had, the text shows as it is.

let colours: typeof ColoursModule | null = null;
let asked = false;
const waiting = new Set<() => void>();
function whenLoaded(listener: () => void): () => void {
  waiting.add(listener);
  if (!asked) {
    asked = true;
    import("./colours").then(
      part => {
        colours = part;
        for (const draw of waiting) draw();
      },
      // The next opened step asks again.
      () => { asked = false; },
    );
  }
  return () => waiting.delete(listener);
}

export interface CodeProps {
  readonly text: string;
  /** A file name that says what language it is: the file's own, or for a command its shell's. */
  readonly file: string;
  /** The number of its first line, for a file whose lines are numbered. */
  readonly from?: number | null;
  readonly className?: string | undefined;
  readonly hook: string;
}

export function Code({ text, file, from = null, className, hook }: CodeProps) {
  const loaded = useSyncExternalStore(whenLoaded, () => colours, () => null);
  const coloured = useMemo(() => loaded?.colouredLines(text, file) ?? null, [loaded, text, file]);
  const lines = from === null && !coloured ? null : (coloured ?? text.split("\n").map(line => [{ text: line, tone: null }]));
  const width = from === null || !lines ? undefined : `${String(String(from + lines.length - 1).length)}ch`;
  return (
    <pre className={className} data-tb={hook} data-tb-data="" data-tb-colours={coloured ? "" : undefined} style={width ? ({ "--number-w": width } as CSSProperties) : undefined}>
      {lines
        ? lines.map((pieces, index) => (
          <span key={index} className={from === null ? undefined : styles.numbered} data-tb-line={from === null ? undefined : from + index}>
            {pieces.map((piece, at) => (piece.tone ? <span key={at} className={styles[piece.tone]}>{piece.text}</span> : piece.text))}
            {index < lines.length - 1 && "\n"}
          </span>
        ))
        : text}
    </pre>
  );
}
