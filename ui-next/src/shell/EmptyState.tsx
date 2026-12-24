import type { MouseEventHandler, ReactNode } from "react";
import { backToClassic } from "../app/desktop-ui";
import styles from "./EmptyState.module.css";

/** The kinds of empty state the tests tell apart (LAYOUT-EMPTY-01). */
export type EmptyKind = "not-native" | "other-harness" | "panel-no-thread" | "no-turns";

export interface EmptyStateProps {
  /** Which empty state this is, for the regions LAYOUT-EMPTY-01 names; a screen with a hook of its own leaves it out. */
  readonly kind?: EmptyKind;
  readonly title?: string;
  readonly body?: string;
  /** Trebell's mascot, small, where a whole region is empty. */
  readonly mascot?: boolean;
  /** The one action that gets the person somewhere, when one applies. */
  readonly action?: ReactNode;
}

/** A region with nothing to show, saying what it would show and how to get there (LAYOUT-EMPTY-01). */
export function EmptyState({ kind, title, body, mascot = false, action }: EmptyStateProps) {
  return (
    <div className={styles.empty} {...(kind ? { "data-tb": "empty", "data-tb-kind": kind } : {})}>
      {mascot ? <img className={styles.mascot} src={`${import.meta.env.BASE_URL}trebell-code-icon.svg`} alt="" draggable={false} /> : null}
      {title ? <h1 className={styles.title}>{title}</h1> : null}
      {body ? <p className={styles.body}>{body}</p> : null}
      {action ? <div className={styles.action}>{action}</div> : null}
    </div>
  );
}

/** An empty state's action that acts where it is. */
export function EmptyAction({ hook, onClick, children }: { readonly hook: string; readonly onClick: MouseEventHandler; readonly children: ReactNode }) {
  return <button type="button" className={styles.link} data-tb={hook} onClick={onClick}>{children}</button>;
}

/** An empty state's action that leaves for the classic UI, at the server's root. */
export function ClassicLink({ children }: { readonly children: ReactNode }) {
  return (
    <a className={styles.link} href="/" data-tb="empty.backToClassic" data-tb-action="backToClassic" onClick={backToClassic}>
      {children}
    </a>
  );
}
