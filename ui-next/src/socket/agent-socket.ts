// The new UI's client of the agent socket (/api/agent/ws, WIRE-SOCKET-01): JSON-RPC as the classic UI speaks it (ui/src/rpc.js). On
// each connection it sends initialize with the classic's params under the new UI's own client name, then trebell/hello
// (WIRE-HELLO-01), then the initialized notification, each after the answer before it. A server without the hello answers -32601,
// and one that speaks none of the window's versions -32602: either is an answer the window takes (the version notice says so), not
// a failed connection. A socket that does not open within 12 s is given up; a dropped one connects again, 500 ms after the first
// failure and backing off to 5 s (WW-TIME-23, WW-TIME-50), and starts classic: it holds no hello answer of the socket before it. The
// hello names the server's requests the window answers, so the server gives it no other; each is answered on the socket it came on, and
// one the app does not take is refused at once (WIRE-REQUEST-01). The client reports its state through onChange, which the app keeps in
// its store.

import { HARNESS_SENDERS, RELAY_THREAD_OWNERS, canViewRelayThreads, harnessSendList } from "../../../src/relay-thread-view.mjs";
import type { ConnectionState } from "../store/store";

export const CLIENT_NAME = "trebell-code-next";
export const CLIENT_TITLE = "Trebell Code";
export const PROTOCOL_VERSION = 1;
/** The features of the protocol's version 1 the window accepts (WIRE-HELLO-01); a frame of one it does not use yet is ignored. */
export const HELLO_FEATURES: readonly string[] = Object.freeze(["timeline", "streamIdentity", "segments", "phases", "submit", "threadFeed", "itemRead", "toolAccess", "harnesses", "jobs", "connections", "usage"]);
/**
 * The server's requests the window answers, by method, which its hello names: the server gives the window only requests of these
 * methods. This list goes with the app's handler, never a bare socket. Unsupported forms get an explicit refusal.
 */
export const ANSWERED_REQUESTS: readonly string[] = Object.freeze(["item/tool/requestApproval", "item/tool/requestUserInput", "mcpServer/elicitation/request", "item/tool/call"]);

export const OPEN_TIMEOUT_MS = 12_000;
export const METHOD_NOT_FOUND = -32601;
export const INVALID_PARAMS = -32602;

/**
 * Why the window refuses a request of the server's it does not answer (WW-REQ-10). The turn that asked reads it (a Native tool call's
 * result, a harness's failed approval), so it says that nothing was done and names no method for a model to repeat.
 */
export const REFUSED_REQUEST_MESSAGE = "This Trebell Code window does not answer this request, so nothing was done.";

// A request that may have to start the thread's harness first waits as long as that start may take, as the classic's do
// (ui/src/rpc.js HARNESS_START_METHODS): any other gets a minute.
const HARNESS_START_METHODS: ReadonlySet<string> = new Set(["turn/start", "thread/start", "thread/resume", "thread/fork", "thread/compact/start", "thread/revert", "review/start", "thread/queue/start", "thread/delegate"]);

/** How long a request may wait for its answer before the window treats it as failed (WIRE-SOCKET-01). */
export function requestTimeoutMs(method: string): number {
  return HARNESS_START_METHODS.has(method) ? 10 * 60_000 : 60_000;
}

/** How long to wait before the next attempt after the nth failure in a row: 500 ms, doubling, at most 5 s. */
export function reconnectDelayMs(failures: number): number {
  return Math.min(5_000, 500 * 2 ** Math.max(0, failures - 1));
}

/** The initialize params: the classic's (ui/src/rpc.js), with the new UI's own client name. */
export function initializeParams(clientVersion: string) {
  return {
    clientInfo: { name: CLIENT_NAME, title: CLIENT_TITLE, version: clientVersion },
    capabilities: {
      experimentalApi: true,
      mcpServerOpenaiFormElicitation: true,
      extensions: { "openai/form": {}, "openai/elicitation": { form: {} } },
    },
  };
}

