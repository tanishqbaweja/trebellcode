import { AT_END, type ViewPlace } from "../list/place";
import type { HistoryRecord } from "../store/records";
import type { KeptPlace } from "../store/store";
import type { ConversationRow } from "./rows";

// Where a thread's conversation opens (CONV-SCROLL-04): where the person left it, as the list told it then, kept with the turn of the
// row at the view's top and that turn's line. The row may be gone when the thread opens again: a fold hid it meanwhile (a running turn
// that ended folds its steps away), or the cache dropped the thread's timeline (CONV-HISTORY-02) and the row's turn is in an earlier page
// than the newest one read again. The turn's line stands for a row a fold hid, at the view's top, and the earlier pages are read until the
// turn is in. A place that cannot be found again opens at the end, which the list follows, never at the top of rows that do not hold it.

/** The room over the message a thread opens at, as one just sent has. */
const MESSAGE_GAP_PX = 16;

/** Where a thread opens with "At your last message" (CONV-SCROLL-04): that message a little under the view's top, or the end of a thread that has none. */
export function lastMessagePlace(rows: readonly ConversationRow[]): ViewPlace {
  const message = rows.findLast(row => row.kind === "message" && !row.steered);
  return message ? { end: false, key: message.key, into: -MESSAGE_GAP_PX } : AT_END;
}

/** What is kept of where the view is as the conversation goes: the row at its top with that row's turn and the key of the turn's line. */
export function keptPlace(place: ViewPlace, rows: readonly ConversationRow[]): KeptPlace {
  if (place.end) return place;
  const row = rows.find(each => each.key === place.key);
  const turnId = row !== undefined && "turnId" in row ? row.turnId : null;
  const line = turnId === null ? null : (rows.find(each => each.kind === "turnLine" && each.turnId === turnId)?.key ?? null);
  return { end: false, key: place.key, into: place.into, turnId, line };
}

/**
 * Where the list opens for a place kept, among the thread's rows now: the row kept, this far into it; or for a way to a turn, that turn's first
 * row; else the line of its turn at the view's top, a fold having hidden the row; else "seek" while the row's turn is not among those loaded and an earlier page can still be
 * read (canRead, and a history with a cursor whose last page did not fail); else the end.
 */
export function openingPlace(kept: KeptPlace, rows: readonly ConversationRow[], history: HistoryRecord | null, canRead: boolean): ViewPlace | "seek" {
  if (kept.end) return AT_END;
  if (kept.key !== null && rows.some(row => row.key === kept.key)) return { end: false, key: kept.key, into: kept.into };
  const { turnId = null, line = null } = kept, first = kept.key === null ? rows.find(row => "turnId" in row && row.turnId === turnId) : undefined;
  if (first) return { end: false, key: first.key, into: -MESSAGE_GAP_PX };
  if (line !== null && rows.some(row => row.key === line)) return { end: false, key: line, into: 0 };
  const loaded = turnId !== null && rows.some(row => row.kind === "turnLine" && row.turnId === turnId);
  if (turnId !== null && !loaded && canRead && history !== null && history.cursor !== null && history.state !== "failed") return "seek";
  return AT_END;
}
