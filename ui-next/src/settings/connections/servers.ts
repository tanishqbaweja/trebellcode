import { createStore } from "zustand/vanilla";
import type { ConnectionServer, ConnectionsResult } from "../../protocol/wire";
import { pushed } from "../../socket/pushed";
import { createReads } from "../reads";
import { savers, settingsValues } from "../values";
import { halfFilled, settingsWindow } from "../window";
import type { TypedHeader, TypedServer, TypedVariable } from "./put-in";

// The person's MCP servers as this window knows them (CONNECT-SERVERS-01, CONNECT-SERVER-01, CONNECT-KEYS-01): the list with what is known of each,
// one change of one server at a time, and the form that adds or edits one. The server alone writes the list, and tells of each change of it.

const ROUTE = "/api/connections";
/** A change the server refused: which field is wrong, by its code, with what the sentence names. */
export class Refused extends Error {
  readonly code: string | null;
  readonly field: string | null;
  readonly facts: Readonly<Record<string, unknown>>;
  readonly reason: string | null;
  readonly kept: boolean;
  constructor(message: string, answer: Readonly<Record<string, unknown>>) {
    super(message);
    this.code = typeof answer["code"] === "string" ? answer["code"] : null;
    this.field = typeof answer["field"] === "string" ? answer["field"] : null;
    this.facts = (answer["facts"] ?? {}) as Readonly<Record<string, unknown>>;
    this.reason = typeof answer["reason"] === "string" ? answer["reason"] : null;
    this.kept = answer["kept"] === true;
  }
}
async function ask(url: string, body?: unknown): Promise<Readonly<Record<string, unknown>>> {
  const response = await fetch(url, body === undefined ? { headers: { accept: "application/json" } } : { method: "POST", headers: { "content-type": "application/json", accept: "application/json" }, body: JSON.stringify(body) });
  const answer = (await response.json().catch(() => null)) as Readonly<Record<string, unknown>> | null;
  if (!response.ok) throw new Refused(typeof answer?.["error"] === "string" ? answer["error"] : String(response.status), answer ?? {});
  return answer ?? {};
}

// What was told of a server while a read was on its way is newer than what that read says of it.
const told = new Map<string, { readonly at: number; readonly server: ConnectionServer }>();
let clock = 0;
export const connections = createReads(async (): Promise<ConnectionsResult> => {
  const began = ++clock, answer = (await ask(ROUTE)) as unknown as ConnectionsResult;
  return { ...answer, servers: answer.servers.map(server => { const newer = told.get(server.id); return newer && newer.at > began ? newer.server : server; }) };
});
// The search of Settings finds a server by its name, also one that was added a moment ago.
connections.store.subscribe(({ answer }, before) => { if (answer !== null && answer !== before.answer) settingsValues.keep("agentServers", answer.servers); });
/** Takes one server as it is now, from an answer or a push. */
export function learnServer(server: ConnectionServer): void {
  told.set(server.id, { at: ++clock, server });
  connections.store.setState(({ answer }) => (answer === null ? {} : { answer: { ...answer, servers: answer.servers.some(({ id }) => id === server.id) ? answer.servers.map(held => (held.id === server.id ? server : held)) : [...answer.servers, server] } }));
}
/** trebell/connection/changed: one server, or that the list is another one. A list nobody looked at is read as it is opened. */
export function connectionChanged(params: unknown): void {
  const { server, list } = (params ?? {}) as { readonly server?: ConnectionServer; readonly list?: true };
  if (server) learnServer(server);
  else if (list && connections.store.getState().answer !== null) void connections.read();
}
pushed.set("trebell/connection/changed", connectionChanged);
/** Asks every server that is on, and shows what was known until each answers. */
export async function refreshConnections(): Promise<void> {
  const began = ++clock, answer = (await ask(`${ROUTE}?refresh=1`)) as unknown as ConnectionsResult;
  for (const server of answer.servers) if ((told.get(server.id)?.at ?? 0) < began) learnServer(server);
  connections.store.setState(({ answer: held }) => ({ readAtMs: Date.now(), answer: held && { ...held, keysUnreadable: answer.keysUnreadable } }));
}
/** Asks one server now. */
export async function askServer(id: string): Promise<void> {
  learnServer((await ask(`${ROUTE}/offers?id=${encodeURIComponent(id)}&refresh=1`))["server"] as ConnectionServer);
}
async function change(body: Readonly<Record<string, unknown>>): Promise<ConnectionServer> {
  const began = ++clock, server = (await ask(ROUTE, body))["server"] as ConnectionServer;
  // Every change ends in a word to all windows. One that came before this answer is the newer of the two: a server can have been asked meanwhile.
  if ((told.get(server.id)?.at ?? 0) < began) learnServer(server);
  return server;
}

