import { useContext, useEffect, useId, useMemo, useRef, useState } from "react";
import { useStore } from "zustand";
import { useHarnessChoices } from "../../app/harness-choices";
import { useTimes } from "../../format/times";
import { pressOnce } from "../../press/press-once";
import type { ConnectionServer } from "../../protocol/wire";
import { Question } from "../../shell/Question";
import { harnessWords } from "../../sidebar/rows";
import marks from "../../sidebar/Sidebar.module.css";
import { useMayPulse } from "../../shell/motion";
import { t, type StringId, type StringValues } from "../../strings/strings";
import { Switch } from "../controls";
import { useEntryKeys } from "../entries";
import { Key } from "../key/Key";
import { MarkedContext } from "../marked";
import type { OwnControl, Parts } from "../parts";
import { ReadState } from "../read";
import { useReads } from "../reads";
import { SaveFailed } from "../SettingRow";
import { settingsValues } from "../values";
import { ServerForm } from "./ServerForm";
import { askServer, connections, givenTo, keyOf, openForm, openServer, refreshConnections, removeServer, serverForm, serverSave, shownNow, turn, turning } from "./servers";
import body from "../SettingsBody.module.css";
import styles from "./Connections.module.css";

// The person's MCP servers (CONNECT-SERVERS-01), one list for every harness: each on a line with what is known of it, which opens for what helps, the
// harnesses that get it, its set-up and its key. Drawing the list asks no server.

type State = ConnectionServer["state"];
const WORD: Readonly<Record<State, StringId>> = {
  off: "harnesses.state.off", unread: "connections.state.unread", starting: "harnesses.state.starting", works: "connections.state.works", "signed-out": "harnesses.state.signedOut", "signing-in": "action.signIn.doing",
  "no-key": "connections.state.noKey", failed: "connections.state.failed",
};
const WHY: Readonly<Record<NonNullable<ConnectionServer["why"]>, StringId>> = {
  "not-set": "connections.why.notSet", "asks-key": "connections.why.asksKey", "key-refused": "connections.why.keyRefused", "no-program": "connections.why.noProgram", ended: "connections.why.ended",
  "timed-out": "connections.why.timedOut", away: "connections.why.away", refused: "connections.why.refused", "not-mcp": "connections.why.notMcp",
};
const MARK: Readonly<Record<State, string>> = { works: "finished", starting: "working", "signing-in": "working", failed: "failed", "no-key": "approval", "signed-out": "approval", off: "none", unread: "none" };
/** What its state means, and what helps. */
function sentenceOf({ state, why, facts }: ConnectionServer): string | null {
  if (why !== null) return t(WHY[why], { ...facts, names: facts.names?.join(", ") ?? "", count: facts.count ?? facts.names?.length ?? 1 } as StringValues);
  return state === "off" ? t("connections.off.about") : state === "unread" ? t("connections.unread.about") : state === "signed-out" ? t("connections.signedOut.about") : null;
}
function whereOf(server: ConnectionServer): string {
  if (server.kind === "program") return server.command.split(/[\\/]/).at(-1) ?? server.command;
  try {
    return new URL(server.url.replace(/\$\{[^}]*\}/g, "x")).host;
  } catch {
    return server.url;
  }
}
/** A web service that wants a key has one field for it. */
const takesKey = (server: ConnectionServer): boolean => server.kind === "web" && (server.why === "asks-key" || server.why === "key-refused" || server.variables.some(({ name, from }) => name === "KEY" && from === "secret"));
type Action = "addKey" | "refresh";
const actionOf = ({ state, why }: ConnectionServer): Action | null => (state === "no-key" && why !== "key-refused" ? "addKey" : state === "failed" ? "refresh" : null);

function ServerKey({ server, unreadable, labelledBy }: { readonly server: ConnectionServer; readonly unreadable: string | null; readonly labelledBy: string }) {
  const { id, name, why, said } = server, kept = server.variables.some(variable => variable.name === "KEY" && variable.from === "secret" && variable.saved);
  return (
    <Key id={`connections.key/${id}`} service={name} labelledBy={labelledBy} off={false} held={{ from: kept ? "here" : null, refused: why === "key-refused" ? (said ?? "") : null, unreadable }}
      way={() => ({ setting: "connections.servers", focus: true })} name={() => ({ id: "connections.servers" })} data={{ "data-tb-server": id }}
      onSave={key => keyOf(id, key)} onRemove={() => keyOf(id, null)} question={{ heading: t("connections.key.removeAsk", { server: name }), children: <p>{t("connections.key.remove", { server: name })}</p> }}
      onTest={async () => {
        await askServer(id);
        const now = connections.store.getState().answer?.servers.find(each => each.id === id);
        return now?.state === "works" ? { ok: true, reason: null } : { ok: now?.why === "key-refused" ? false : null, reason: now?.said ?? (now ? sentenceOf(now) : null) };
      }} />
  );
}