export interface RpcErrorBody {
  readonly code: number;
  readonly message: string;
  readonly data?: unknown;
}
export interface RpcNotification {
  readonly method: string;
  readonly params?: unknown;
}
export interface RpcServerRequest {
  readonly id: string | number;
  readonly method: string;
  readonly params?: unknown;
}

/** A request the server answered with an error. */
export class RpcAnswerError extends Error {
  readonly code: number;
  readonly data: unknown;
  constructor(method: string, body: RpcErrorBody) {
    super(typeof body.message === "string" && body.message ? body.message : `${method} failed`);
    this.name = "RpcAnswerError";
    this.code = Number(body.code);
    this.data = body.data;
  }
}

/** A request that got no answer in time, or whose socket closed before it was answered. */
export class RpcUnansweredError extends Error {
  readonly reason: "timeout" | "closed";
  constructor(method: string, reason: "timeout" | "closed") {
    super(reason === "timeout" ? `${method} got no answer in time` : `${method} lost its connection`);
    this.name = "RpcUnansweredError";
    this.reason = reason;
  }
}

/** The part of a WebSocket the client uses: the browser's, and in a test any socket shaped like it. */
export interface SocketLike {
  readonly readyState: number;
  send(data: string): void;
  close(): void;
  addEventListener(type: "open" | "close" | "error", listener: () => void): void;
  addEventListener(type: "message", listener: (event: { data: unknown }) => void): void;
}

const OPEN = 1;
// The socket's own requests on each connection (WIRE-SOCKET-01), whose answers it hands to the contract check.
const HANDSHAKE_METHODS: ReadonlySet<string> = new Set(["initialize", "trebell/hello"]);

export interface AgentSocketOptions {
  readonly url: string;
  readonly clientVersion: string;
  readonly accepts?: readonly string[];
  /** A socket names only the methods of the handler installed with it. A bare socket names none. */
  readonly answers?: readonly string[];
  /** The first answer after initialized comes after every request the relay asks this window again. */
  readonly onFirstAnswer?: () => void;
  readonly onChange: (patch: Partial<ConnectionState>) => void;
  readonly onNotification?: (message: RpcNotification) => void;
  /**
   * The server's own requests (approvals, questions, forms, the agent's calls of Trebell's app tools). The relay gives each only to a
   * window whose hello names its method, to one window at a time, takes an answer only from it, and asks another window only once that
   * one closes, so a request a window keeps unanswered waits there: an approval until the page closes, a tool call for 5 minutes. The
   * app returns true for a request it takes, which it then answers with answer() or refuses with refuse(); every other is refused at
   * once with -32601 (WW-REQ-10), and so is every request while the app gives no handler.
   */
  readonly onServerRequest?: (request: RpcServerRequest) => boolean;
  /**
   * Checks the answers to the socket's own requests, initialize's and the hello's, as they came, with the request's method: the
   * development build's check of the wire contract (src/protocol/dev-check.ts). The hello's answer decides which features are on, so
   * it is checked here, where it is read; the answers to the app's requests are checked where the app reads them.
   */
  readonly check?: (message: unknown, method: string) => void;
  readonly createSocket?: (url: string) => SocketLike;
  readonly setTimer?: (run: () => void, ms: number) => unknown;
  readonly clearTimer?: (timer: unknown) => void;
  readonly now?: () => number;
}

interface Pending {
  readonly method: string;
  readonly socket: SocketLike;
  readonly timer: unknown;
  resolve(result: unknown): void;
  reject(error: Error): void;
}

type HelloPatch = Pick<ConnectionState, "hello" | "protocol" | "features" | "relayThreads" | "harnessSends" | "serverProtocols" | "clockOffsetMs"> & { serverVersion?: string };

// This is a grant for this socket only. Never use part of a malformed grant or one with missing stream support.
function relayReaders(protocol: unknown, features: readonly string[], owners: unknown): readonly string[] {
  if (!canViewRelayThreads(protocol, features) || !Array.isArray(owners) || new Set(owners).size !== owners.length) return [];
  return owners.every(owner => RELAY_THREAD_OWNERS.includes(owner)) ? owners : [];
}
function sendGrant(protocol: unknown, features: readonly string[], readers: readonly string[], harnesses: unknown): readonly string[] {
  const granted: readonly string[] = harnessSendList(harnesses);
  return protocol === 1 && features.includes("submit") && granted.every(harness => harness === "native" || readers.includes(harness)) ? granted : [];
}

