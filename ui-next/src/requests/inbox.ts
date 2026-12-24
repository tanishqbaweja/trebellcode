import { createStore } from "zustand/vanilla";
import type { TimelineAdapter } from "../adapter/timeline-adapter";
import { METHOD_NOT_FOUND, type AgentSocket, type RpcServerRequest } from "../socket/agent-socket";
import type { SubmitDraft } from "../protocol/wire";
import { itemKey, threadOwner, turnItems, type TrebellState, type TrebellStore } from "../store/store";
import { t } from "../strings/strings";
import { approvalOf, fields, questionsOf, text, type Prompt } from "./answers";
import { formOf, type FormSheet } from "./form-sheet";
import { QuestionSheet, validateFiles, type ValidateFiles } from "./question-sheet";

const FORM_REFUSAL = "The new UI of Trebell Code cannot show forms yet, so this form was not filled in.";

type Wire = Pick<AgentSocket, "answer" | "refuse">;
type Leave = (threadId: string, words: SubmitDraft) => void;
type Finish = (request: RpcServerRequest, result: unknown, line: string) => boolean;
/** A press of a card's button. A refusal can say why (note) and end the turn (stop), REQUEST-REFUSE-01. */
type Press = { readonly decision: string; readonly note?: string; readonly stop?: boolean } | "submit" | "decline" | "cancel";
interface Sending {
  readonly busy: boolean;
  readonly retry: { readonly press: Press; readonly reason: string } | null;
}

// The person can leave a thread and return while a check is on its way. The press belongs to the request that took it, not the
// visible row, nor even a request of the same id asked again. A reconnect gives the person another press, never an automatic answer.
export class RequestSession {
  readonly prompt: Prompt;
  readonly sheet: QuestionSheet | null;
  readonly form: FormSheet | null;
  /** The server's line on the subagent that asks, for a card without words of its own (REQUEST-ASKER-01). */
  readonly asker: string;
  readonly sending = createStore<Sending>(() => ({ busy: false, retry: null }));
  /** What the person writes to go with a refusal. It lives as long as the request, wherever its card shows. */
  readonly note = createStore<{ readonly text: string }>(() => ({ text: "" }));
  /** Whether the words written here go with the answer on its way. */
  #given = false;
  readonly #finish: Finish;
  readonly #environment: () => string | null;
  readonly #validate: ValidateFiles;
  #attempt = new AbortController();
  request: RpcServerRequest | null;

  constructor(request: RpcServerRequest, prompt: Prompt, environment: () => string | null, validate: ValidateFiles, finish: Finish) {
    this.request = request;
    this.prompt = prompt;
    this.sheet = prompt.kind === "question" ? new QuestionSheet(prompt.questions) : null;
    this.form = prompt.kind === "form" ? prompt : null;
    this.asker = text(fields(request.params).trebellAsker);
    this.#environment = environment;
    this.#validate = validate;
    this.#finish = finish;
  }

  dropped(): void {
    this.request = null;
    // A file check started on the old connection cannot authorize a send on the next one, even if its HTTP reply never comes.
    if (this.sending.getState().busy) {
      this.#attempt.abort();
      this.#attempt = new AbortController();
      this.sending.setState({ busy: false, retry: { press: "submit", reason: t("sidebar.harness.disconnected") } });
    }
  }