// ---- A switch, saved as every setting is: shown at once, with its failure in its row or in a notice
interface Turn {
  readonly id: string;
  readonly fields: { readonly on?: boolean; readonly for?: Readonly<Record<string, boolean>> };
}
/** What was pressed and is not saved yet, by the server. */
export const turning = createStore<Readonly<Record<string, Turn["fields"] | undefined>>>(() => ({}));
export const serverSave = (id: string): string => `connections.servers/${id}`;
savers["agentServer"] = async value => {
  const { id, remove = false, fields } = value as { readonly id: string; readonly remove?: boolean; readonly fields?: Turn["fields"] };
  if (!remove) return void await change({ action: "set", id, fields });
  await ask(ROUTE, { action: "remove", id });
  told.delete(id);
  connections.store.setState(({ answer }) => (answer === null ? {} : { answer: { ...answer, servers: answer.servers.filter(server => server.id !== id) } }));
};
export function turn(id: string, fields: Turn["fields"]): void {
  const before = turning.getState()[id], next = { ...before, ...fields, ...(before?.for || fields.for ? { for: { ...before?.for, ...fields.for } } : {}) };
  turning.setState({ [id]: next });
  settingsValues.saveAll([{ id: serverSave(id), name: "connections.servers", alone: true, patch: { agentServer: { id, fields: next } } }]);
}
settingsValues.store.subscribe(({ saving }, before) => {
  if (saving === before.saving) return;
  for (const id of Object.keys(turning.getState())) if (saving[serverSave(id)] === undefined && before.saving[serverSave(id)] !== undefined) turning.setState({ [id]: undefined });
});
/** A server as it shows: with what was just pressed. */
export const shownNow = (server: ConnectionServer, pressed: Turn["fields"] | undefined): ConnectionServer =>
  (pressed ? { ...server, on: pressed.on ?? server.on, for: { ...server.for, ...pressed.for }, state: (pressed.on ?? server.on) ? (server.state === "off" ? "unread" : server.state) : "off" } : server);
export const givenTo = (server: ConnectionServer, harness: string): boolean => server.for[harness] ?? server.rest;