// What a new socket holds of the hello before its own is answered: nothing, as a window that has not said hello (WIRE-HELLO-01). The
// clock's offset stays, since the server's clock has not moved with the socket.
const NOT_SAID_HELLO: Pick<ConnectionState, "hello" | "protocol" | "features" | "relayThreads" | "harnessSends" | "serverProtocols"> = Object.freeze({
  hello: "waiting",
  protocol: null,
  features: Object.freeze([]),
  relayThreads: Object.freeze([]),
  harnessSends: Object.freeze([]),
  serverProtocols: Object.freeze([]),
});

export class AgentSocket {
  readonly #options: AgentSocketOptions;
  readonly #accepts: readonly string[];
  readonly #answers: readonly string[];
  readonly #setTimer: (run: () => void, ms: number) => unknown;
  readonly #clearTimer: (timer: unknown) => void;
  readonly #now: () => number;
  readonly #pending = new Map<number, Pending>();
  // The socket each request of the server's came on, until it is answered: the relay takes its answer from that socket alone.
  readonly #asked = new WeakMap<RpcServerRequest, SocketLike>();
  #socket: SocketLike | null = null;
  #ready = false;
  #awaitingFirstAnswer = false;
  #failures = 0;
  #nextId = 1;
  #retry: unknown = null;
  #started = false;
  #stopped = false;

  constructor(options: AgentSocketOptions) {
    this.#options = options;
    this.#accepts = [...(options.accepts ?? HELLO_FEATURES)];
    this.#answers = [...(options.answers ?? [])];
    this.#setTimer = options.setTimer ?? ((run, ms) => setTimeout(run, ms));
    this.#clearTimer = options.clearTimer ?? (timer => clearTimeout(timer as ReturnType<typeof setTimeout>));
    this.#now = options.now ?? (() => Date.now());
  }

  /** Whether the handshake is through on the present socket. */
  get ready(): boolean {
    return this.#ready && this.#socket?.readyState === OPEN;
  }

