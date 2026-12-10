import { memo } from "react";
import type { TimelineRow } from "./timeline-data";
import styles from "./Timeline.module.css";

/**
 * One row of the synthetic timeline. Its words are the timeline's data, not the UI's strings, so they sit in an element marked
 * data-tb-data. The row's own padding spaces it from its neighbours, as a margin would escape the box a virtual list measures. A row
 * whose object did not change skips drawing, so a streamed delta draws only the row it grows.
 */
export const TimelineRowView = memo(function TimelineRowView({ row }: { readonly row: TimelineRow }) {
  return (
    <div className={styles.row} data-tb="timeline.row" data-tb-row-id={row.key} data-tb-row-kind={row.kind}>
      <div className={`${styles.lane} ${styles[row.kind]}`}>
        {row.kind === "code" ? (
          <pre className={styles.block} data-tb-data="">
            {row.text}
          </pre>
        ) : (
          <p className={styles.text} data-tb-data="">
            {row.text}
          </p>
        )}
      </div>
    </div>
  );
});
