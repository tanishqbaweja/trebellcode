import type { ConversationRow } from "../conversation/rows";
import type { QuestionItem } from "../protocol/wire";
import { itemKey, turnKey, type TrebellState } from "../store/store";
import type { RequestCard } from "./inbox";

/** A question the thread keeps with its answer (REQUEST-KEPT-01), drawn where its card stood. */
export interface KeptCard {
  readonly state: "kept";
  readonly kind: "question";
  readonly open?: undefined;
  readonly id: string;
  readonly threadId: string;
  readonly turnId: string;
  readonly after: string;
  readonly asked: QuestionItem;
}

export interface RequestRow {
  readonly kind: "request";
  readonly key: string;
  readonly turnId: string | null;
  readonly card: RequestCard | KeptCard;
  readonly more: number;
}

// A question that holds nothing up stands in its own place and lets the next one show.
const queued = (card: RequestCard): boolean => card.kind === "question" && card.state === "waiting" && !card.open;

/** Each thread has its own question queue. The other harnesses' lanes show the same rows as a Native thread, without reading a turn. */
export function requestRows(cards: readonly RequestCard[]): RequestRow[] {
  const questions = cards.filter(queued);
  return cards.flatMap(card => {
    if (queued(card) && card !== questions[0]) return [];
    const key = JSON.stringify(["request", card.threadId, card.id]);
    return [{ kind: "request", key, turnId: card.turnId, card, more: card === questions[0] ? questions.length - 1 : 0 }];
  });
}

/** A waiting card does not wait on a read. While its turn is missing the card has the same key at the end of the lane. */
export function requestsByTurn(state: TrebellState, threadId: string): Map<string | null, RequestRow[]> {
  const byTurn = new Map<string | null, RequestRow[]>();
  const cards = state.requestCards[threadId];
  if (!cards) return byTurn;
  for (const row of requestRows(cards)) {
    const known = row.turnId && state.turns.byKey[turnKey(threadId, row.turnId)];
    const key = known ? row.turnId : null;
    if (row.turnId && !known && row.card.state !== "waiting" && state.history.byThread[threadId]?.cursor) continue;
    const group = byTurn.get(key) ?? [];
    group.push(row);
    byTurn.set(key, group);
  }
  return byTurn;
}

/** The one row of a question the thread keeps: its card for as long as the question waits in this window, then what was asked and answered. */
export function questionRow(threadId: string, turnId: string, key: string, asked: QuestionItem, cards: readonly RequestRow[]): RequestRow {
  const own = cards.findLast(({ card }) => card.kind === "question" && card.after === asked.id);
  if (own && (own.card.state === "waiting" || asked.state === "waiting")) return own;
  return { kind: "request", key, turnId, more: 0, card: { state: "kept", kind: "question", id: asked.id, threadId, turnId, after: asked.id, asked } };
}

/** Insert before grouping or folding. A card breaks a run of steps, but never counts as one and never folds with one. */
export function insertRequests(work: ConversationRow[], cards: readonly RequestRow[], stays: Set<string>): void {
  // Insert in reverse, so cards after the same step keep arrival order and one that names no step stands before the one that came next.
  let next: ConversationRow | undefined;
  for (let index = cards.length - 1; index >= 0; index--) {
    const row = cards[index]!;
    const { threadId, turnId, after, kind } = row.card;
    // A question the thread keeps has its row already, in its own place.
    const kept = kind === "question" && after ? work.find(item => item.kind === "request" && item.card.kind === kind && item.card.after === after) : undefined;
    if (kept) {
      next = kept;
      continue;
    }
    const key = turnId && after ? itemKey(threadId, turnId, after) : null;
    const anchor = key ? work.findIndex(item => "itemKey" in item && item.itemKey === key) : -1;
    const fallback = next ? work.indexOf(next) : work.findIndex(item => item.kind === "text" && stays.has(item.key));
    work.splice(anchor >= 0 ? anchor + 1 : fallback >= 0 ? fallback : work.length, 0, row);
    stays.add(row.key);
    next = row;
  }
}