  start(): void {
    if (this.#started) return;
    this.#started = true;
    this.#connect();
  }

  /** Closes the socket for good: no further attempt follows. */
  stop(): void {
    this.#stopped = true;
    if (this.#retry !== null) this.#clearTimer(this.#retry);
    this.#retry = null;
    const socket = this.#socket;
    if (socket) socket.close();
    else this.#options.onChange({ status: "stopped", relayThreads: [], harnessSends: [] });
  }

  /** A request on the connected socket, answered with its result; it fails at once while the socket is not ready. */
  request(method: string, params: unknown = {}): Promise<unknown> {
    const socket = this.#socket;
    if (!socket || !this.ready) return Promise.reject(new RpcUnansweredError(method, "closed"));
    return this.#send(socket, method, params);
  }

  /** A notification on the connected socket, dropped while it is not ready. */
  notify(method: string, params: unknown = {}): void {
    if (this.#socket && this.ready) this.#write(this.#socket, { method, params });
  }

  /** Answers a request of the server's on the socket it came on; false when that socket has closed or the request was answered. */
  answer(request: RpcServerRequest, result: unknown): boolean {
    return this.#reply(request, { id: request.id, result });
  }

  /** Refuses a request of the server's on the socket it came on, with the error's code and message; false as answer() says. */
  refuse(request: RpcServerRequest, code: number, message: string): boolean {
    return this.#reply(request, { id: request.id, error: { code, message } });
  }

  // A request is answered once, and only on the socket it came on. A socket that closed took its requests with it: the relay asks an
  // approval, a question or a form again of another window, and fails a tool call, which may have run.
  #reply(request: RpcServerRequest, message: object): boolean {
    const socket = this.#asked.get(request);
    if (!socket || socket !== this.#socket || socket.readyState !== OPEN) return false;
    this.#asked.delete(request);
    try {
      this.#write(socket, message);
      return true;
    } catch {
      // No reply went out. Reconnect for a fresh delivery, including requests refused without a card.
      if (socket.readyState === OPEN) socket.close();
      return false;
    }
  }

  #connect(): void {
    this.#retry = null;
    if (this.#stopped) return;
    this.#ready = false;
    this.#options.onChange({ status: "connecting", attempt: this.#failures, ...NOT_SAID_HELLO });
    let socket: SocketLike;
    try {
      socket = (this.#options.createSocket ?? (url => new WebSocket(url)))(this.#options.url);
    } catch (error) {
      this.#failed(error);
      return;
    }
    this.#socket = socket;
    const opening = this.#setTimer(() => {
      if (this.#socket === socket && socket.readyState !== OPEN) socket.close();
    }, OPEN_TIMEOUT_MS);
    socket.addEventListener("open", () => {
      this.#clearTimer(opening);
      void this.#handshake(socket);
    });
    socket.addEventListener("message", event => this.#receive(socket, event.data));
    socket.addEventListener("close", () => {
      this.#clearTimer(opening);
      this.#closed(socket);
    });
    // An error is always followed by close, which handles it.
    socket.addEventListener("error", () => {});
  }

  async #handshake(socket: SocketLike): Promise<void> {
    try {
      this.#options.onChange({ status: "initializing" });
      await this.#send(socket, "initialize", initializeParams(this.#options.clientVersion));
      if (this.#socket !== socket) return;
      this.#options.onChange({ status: "hello" });
      const hello = await this.#hello(socket);
      if (this.#socket !== socket) return;
      this.#write(socket, { method: "initialized", params: {} });
      this.#ready = true;
      this.#awaitingFirstAnswer = true;
      this.#failures = 0;
      this.#options.onChange({ status: "ready", attempt: 0, error: null, ...hello });
    } catch (error) {
      // A handshake the server refused, or one cut short, ends this socket; its close starts the next attempt.
      if (this.#socket !== socket) return;
      this.#options.onChange({ error: error instanceof Error ? error.message : String(error) });
      socket.close();
    }
  }

  async #hello(socket: SocketLike): Promise<HelloPatch> {
    try {
      const result = await this.#send(socket, "trebell/hello", { protocol: PROTOCOL_VERSION, accepts: [...this.#accepts], answers: [...this.#answers], harnessSends: [...HARNESS_SENDERS] });
      const answeredAt = this.#now();
      const answer = (result ?? {}) as { protocol?: unknown; features?: unknown; relayThreads?: unknown; harnessSends?: unknown; server?: { version?: unknown } | null; serverNowMs?: unknown };
      const features = Array.isArray(answer.features) ? answer.features.filter((feature): feature is string => typeof feature === "string" && this.#accepts.includes(feature)) : [];
      const relayThreads = relayReaders(answer.protocol, features, answer.relayThreads);
      const harnessSends = sendGrant(answer.protocol, features, relayThreads, answer.harnessSends);
      const patch: HelloPatch = {
        hello: "answered",
        protocol: typeof answer.protocol === "number" ? answer.protocol : null,
        features, relayThreads, harnessSends,
        serverProtocols: [],
        clockOffsetMs: typeof answer.serverNowMs === "number" && Number.isFinite(answer.serverNowMs) ? answer.serverNowMs - answeredAt : null,
      };
      return typeof answer.server?.version === "string" ? { ...patch, serverVersion: answer.server.version } : patch;
    } catch (error) {
      if (error instanceof RpcAnswerError && error.code === METHOD_NOT_FOUND) {
        return { hello: "noHello", protocol: null, features: [], relayThreads: [], harnessSends: [], serverProtocols: [], clockOffsetMs: null };
      }
      if (error instanceof RpcAnswerError && error.code === INVALID_PARAMS) {
        const spoken = (error.data as { protocols?: unknown } | null | undefined)?.protocols;
        const serverProtocols = Array.isArray(spoken) ? spoken.filter((version): version is number => typeof version === "number") : [];
        return { hello: "otherVersion", protocol: null, features: [], relayThreads: [], harnessSends: [], serverProtocols, clockOffsetMs: null };
      }
      throw error;
    }
  }

  #send(socket: SocketLike, method: string, params: unknown): Promise<unknown> {
    const id = this.#nextId++;
    return new Promise((resolve, reject) => {
      const timer = this.#setTimer(() => {
        if (!this.#pending.delete(id)) return;
        reject(new RpcUnansweredError(method, "timeout"));
      }, requestTimeoutMs(method));
      this.#pending.set(id, { method, socket, timer, resolve, reject });
      try {
        this.#write(socket, { id, method, params });
      } catch (error) {
        this.#clearTimer(timer);
        this.#pending.delete(id);
        reject(error instanceof Error ? error : new Error(String(error)));
      }
    });
  }

  #write(socket: SocketLike, message: object): void {
    socket.send(JSON.stringify(message));
  }

  #receive(socket: SocketLike, data: unknown): void {
    if (this.#socket !== socket) return;
    let message: unknown;
    try {
      message = JSON.parse(String(data));
    } catch {
      return;
    }
    if (message === null || typeof message !== "object") return;
    const frame = message as { id?: unknown; method?: unknown; params?: unknown; result?: unknown; error?: unknown };
    const hasId = Object.prototype.hasOwnProperty.call(frame, "id");
    if (typeof frame.method === "string") {
      if (hasId && (typeof frame.id === "string" || typeof frame.id === "number")) this.#serverRequest(socket, Object.freeze({ id: frame.id, method: frame.method, params: frame.params }));
      else if (!hasId) this.#options.onNotification?.({ method: frame.method, params: frame.params });
      return;
    }
    if (!hasId || typeof frame.id !== "number") return;
    const pending = this.#pending.get(frame.id);
    if (!pending || pending.socket !== socket) return;
    this.#pending.delete(frame.id);
    this.#clearTimer(pending.timer);
    if (frame.error !== undefined && frame.error !== null) pending.reject(new RpcAnswerError(pending.method, frame.error as RpcErrorBody));
    else pending.resolve(frame.result);
    if (!HANDSHAKE_METHODS.has(pending.method)) {
      if (this.#awaitingFirstAnswer) {
        this.#awaitingFirstAnswer = false;
        this.#options.onFirstAnswer?.();
      }
      return;
    }
    try {
      this.#options.check?.(message, pending.method);
    } catch {
      // The check tells the developer what does not match; it never stops the handshake.
    }
  }

  // The app is offered the request first; one it does not take is refused at once, so it never waits on this window (WW-REQ-10).
  #serverRequest(socket: SocketLike, request: RpcServerRequest): void {
    this.#asked.set(request, socket);
    let taken = false;
    try {
      taken = this.#options.onServerRequest?.(request) === true;
    } catch {
      // A handler that fails has not taken the request, so it is refused below like any other.
    }
    if (!taken) this.refuse(request, METHOD_NOT_FOUND, REFUSED_REQUEST_MESSAGE);
  }

  #closed(socket: SocketLike): void {
    if (this.#socket !== socket) return;
    this.#socket = null;
    this.#ready = false;
    for (const [id, pending] of this.#pending) {
      if (pending.socket !== socket) continue;
      this.#pending.delete(id);
      this.#clearTimer(pending.timer);
      pending.reject(new RpcUnansweredError(pending.method, "closed"));
    }
    this.#failed(null);
  }

  #failed(error: unknown): void {
    if (this.#stopped) {
      this.#options.onChange({ status: "stopped", relayThreads: [], harnessSends: [] });
      return;
    }
    this.#failures += 1;
    this.#options.onChange({ status: "dropped", relayThreads: [], harnessSends: [], attempt: this.#failures, ...(error ? { error: error instanceof Error ? error.message : String(error) } : {}) });
    this.#retry = this.#setTimer(() => this.#connect(), reconnectDelayMs(this.#failures));
  }
}