function Opened({ server, name, unreadable }: { readonly server: ConnectionServer; readonly name: string; readonly unreadable: string | null }) {
  const times = useTimes(), id = useId(), choices = useHarnessChoices(), sentence = sentenceOf(server);
  const [asking, setAsking] = useState(false), [failed, setFailed] = useState<string | null>(null), busy = server.state === "starting";
  const refresh = (): void => {
    if (busy) return;
    setFailed(null);
    void askServer(server.id).catch((error: unknown) => setFailed(error instanceof Error ? error.message : String(error)));
  };
  return (
    <div className={styles.panel}>
      {(sentence !== null || server.said !== null) && (
        <p data-tb="connection.about" data-tb-why={server.why ?? undefined}>
          {sentence}
          {server.why === "not-set" && server.variables.some(({ name: each, from }) => from === "computer" && server.facts.names?.includes(each)) && <> {t("connections.variable.restart")}</>}
          {server.said !== null && <span className={styles.said} data-tb="connection.said" data-tb-data="">{server.said}</span>}
        </p>
      )}
      {takesKey(server) && <ServerKey server={server} unreadable={unreadable} labelledBy={name} />}
      <fieldset className={styles.harnesses}>
        <legend>{t("connections.for")}</legend>
        {choices.map(({ harness }) => {
          const own = server.own.includes(harness);
          return (
            <div key={harness} data-tb="connection.for" data-tb-harness={harness}>
              <span><span id={`${id}${harness}`}>{harnessWords(harness)}</span>{own && <small id={`${id}${harness}o`}>{t("connections.for.own", { harness: harnessWords(harness) })}</small>}</span>
              <Switch on={!own && givenTo(server, harness)} option={harness} labelledBy={`${id}${harness} ${name}`} describedBy={own ? `${id}${harness}o` : undefined} off={own} onChange={on => turn(server.id, { for: { [harness]: on } })} />
            </div>
          );
        })}
      </fieldset>
      <p className={styles.setUp} data-tb="connection.setUp" data-tb-data="">{server.kind === "web" ? server.url : [server.command, ...server.args].map(part => (/\s/.test(part) ? `"${part}"` : part)).join(" ")}</p>
      {failed !== null && <p className={body.failure} role="alert"><span data-tb-data="">{failed}</span> <button type="button" data-tb="settings.retry" onClick={pressOnce(refresh)}>{t("action.retry")}</button></p>}
      <div className={styles.buttons}>
        <button type="button" className={body.back} data-tb="connection.edit" onClick={pressOnce(() => openForm(server))}>{t("action.edit")}</button>
        {server.on && <button type="button" className={body.back} data-tb="connection.refresh" aria-disabled={busy || undefined} onClick={pressOnce(refresh)}>{t(busy ? "action.refresh.doing" : "action.refresh")}</button>}
        {server.checkedAtMs !== null && <span className={styles.asked} data-tb="settings.readAt">{t("settings.readAt", { time: times.clock(server.checkedAtMs) })}</span>}
        <button type="button" className={`${body.back} ${styles.last}`} data-tb="settings.remove" onClick={pressOnce(() => setAsking(true))}>{t("action.remove")}</button>
      </div>
      {asking && (
        <Question hook="dialog.removeServer" heading={t("connections.remove", { server: server.name })} confirm={t("action.remove")} onCancel={() => setAsking(false)} onConfirm={() => { setAsking(false); removeServer(server); }}>
          <p>{t("connections.remove.about")}</p>
        </Question>
      )}
    </div>
  );
}

