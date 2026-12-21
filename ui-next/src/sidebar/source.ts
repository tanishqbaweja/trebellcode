import { createContext, useContext } from "react";
import type { NewDraftChoice } from "../app/new-draft";
import type { ThreadFeedRecord } from "../protocol/wire";
import type { TrebellStore } from "../store/store";
import type { AgeClock } from "./age-clock";

// What the sidebar draws from and what its presses do, given by whatever draws it: the app gives its own store, clock and actions
// (app-source.ts), and a gallery page may give a store of its own. The sidebar reads the feed's records, the list's state and its own
// layout from the store, and never asks the server for anything itself.

/** A row menu's actions (SIDEBAR-MENU-01), by their test hooks' names. */
export type MenuAction = "pin" | "unpin" | "snooze" | "wake" | "settle" | "unsettle" | "fork" | "copyId" | "archive" | "delete";

export interface SidebarSource {
  readonly store: TrebellStore;
  readonly clock: AgeClock;
  /** The thread the main column shows, whose row is the current one: a hook, called as the sidebar draws. */
  useCurrentThread(): string | null;
  /** The person opens a thread from its row (SIDEBAR-OPEN-01). */
  openThread(threadId: string): void;
  /** The pointer rests on a thread's row: its thread is read ahead of its open (CONV-HISTORY-02); null when nothing is read for it. */
  readAhead(record: ThreadFeedRecord): (() => void) | null;
  /** New thread: a new draft on the start screen, which creates nothing on the server (SIDEBAR-NEW-01). */
  newThread(target?: NewDraftChoice): void;
  /** Reads the list again from its first page (SIDEBAR-EMPTY-01's Retry). */
  retryList(): void;
  /** Whether a row's menu offers an action for this thread now. */
  offers(action: MenuAction, record: ThreadFeedRecord): boolean;
  /** Runs a menu's action on a thread, once: a second while one is on its way for the thread does nothing. */
  act(action: MenuAction, record: ThreadFeedRecord): void;
}

const SourceContext = createContext<SidebarSource | null>(null);

/** Gives the sidebars drawn inside it their source. */
export const SidebarSourceProvider = SourceContext.Provider;

/** The source of the sidebar being drawn: the one given around it, else the one given as the fallback (the app's). */
export function useSidebarSource(fallback: () => SidebarSource): SidebarSource {
  return useContext(SourceContext) ?? fallback();
}

/**
 * A row menu's items for a thread (SIDEBAR-MENU-01), in their order: Pin (Unpin on a pinned thread), Snooze (Wake thread on a snoozed
 * one), Settle (Un-settle on a settled one), Fork thread on a harness that can fork, Copy ID, Archive and Delete; a thread of another
 * harness offers Copy ID alone in M1. Copy branch and Copy path come in M4 (DECISIONS, R1-4 question 3).
 */
export function menuActions(record: Pick<ThreadFeedRecord, "harness" | "section">, canFork: boolean): readonly MenuAction[] {
  if (record.harness !== "native") return ["copyId"];
  const { kind } = record.section;
  return [kind === "pinned" ? "unpin" : "pin", kind === "snoozed" ? "wake" : "snooze", kind === "settled" ? "unsettle" : "settle", ...(canFork ? (["fork"] as const) : []), "copyId", "archive", "delete"];
}
