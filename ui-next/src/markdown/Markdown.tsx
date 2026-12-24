import { LookContext, StreamingMarkdown as StreamingBody, type MarkdownLook, type StreamingMarkdownProps } from "./render";
import styles from "./Markdown.module.css";

// The Markdown renderer as the app loads it: not with the app's first scripts but by a dynamic import as the app boots (load.ts,
// PERF-BUDGET-01), so the first load stays small and a reply never shows as plain Markdown source while it loads (PERF-P7). It draws
// render.tsx's text with the class names of its style sheet.

const LOOK: MarkdownLook = {
  block: styles.block,
  fresh: styles.fresh,
  code: styles.code,
  codeHead: styles.codeHead,
  language: styles.language,
  copy: styles.copy,
  refused: styles.refused,
  pre: styles.pre,
  file: styles.file,
  picture: styles.picture,
  pictureAddress: styles.pictureAddress,
};

/** A text as it streams, block by block, each finished block parsed once (CONV-STREAM-01). */
export function StreamingMarkdown(props: StreamingMarkdownProps) {
  return (
    <LookContext value={LOOK}>
      <StreamingBody {...props} />
    </LookContext>
  );
}