function Row({ held, opened, stop, unreadable }: { readonly held: ConnectionServer; readonly opened: boolean; readonly stop: boolean; readonly unreadable: string | null }) {
  const id = useId(), row = useRef<HTMLLIElement>(null), save = serverSave(held.id), pressed = useStore(turning, state => state[held.id]), server = shownNow(held, pressed);
  const form = useStore(serverForm, state => (state.form?.of === held.id ? state.form : null)), failure = useStore(settingsValues.store, state => state.failed[save] ?? null), marked = useContext(MarkedContext) === save;
  const mark = MARK[server.state], pulses = useMayPulse() && mark === "working", action = actionOf(server);
  useEffect(() => settingsValues.show(save), [save]);
  const back = (): void => { queueMicrotask(() => { if (document.activeElement === document.body) (row.current?.querySelector<HTMLElement>('[data-tb="connection.edit"]') ?? row.current?.querySelector<HTMLElement>("button[aria-expanded]"))?.focus(); }); };
  const act = (): void => {
    if (action === "refresh") return void askServer(server.id).catch(() => {});
    openServer(server.id);
    // A secret that is missing is filled in where the server's variables stand, and a web service's key in its own field.
    const wanted = server.variables.find(({ name, from }) => from === "secret" && name !== "KEY" && server.facts.names?.includes(name));
    if (wanted) openForm(server);
    setTimeout(() => { (wanted ? row.current?.querySelector<HTMLElement>(`[data-tb="connection.variable"][data-tb-name="${CSS.escape(wanted.name)}"] input[data-tb-part="value"]`) : row.current?.querySelector<HTMLElement>('[data-tb="settings.keyField"]'))?.focus(); });
  };
  return (
    <li ref={row} className={styles.row} data-tb="settings.entry" data-tb-entry={server.id} data-tb-state={server.state} data-tb-setting={save} data-tb-marked={marked || undefined}>
      <button type="button" className={styles.facts} tabIndex={stop ? 0 : -1} aria-expanded={opened} onClick={pressOnce(() => openServer(opened ? null : server.id))}>
        <span className={mark === "none" ? `${marks.mark} ${styles.ring}` : marks.mark} data-mark={mark} data-tb-loop={pulses ? "" : undefined} aria-hidden="true" />
        <span id={`${id}n`} className={styles.name} data-tb-data="">{server.name}</span>
        <span>{t(WORD[server.state])}</span>
        <span className={styles.tools}>{server.tools !== null && t("connections.tools", { count: server.tools })}</span>
        <span className={styles.where} data-tb-data="">{whereOf(server)}</span>
      </button>
      {action === null ? <span /> : <button type="button" className={styles.main} data-tb="connection.main" data-tb-action={action} aria-describedby={`${id}n`} onClick={pressOnce(act)}>{t(action === "addKey" ? "harnesses.addKey" : "action.refresh")}</button>}
      <Switch on={server.on} option="on" labelledBy={`${id}n`} off={false} onChange={on => turn(server.id, { on })} />
      {failure && <div className={styles.failed}><SaveFailed failure={failure} onRetry={() => settingsValues.retry(save)} /></div>}
      {opened && (form ? <ServerForm form={form} server={server} labelledBy={`${id}n`} onDone={back} /> : <Opened server={server} name={`${id}n`} unreadable={unreadable} />)}
    </li>
  );
}

function Servers({ labelledBy }: OwnControl) {
  const read = useReads(connections), open = useStore(serverForm, state => state.open), adding = useStore(serverForm, state => (state.form !== null && state.form.of === null ? state.form : null));
  const servers = useMemo(() => read.answer?.servers ?? [], [read.answer]), add = useRef<HTMLButtonElement>(null), box = useRef<HTMLDivElement>(null);
  const [refreshing, setRefreshing] = useState(false), { stop, list } = useEntryKeys(servers.map(({ id }) => id), add);
  const refresh = (): void => {
    if (read.answer === null || read.failed !== null) return void connections.read();
    setRefreshing(true);
    void refreshConnections().catch(() => connections.read()).finally(() => setRefreshing(false));
  };
  const done = (ids: readonly string[] | null): void => {
    queueMicrotask(() => { if (document.activeElement === document.body) (ids?.[0] ? box.current?.querySelector<HTMLElement>(`[data-tb-entry="${CSS.escape(ids[0])}"] > button`) : add.current)?.focus(); });
  };
  return (
    <div ref={box} className={styles.servers} data-tb="settings.list" data-tb-setting="connections.servers">
      <ReadState read={refreshing ? { ...read, reading: true } : read} words={{ reading: t("connections.servers.reading"), failed: t("connections.servers.failed") }} onRead={refresh} />
      {read.answer !== null && servers.length === 0 && !adding && <p className={body.quiet} data-tb="settings.empty">{t("connections.servers.none")}</p>}
      {servers.length > 0 && <ul {...list} className={styles.list} aria-labelledby={labelledBy}>{servers.map(server => <Row key={server.id} held={server} opened={open === server.id} stop={stop === server.id} unreadable={read.answer?.keysUnreadable ?? null} />)}</ul>}
      {adding && <ServerForm form={adding} server={null} onDone={done} />}
      {read.answer !== null && <button ref={add} type="button" className={styles.save} data-tb="settings.add" hidden={adding !== null} onClick={pressOnce(() => { openServer(null); openForm(null); })}>{t("connections.servers.add")}</button>}
    </div>
  );
}

export const CONNECTIONS_PARTS: Readonly<Record<string, Parts>> = { "connections.servers": { Own: Servers } };
