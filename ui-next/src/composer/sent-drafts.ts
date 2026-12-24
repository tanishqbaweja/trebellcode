import type { SubmitDraft } from "../protocol/wire";
import type { SendRecord } from "../store/records";
import { threadOwner, turnItems, type TrebellState, type TrebellStore } from "../store/store";
import { PASTE_NAME } from "./attach";
import { NEW_DRAFT_KEY, newFileId, threadDraftKey, type Draft, type DraftChip, type DraftFile, type DraftNote, type DraftStore } from "./drafts";
import { fileKind } from "./files";
import { MAX_FILES } from "./limits";

// The drafts of the sends that end before their turn starts, given back (COMPOSER-SENT-01, COMPOSER-FOLLOW-01, CONV-STOP-01): a send the
// server refused (its submit answered with an error), one whose submission failed or was stopped by the person's Stop (WIRE-SUBMIT-03,
// WIRE-SUBMIT-04), one whose submit was never answered though it was sent again (WIRE-SUBMIT-01), and one whose submission the server no
// longer knows after a reconnect (WIRE-SUBMIT-05). Each goes back once, to the composer it came from: its thread's, the thread its
// submission made when it made one, else the start screen's new draft, also while another thread shows. It goes in front of whatever
// was typed, attached or picked there since, with its files and chips, and the note line says what became of it: not sent, with the
// server's reason, a file the server named gone losing its chip; or, for a send nobody answered, that its turn may still start, the
// draft kept (the classic's LEDGER-COMP-88). A send whose turn the window holds (its message carries the send's client id) has gone, and
// gives nothing back.

/** A send that ended before its turn: where its draft goes back, the draft, what its note says, and the files the server named gone. */
export interface EndedSend {
  readonly clientMessageId: string;
  readonly draftKey: string;
  readonly draft: SubmitDraft;
  readonly note: DraftNote;
  readonly gone: readonly string[];
}

// Whether a turn of the thread the window holds started from the send: its message carries the send's client id, or the send's submission
// names it.
function turnHolds(state: TrebellState, threadId: string | null, send: SendRecord): boolean {
  if (threadId === null) return false;
  const turnId = send.submissionId === null ? null : (state.submissions.byId[send.submissionId]?.turnId ?? null);
  for (const tKey of state.turns.byThread[threadId] ?? []) {
    if (turnId !== null && state.turns.byKey[tKey]?.id === turnId) return true;
    const items = turnItems(state, tKey);
    // A steer sits inside the turn, not at its head. Its client id in a resume is proof it went in even if the answer was lost.
    for (const key of items.keys) {
      const item = items.byKey[key];
      if (item?.type === "userMessage" && item["clientId"] === send.clientMessageId) return true;
      if (send.followUp !== "steer") break;
    }
  }
  return false;
}

/** What became of a send of this window that ended before its turn started; null for one still on its way, or one that started its turn. */
export function endedSend(state: TrebellState, send: SendRecord): EndedSend | null {
  const submission = send.submissionId === null ? undefined : state.submissions.byId[send.submissionId];
  const threadId = send.threadId ?? submission?.threadId ?? null;
  const draftKey = threadId === null ? (send.previousDraft ?? NEW_DRAFT_KEY) : threadDraftKey(threadId);
  const ended = (draft: SubmitDraft, note: DraftNote, gone: readonly string[] = []): EndedSend => ({ clientMessageId: send.clientMessageId, draftKey, draft, note, gone });
  if (send.refused) return ended(send.draft, { kind: "not-sent", lines: [{ id: "composer.notSent", ...(send.reason ? { reason: send.reason } : {}) }] });
  if (submission?.state === "failed") {
    // A message another window sent went back to that window, unless the server gives its draft to this one (WIRE-SUBMIT-06).
    if (send.elsewhere && !submission.draft) return null;
    const failure = submission.failure;
    return ended(submission.draft ?? send.draft, { kind: "not-sent", lines: [{ id: "composer.notSent", ...(failure?.message ? { reason: failure.message } : {}) }] }, failure?.files ?? []);
  }
  // The receipt and the delivery report can arrive in either order. Only this sender has the original draft.
  if (send.notSentIn && send.followUp === "steer" && threadId && send.threadId === threadId && submission?.threadId === threadId &&
    submission.state === "done" && submission.turnId === send.notSentIn && send.harness === threadOwner(state, threadId) &&
    submission.steps.some(step => step.step === "steer" && step.state === "done")) {
    return ended(send.draft, { kind: "not-sent", lines: [{ id: "composer.notSent" }] });
  }
  const unknown = !send.elsewhere && (send.unanswered || submission?.state === "unknown");
  if (!unknown || turnHolds(state, threadId, send)) return null;
  return ended(send.draft, { kind: "unanswered", lines: [{ id: "composer.sendUnknown" }] });
}