  /**
   * What the person wrote here that went to nobody, as a draft for the composer: the note to a step that was allowed, stopped or settled, the
   * answer to a question that was cancelled or went away. A form's entries belong to their form alone.
   */
  unsent(): SubmitDraft | null {
    if (this.#given) return null;
    if (this.sheet) return this.sheet.unsent();
    const text = this.note.getState().text.trim();
    return text ? { text, attachments: [], contextChips: [] } : null;
  }

  close(): void {
    this.request = null;
    this.#attempt.abort();
    this.sheet?.close();
    this.form?.close();
  }

  /** Whether the answer left this window. */
  async answer(press: Press): Promise<boolean> {
    const { signal } = this.#attempt;
    if (signal.aborted || this.sending.getState().busy) return false;
    const request = this.request;
    const failed = (reason: string): void => this.sending.setState({ busy: false, retry: { press, reason } });
    let result: unknown;
    let line: string;
    if (typeof press === "object") {
      const options = this.prompt.kind === "approval" ? this.prompt.options : this.form?.consent;
      const offered = options?.find(option => option.decision === press.decision);
      if (!offered) return false;
      const note = press.note?.trim();
      this.#given = !!note;
      result = this.prompt.kind === "approval" ? { decision: offered.decision, ...(note ? { note } : {}), ...(press.stop ? { stop: true } : {}) }
        : { action: "accept", content: null, _meta: offered.decision === "acceptForSession" ? { persist: "session" } : null };
      line = press.stop ? t("request.answered.stop") : note ? t("request.answered.note", { note }) : offered.answered;
    } else if (this.form) {
      if (press === "submit") {
        const content = this.form.content();
        if (!content) return false;
        result = { action: "accept", content, _meta: null };
        line = t("request.answered.question");
      } else if (press === "decline" || press === "cancel") {
        result = this.form.acp ? { action: press, _meta: null } : { action: press, content: null, _meta: null };
        line = t(press === "decline" ? "request.answered.declined" : "request.answered.cancelled");
      } else return false;
    } else if (press === "cancel" && this.sheet) {
      result = { answers: {} };
      line = t("request.answered.cancelled");
    } else if (press === "submit" && this.sheet && this.sheet.complete && !this.sheet.uploading) {
      this.sending.setState({ busy: true });
      try {
        if (request) result = await this.sheet.result(this.#validate, this.#environment(), signal);
      } catch (error) {
        if (!signal.aborted) failed(error instanceof Error && error.message ? error.message : t("error.noMessage"));
        return false;
      }
      line = t("request.answered.question");
      this.#given = true;
    } else return false;
    if (signal.aborted) return false;
    const sent = !!request && request === this.request && this.#finish(request, result, line);
    if (!sent) {
      this.#given = false;
      failed(t("sidebar.harness.disconnected"));
    }
    return sent;
  }
}

interface Place {
  readonly threadId: string;
  readonly turnId: string | null;
  readonly after: string | null;
  readonly id: string;
  readonly kind: "question" | "approval" | "form";
  /** Its agent goes on working beside it, so nothing waits for its answer (REQUEST-OPEN-01). */
  readonly open?: boolean;
}
export type RequestCard = Place & (
  | { readonly state: "waiting"; readonly session: RequestSession }
  | { readonly state: "answered" | "refused" | "moved" | "settled"; readonly line: string }
);

// A cached turn can have ended while the socket was down. Until the read catches up, trust only ids the request itself named.
function placeOf(state: TrebellState, place: Place, finished = false): Place {
  const { threadId, turnId, after } = place;
  const sync = state.sync.byThread[threadId];
  if (sync === "reading" || sync === "outOfDate") return place;
  const key = state.turns.byThread[threadId]?.at(-1);
  if (!key) return place;
  const turn = state.turns.byKey[key];
  if (!turn || (turnId && turnId !== turn.id)) return place;
  const items = turnItems(state, key);
  // A quick answer can let the turn finish before the resume. Only a matching step can put the line in a finished turn.
  if (finished && after) {
    if (!items.byKey[itemKey(threadId, turn.id, after)]) return place;
  } else if (turn.status !== "inProgress") return place;
  const last = items.keys.at(-1);
  return { ...place, turnId: turn.id, after: after || (last && items.byKey[last]?.id) || null };
}

interface Held {
  readonly place: Place;
  readonly session: RequestSession;
  readonly signature: string;
}

/** The waiting approval of a thread that a message can refuse, the first one shown (REQUEST-REFUSE-01). */
export function refusable(state: TrebellState, threadId: string | null): RequestSession | null {
  const card = threadId === null ? undefined : state.requestCards[threadId]?.find(item => item.state === "waiting" && item.session.prompt.kind === "approval" && item.session.prompt.refusal.note);
  return card?.state === "waiting" ? card.session : null;
}

// The adapter owns pending requests and its working line. The window also keeps the place and eventual line of each card. Only a
// waiting card holds its live request and private answers. A drop clears the adapter's socket-bound requests, not these cards.
export class RequestInbox {
  readonly #store: TrebellStore;
  readonly #adapter: TimelineAdapter;
  readonly #wire: Wire;
  readonly #validate: ValidateFiles;
  readonly #leave: Leave;
  readonly #held = new Map<string, Held>();
  readonly #seen = new Set<string>();
  readonly #moved = new Map<string, Place>();
  readonly #unplaced = new Map<string, Place>();
  readonly #unsubscribe: () => void;

  /** leave: takes the words written in a card that ended without them. */
  constructor(store: TrebellStore, adapter: TimelineAdapter, wire: Wire, validate = validateFiles, leave: Leave = () => undefined) {
    this.#store = store;
    this.#adapter = adapter;
    this.#wire = wire;
    this.#validate = validate;
    this.#leave = leave;
    this.#unsubscribe = store.subscribe((state, previous) => {
      if (state.requests !== previous.requests) {
        for (const [id, held] of this.#held) {
          if (held.session.request && !Object.hasOwn(state.requests.byId, id)) this.#end(held.place, "settled", t("request.settled"));
        }
      }
      if (state.feed !== previous.feed || state.threads !== previous.threads || state.threadList !== previous.threadList) {
        for (const held of this.#held.values()) this.#refuseMismatch(held);
      }
      if (state.feed !== previous.feed || state.threadList.reading !== previous.threadList.reading) {
        for (const place of this.#moved.values()) {
          if (state.feed.records[place.threadId]?.pending === place.kind) {
            if (state.requestCards[place.threadId]?.some(card => card.id === place.id && card.state !== "moved")) this.#put({ ...place, state: "moved", line: t("request.moved") });
          } else if (!state.threadList.reading) this.#end(place, "settled", t("request.settled"));
        }
      }
      if (state.turns !== previous.turns || state.sync !== previous.sync) {
        for (const place of this.#unplaced.values()) this.#locate(state, place);
      }
    });
  }

  receive(request: RpcServerRequest): boolean {
    const { method } = request;
    const params = fields(request.params);
    const form = method === "mcpServer/elicitation/request";
    const owner = text(params.threadId);
    const threadId = form && (owner.trim() !== owner || Object.hasOwn(Object.prototype, owner)) ? "" : owner;
    if (!threadId && !form) return false;
    const prompt = method === "item/tool/requestApproval" ? approvalOf(params) : method === "item/tool/requestUserInput" ? questionsOf(params)
      : form && threadId ? formOf(params) : null;
    if (!form && !prompt) return false;
    const id = String(request.id);
    if (this.#seen.has(id)) return true;
    if (!this.#adapter.serverRequest(request)) return false;
    this.#seen.add(id);
    const old = this.#held.get(id);
    const signature = JSON.stringify([method, params]);
    if (old && old.signature === signature) {
      old.session.request = request;
      this.#refuseMismatch(old);
      return true;
    }
    // A changed prompt never inherits an earlier choice, even if a restarted relay uses the same id.
    if (old) this.#end(old.place, "settled", t("request.settled"));
    this.#moved.delete(id);
    const state = this.#store.getState();
    const place = placeOf(state, {
      threadId, id, kind: prompt?.kind ?? "form", open: params.trebellOptional === true,
      turnId: text(params.turnId) || null,
      after: text(fields(params.toolCall).toolCallId) || text(params.itemId) || null,
    });
    this.#unplaced.delete(id);
    if (threadId && !place.turnId && state.sync.byThread[threadId] !== "current") {
      const deferred = this.#adapter.deferRequestPlace(threadId, () => this.#locate(this.#store.getState(), place));
      if (!deferred) this.#unplaced.set(id, place);
    }
    if (!prompt) {
      // Older relays sometimes give only an ACP session id. Refuse the form, but never guess a thread for its warning.
      this.#refuse(request, place);
      return true;
    }
    const environment = () => {
      const state = this.#store.getState();
      return state.feed.records[threadId]?.project?.environmentId ?? (text(fields(state.threads.byId[threadId]?.providerMeta).environmentId) || null);
    };
    const session = new RequestSession(request, prompt, environment, this.#validate, (asked, result, line) => {
      if (this.#refuseMismatch(held, true)) return true;
      if (!this.#wire.answer(asked, result)) return false;
      this.#end(place, "answered", line);
      this.#adapter.finishRequest(asked.id, threadId);
      return true;
    });
    const held: Held = { place, session, signature };
    this.#held.set(id, held);
    if (!this.#refuseMismatch(held)) this.#put({ ...place, state: "waiting", session });
    return true;
  }

  // On initialized the relay asks before the first list identifies the owner. A later record or a redelivery can disprove it.
  #refuseMismatch({ place, session }: Held, answering = false): boolean {
    if (!session.request || !session.form?.consent) return false;
    const state = this.#store.getState(), owner = threadOwner(state, place.threadId);
    const { listed, reading, failed } = state.threadList;
    if (owner === "claude" || (owner === null && !answering && (reading || (!listed && !failed)))) return false;
    this.#refuse(session.request, place);
    return true;
  }

  #refuse(request: RpcServerRequest, place: Place): void {
    if (this.#wire.refuse(request, METHOD_NOT_FOUND, FORM_REFUSAL) && place.threadId) {
      this.#end(place, "refused", t("request.form.refused", { server: text(fields(request.params).serverName) }));
    }
    this.#adapter.finishRequest(request.id, place.threadId || null);
  }

  dropped(): void {
    this.#seen.clear();
    for (const held of this.#held.values()) held.session.dropped();
  }

  // On initialized the relay re-asks everything this socket owns before it answers any read. Only then can absence mean handover.
  firstAnswer(): void {
    for (const { place, session } of this.#held.values()) {
      if (session.request) continue;
      const state = this.#store.getState();
      const moved = state.feed.records[place.threadId]?.pending === place.kind;
      this.#end(place, moved ? "moved" : "settled", t(moved ? "request.moved" : "request.settled"));
      // The first read can be the resume, before the feed brings a pending mark the old connection missed.
      if (moved || state.threadList.reading) this.#moved.set(place.id, place);
    }
  }

  dispose(): void {
    this.#unsubscribe();
    for (const held of this.#held.values()) held.session.close();
    this.#held.clear();
  }

  #end(place: Place, state: Exclude<RequestCard["state"], "waiting">, line: string): void {
    const session = this.#held.get(place.id)?.session, words = session?.unsent();
    session?.close();
    this.#held.delete(place.id);
    this.#moved.delete(place.id);
    this.#put({ ...place, state, line });
    if (words) this.#leave(place.threadId, words);
  }

  // An initialized request may predate the resume that names its turn. Pin it once, never to the next turn after an idle read.
  #locate(state: TrebellState, place: Place): void {
    const { threadId, id } = place;
    const now = placeOf(state, place, !this.#held.has(id));
    if (!now.turnId && state.sync.byThread[threadId] !== "current") {
      this.#unplaced.set(id, place);
      return;
    }
    this.#unplaced.delete(id);
    const card = state.requestCards[threadId]?.find(item => item.id === id);
    if (card && now.turnId) this.#put({ ...card, ...now });
  }

  #put(card: RequestCard): void {
    this.#store.setState(({ requestCards }) => {
      const cards = [...(requestCards[card.threadId] ?? [])];
      const index = cards.findIndex(item => item.id === card.id);
      const old = cards[index];
      cards[index < 0 ? cards.length : index] = old?.turnId && !card.turnId && card.state !== "waiting" ? { ...card, turnId: old.turnId, after: old.after } : card;
      return { requestCards: { ...requestCards, [card.threadId]: cards } };
    });
  }
}