// ---- What is open, and the form
export interface ServerForm {
  /** The server it changes, or null for one to add. */
  readonly of: string | null;
  /** What was put in, as it was typed. */
  readonly put: string;
  /** What was found in it. Several are added together, each with its tick. */
  readonly found: readonly TypedServer[];
  readonly ticked: readonly boolean[];
  readonly server: TypedServer | null;
  /** Whether what stands under More shows. */
  readonly more: boolean;
  readonly refused: Refused | null;
  /** Why it could not be saved otherwise. */
  readonly failed: string | null;
  readonly saving: boolean;
}
const NEW: ServerForm = { of: null, put: "", found: [], ticked: [], server: null, more: false, refused: null, failed: null, saving: false };
export const serverForm = createStore<{ readonly open: string | null; readonly form: ServerForm | null; readonly began: ServerForm | null }>(() => ({ open: null, form: null, began: null }));
const HALF = "agent-server";
/** A server's set-up as the form shows it. Of a secret it has nothing but the name. */
export const typedOf = (server: ConnectionServer): TypedServer => ({
  kind: server.kind, name: server.name, variables: server.variables.map((variable): TypedVariable => ({ name: variable.name, from: variable.from, value: variable.from === "value" ? variable.value : "" })),
  ...(server.kind === "web" ? { url: server.url, headers: server.headers as readonly TypedHeader[], command: "", args: [], folder: "" } : { url: "", headers: [], command: server.command, args: server.args, folder: server.folder ?? "" }),
});
/** Opens a server's row, or with null closes the one that is open. */
export const openServer = (id: string | null): void => { closeForm(); serverForm.setState({ open: id }); };
export function openForm(server: ConnectionServer | null): void {
  const typed = server && typedOf(server), form: ServerForm = server === null ? NEW : { ...NEW, of: server.id, server: typed, more: typed!.folder !== "" || typed!.headers.length > 0 };
  halfFilled.delete(HALF);
  serverForm.setState(({ open }) => ({ open: server?.id ?? open, form, began: form }));
}
export function changeForm(patch: Partial<ServerForm>): void {
  const { form, began } = serverForm.getState();
  if (!form || !began) return;
  const next = { ...form, ...patch }, touched = next.put !== began.put || JSON.stringify(next.server) !== JSON.stringify(began.server);
  serverForm.setState({ form: next });
  if (touched) halfFilled.set(HALF, () => ({ setting: "connections.servers", focus: true }));
  else halfFilled.delete(HALF);
}
export const changeTyped = (patch: Partial<TypedServer>): void => {
  const { form } = serverForm.getState();
  // What was refused is said until something is changed.
  if (form?.server) changeForm({ server: { ...form.server, ...patch }, refused: null, failed: null });
};
export function closeForm(): void {
  halfFilled.delete(HALF);
  serverForm.setState({ form: null, began: null });
}
settingsWindow.subscribe(({ open }, before) => { if (open === null && before.open !== null) { closeForm(); serverForm.setState({ open: null }); } });

/** What of a server goes to the server: a field the other kind has is left out, and so is an empty line. */
function sentOf({ kind, name, command, args, folder, url, headers, variables }: TypedServer): Readonly<Record<string, unknown>> {
  return {
    name, kind, variables: variables.filter(variable => variable.name !== "" || variable.value !== "").map(({ name: own, from, value }) => (from === "value" || (from === "secret" && value !== "") ? { name: own, from, value } : { name: own, from })),
    ...(kind === "web" ? { url, headers: headers.filter(header => header.name !== "" || header.value !== "") } : { command, args: args.filter(arg => arg !== ""), folder: folder || null }),
  };
}
/** Saves the form: {ids} of what is saved, or null with what was refused in it. */
export async function saveForm(): Promise<readonly string[] | null> {
  const { form } = serverForm.getState();
  if (!form || form.saving) return null;
  const several = form.of === null && form.found.length > 1, all = several ? form.found.filter((_server, at) => form.ticked[at]) : form.server ? [form.server] : [];
  if (all.length === 0) return null;
  changeForm({ saving: true, refused: null, failed: null });
  const ids: string[] = [];
  try {
    for (const server of all) {
      const { kind: _kind, ...fields } = sentOf(server);
      ids.push((await change(form.of === null ? { action: "add", server: sentOf(server) } : { action: "set", id: form.of, fields })).id);
    }
  } catch (error) {
    // Those that were added are in the list. The one that was refused stands in the form, with the ones after it.
    const left = several ? all.slice(ids.length) : [], refused = error instanceof Refused && error.code !== null && error.code !== "keys-unreadable" ? error : null;
    changeForm({ saving: false, refused, failed: refused ? null : error instanceof Error ? error.message : String(error), ...(several ? { found: left, ticked: left.map(() => true), server: left[0] ?? null } : {}) });
    return null;
  }
  closeForm();
  if (form.of === null && ids.length === 1) serverForm.setState({ open: ids[0]! });
  return ids;
}
/** Takes a server away for good. Its row says why where that fails, or a notice once Settings is closed. */
export const removeServer = ({ id, name }: ConnectionServer): void =>
  settingsValues.saveAll([{ id: serverSave(id), name: "connections.servers", alone: true, fails: { id: "connections.removeFailed", values: { server: name } }, patch: { agentServer: { id, remove: true } } }]);
/** Tries a web service's key and keeps it once the service took it, or with null takes the saved one away. */
export const keyOf = async (id: string, value: string | null): Promise<void> => { await change({ action: "key", id, value }); };
