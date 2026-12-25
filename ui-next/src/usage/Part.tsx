import type { ReactNode, Ref } from "react";
import { t } from "../strings/strings";
import type { UsagePart } from "./open";
import styles from "./UsageWindow.module.css";

const HEADINGS = { left: "usage.left", used: "usage.used", turns: "usage.latest", records: "usage.records" } as const;

/** One of the four parts of Usage under its heading (USAGE-WINDOW-01). state: how its own read stands. marked: a way just led here. */
export function Part({ id, state, marked = false, busy = false, ref, children }: {
  readonly id: UsagePart;
  readonly state: "unread" | "reading" | "read" | "refreshing" | "failed";
  readonly marked?: boolean;
  /** What stands there is of another time or place than the one picked. */
  readonly busy?: boolean;
  readonly ref?: Ref<HTMLElement>;
  readonly children?: ReactNode;
}) {
  return (
    <section ref={ref} className={styles.part} data-tb="usage.part" data-tb-part={id} data-tb-state={state} data-tb-marked={marked || undefined} aria-busy={busy || undefined} aria-labelledby={`tb-usage-${id}`}>
      <h3 id={`tb-usage-${id}`} tabIndex={-1}>{t(HEADINGS[id])}</h3>
      {children}
    </section>
  );
}