/** A draft's text with the text that comes back put before it, a blank line between them, as the classic puts a draft back. */
export function textBefore(back: string, held: string): string {
  if (back === "") return held;
  if (!/\S/.test(held)) return back;
  if (held.includes(back)) return held;
  return `${back.replace(/\s+$/, "")}\n\n${held}`;
}

// The send record holds the exact draft the composer handed over. Keep its file links here, never on the wire or past that send's life.
type FileLinks = Map<string, Pick<DraftFile, "mention" | "origin">>;
const sentLinks = new WeakMap<SubmitDraft, FileLinks>();

export function submitDraftOf(held: Draft): SubmitDraft {
  const links: FileLinks = new Map();
  const attachments = held.files.flatMap(({ state, path, name, mime, size, mention, origin }) => {
    if (state !== "attached" || path === null) return [];
    if (mention) links.set(path, { mention, origin });
    return [{ path, name, mime, size }];
  });
  const draft = { text: held.text, attachments, contextChips: held.chips.map(chip => ({ type: chip.type, path: chip.path })) };
  if (links.size) sentLinks.set(draft, links);
  return draft;
}

// A draft without local links can identify a file only if its most specific relative path is unambiguous.
function inferredLinks(back: SubmitDraft): FileLinks {
  const chips = [...back.contextChips].sort((a, b) => b.path.length - a.path.length);
  const paths = new Map<string, string | null>();
  for (const file of back.attachments) {
    const path = file.path.replace(/\\/g, "/");
    const mention = chips.find(chip => path === chip.path || path.endsWith(`/${chip.path}`))?.path;
    if (mention) paths.set(mention, paths.has(mention) ? null : file.path);
  }
  const links: FileLinks = new Map();
  for (const [mention, path] of paths) if (path !== null) links.set(path, { mention });
  return links;
}

/** A file of a draft that comes back, attached already: its path on the server, as the submit sent it. */
const fileBack = (file: SubmitDraft["attachments"][number]): DraftFile => ({
  id: newFileId(),
  state: "attached",
  name: file.name,
  kind: file.name === PASTE_NAME ? "pasted" : fileKind(file.name, file.mime),
  path: file.path,
  mime: file.mime,
  size: file.size,
});

/**
 * The draft with a send's draft back in front of it: the send's text before the text typed since, its files before the draft's own (the
 * files named gone left out, and one the draft holds already once), its chips before the draft's own, and the send's note, when it has
 * one, in place of the draft's. A draft holds 100 files at most, the send's first.
 */
export function withDraftBack(held: Draft, back: SubmitDraft, note: DraftNote | null, gone: readonly string[] = [], sent = back): Draft {
  const named = new Set(gone);
  const goneMentions = new Set<string>();
  const links = sentLinks.get(sent) ?? inferredLinks(back);
  const files = back.attachments.flatMap(file => {
    const link = links.get(file.path);
    if (named.has(file.name)) {
      if (link?.mention) goneMentions.add(link.mention);
      return [];
    }
    return [{ ...fileBack(file), ...link }];
  });
  const paths = new Set(files.map(file => file.path));
  const chips: DraftChip[] = back.contextChips.filter(chip => !goneMentions.has(chip.path)).map(chip => ({ type: "mention", path: chip.path }));
  const chipPaths = new Set(chips.map(chip => chip.path));
  return {
    ...held,
    text: textBefore(back.text, held.text),
    files: [...files, ...held.files.filter(file => file.path === null || !paths.has(file.path))].slice(0, MAX_FILES),
    chips: [...chips, ...held.chips.filter(chip => !chipPaths.has(chip.path))],
    note: note ?? held.note,
  };
}

/**
 * Gives back the draft of each send of this window that ends before its turn starts, once, to the composer it came from, as the store
 * says it ended. Returns the way to stop.
 */
export function giveBackEndedDrafts(store: TrebellStore, drafts: DraftStore): () => void {
  const given = new Set<string>();
  let sends: TrebellState["sends"] | null = null;
  let submissions: TrebellState["submissions"] | null = null;
  const look = (state: TrebellState): void => {
    // A send ends by a change of its own record or of its submission's; a delta, which changes neither, looks at nothing.
    if (state.sends === sends && state.submissions === submissions) return;
    sends = state.sends;
    submissions = state.submissions;
    for (const send of Object.values(state.sends.byClientId)) {
      if (given.has(send.clientMessageId)) continue;
      const ended = endedSend(state, send);
      if (ended === null) continue;
      given.add(send.clientMessageId);
      // A failure frame can return a fresh copy of the draft. Its links still belong to the original send.
      drafts.update(ended.draftKey, held => withDraftBack(held, ended.draft, ended.note, ended.gone, send.draft));
    }
  };
  look(store.getState());
  return store.subscribe(look);
}
