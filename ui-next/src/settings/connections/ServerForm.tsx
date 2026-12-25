import { useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import { CaretDownIcon } from "@phosphor-icons/react/dist/csr/CaretDown";
import { CaretRightIcon } from "@phosphor-icons/react/dist/csr/CaretRight";
import { pressOnce } from "../../press/press-once";
import type { ConnectionServer } from "../../protocol/wire";
import { t, type StringId, type StringValues } from "../../strings/strings";
import { useSlow } from "../read";
import { SaveFailed } from "../SettingRow";
import { Variables } from "../variables/Variables";
import { readPutIn, type TypedHeader, type TypedServer } from "./put-in";
import { changeForm, changeTyped, closeForm, saveForm, type Refused, type ServerForm as Typed } from "./servers";
import body from "../SettingsBody.module.css";
import styles from "./Connections.module.css";

// The form of one MCP server (CONNECT-SERVER-01): what a server's own page gives is put in, the rest fills itself in from it, and everything can be
// changed before Save. The server says what cannot be used, by its field, and what was typed stays.

type FieldName = "name" | "url" | "command" | "args" | "headers" | "variables";
/** What is said of a refusal, by its code. */
const WORDS: Readonly<Record<string, StringId>> = {
  "nothing-found": "connections.bad.nothing", "no-name": "connections.bad.noName", "name-taken": "connections.bad.nameTaken", "name-own": "connections.bad.nameOwn", "bad-address": "harnesses.env.server.bad",
  "address-has-key": "connections.bad.addressKey", "no-command": "connections.bad.noProgram", "option-secret": "connections.bad.optionKey", "header-secret": "connections.bad.headerKey", "no-variable": "connections.bad.noVariable",
  "bad-variable": "harnesses.env.variable.bad", "name-needs-secret": "harnesses.env.variable.needsSecret", "value-needs-secret": "harnesses.env.variable.valueNeedsSecret", "too-many": "connections.bad.tooMany",
};
const namesIn = (refused: Refused): readonly string[] => (Array.isArray(refused.facts["names"]) ? (refused.facts["names"] as readonly string[]) : []);
function wordsOf(refused: Refused): string {
  const id = refused.code === null ? undefined : WORDS[refused.code], names = namesIn(refused);
  return id === undefined ? refused.message : t(id, { ...refused.facts, names: names.join(", "), count: names.length } as StringValues);
}

/** Text of several lines that grows with what stands in it, one for each option. */
function Lines({ id, name, value, most, off, wrong, describedBy, hint, onChange }: {
  readonly id: string; readonly name: string; readonly value: string; readonly most: number; readonly off: boolean; readonly wrong: boolean; readonly describedBy: string; readonly hint?: string;
  readonly onChange: (value: string) => void;
}) {
  return <textarea id={id} rows={Math.min(most, Math.max(1, value.split("\n").length))} autoComplete="off" spellCheck={false} data-tb="connection.field" data-tb-field={name} value={value} readOnly={off} aria-invalid={wrong || undefined} aria-describedby={describedBy} placeholder={hint} onChange={event => onChange(event.currentTarget.value)} />;
}

function Headers({ rows, off, onChange }: { readonly rows: readonly TypedHeader[]; readonly off: boolean; readonly onChange: (rows: readonly TypedHeader[]) => void }) {
  const change = (at: number, patch: Partial<TypedHeader>): void => onChange(rows.map((row, place) => (place === at ? { ...row, ...patch } : row)));
  return (
    <div className={styles.headers}>
      {rows.map((row, at) => (
        <div key={at} data-tb="connection.header">
          <input type="text" aria-label={t("settings.field.name")} autoComplete="off" spellCheck={false} data-tb-part="name" value={row.name} readOnly={off} onChange={event => change(at, { name: event.currentTarget.value })} />
          <input type="text" aria-label={t("harnesses.env.variable.value")} autoComplete="off" spellCheck={false} data-tb-part="value" value={row.value} readOnly={off} onChange={event => change(at, { value: event.currentTarget.value })} />
          <button type="button" className={body.back} aria-label={`${t("action.remove")} ${row.name}`} aria-disabled={off || undefined} onClick={pressOnce(() => { if (!off) onChange(rows.filter((_row, place) => place !== at)); })}>{t("action.remove")}</button>
        </div>
      ))}
      <button type="button" className={body.link} data-tb="connection.addHeader" aria-disabled={off || undefined} onClick={pressOnce(() => { if (!off) onChange([...rows, { name: "", value: "" }]); })}>{t("connections.field.headers.add")}</button>
    </div>
  );
}

/** server: the one the form changes, or null for one to add. onDone: the ids of what was saved, or null where it was left. */
export function ServerForm({ form, server, labelledBy, onDone }: { readonly form: Typed; readonly server: ConnectionServer | null; readonly labelledBy?: string | undefined; readonly onDone: (ids: readonly string[] | null) => void }) {
  const id = useId(), box = useRef<HTMLFormElement>(null);
  const { put, found, ticked, server: typed, more, refused, failed, saving } = form, slow = useSlow(saving), several = found.length > 1;
  // That nothing was found in what was put in is said once the field is left, not while the person still types.
  const [left, setLeft] = useState(false);
  const kind = useMemo(() => readPutIn(put).kind, [put]), nothing = left && put.trim() !== "" && kind === "none";
  const saved = useMemo(() => new Set((server?.variables ?? []).flatMap(variable => (variable.from === "secret" && variable.saved ? [variable.name] : []))), [server]);
  const set = useMemo(() => new Map((server?.variables ?? []).flatMap(variable => (variable.from === "computer" ? [[variable.name, variable.set] as const] : []))), [server]);
  const at = refused?.field as FieldName | null | undefined, hidden = at === "headers" || (refused !== null && refused.field === "folder");
  useLayoutEffect(() => { box.current!.querySelector<HTMLElement>("textarea, input")?.focus(); }, []);
  // What was refused comes into view, with the keyboard in its field.
  useLayoutEffect(() => {
    if (refused === null) return;
    const names = namesIn(refused), into = refused.field === "variables" ? box.current!.querySelector<HTMLElement>(names[0] ? `[data-tb="connection.variable"][data-tb-name="${CSS.escape(names[0])}"] input` : '[data-tb="connection.variable"] input') : box.current!.querySelector<HTMLElement>(`[data-tb-field="${refused.field ?? "name"}"]`);
    into?.focus({ preventScroll: true });
    (box.current!.querySelector('[data-tb="settings.fieldError"]') ?? into)?.scrollIntoView({ block: "nearest" });
  }, [refused]);

  const typePut = (text: string): void => {
    const read = readPutIn(text), several = read.servers.length > 1;
    setLeft(false);
    // JSON can hold secrets. They stand under Variables from here on, and nowhere else, so what was pasted does not stay.
    changeForm({ put: read.kind === "json" ? "" : text, found: read.servers, ticked: read.servers.map(() => true), server: several ? null : (read.servers[0] ?? null), more: (read.servers[0]?.headers.length ?? 0) > 0 || (read.servers[0]?.folder ?? "") !== "", refused: null, failed: null });
  };
  const send = (): void => {
    setLeft(true);
    void saveForm().then(ids => { if (ids) onDone(ids); });
  };
  const leave = (): void => {
    closeForm();
    onDone(null);
  };
  const wrong = (field: FieldName) => (at === field && refused ? <p className={styles.wrong} data-tb="settings.fieldError" data-tb-field={field}>{wordsOf(refused)}</p> : null);
  const field = (name: FieldName, words: StringId, control: (props: { readonly id: string; readonly describedBy: string; readonly wrong: boolean }) => React.ReactNode, under?: React.ReactNode) => (
    <div>
      <label htmlFor={`${id}${name}`}>{t(words)}</label>
      {control({ id: `${id}${name}`, describedBy: `${id}${name}s`, wrong: at === name })}
      <div id={`${id}${name}s`} role="status">{wrong(name) ?? under}</div>
    </div>
  );
  const text = (name: "name" | "url" | "command" | "folder", words: StringId, value: string, under?: React.ReactNode, hint?: string, most?: number) => field(name as FieldName, words, props => (
    <input id={props.id} type="text" autoComplete="off" spellCheck={false} maxLength={most} placeholder={hint} data-tb="connection.field" data-tb-field={name} value={value} readOnly={saving} aria-invalid={props.wrong || undefined} aria-describedby={props.describedBy}
      onChange={event => changeTyped({ [name]: event.currentTarget.value })} />
  ), under);
  const seen = typed?.kind === "program" && typed.args.some(arg => typed.variables.some(({ name, from }) => from === "secret" && arg.includes(`\${${name}}`)));
  const chosen = ticked.filter(Boolean).length, ready = several ? chosen > 0 : typed !== null, shown = more || hidden, Caret = shown ? CaretDownIcon : CaretRightIcon;
  const fields = (one: TypedServer) => (
    <>
      <div className={styles.lines}>
        {text("name", "settings.field.name", one.name, undefined, undefined, 60)}
        {one.kind === "web" ? text("url", "settings.field.address", one.url) : (
          <>
            {text("command", "harnesses.env.program", one.command, t("connections.field.program.about"))}
            {field("args", "connections.field.options", props => <Lines {...props} name="args" most={8} value={one.args.join("\n")} off={saving} onChange={value => changeTyped({ args: value === "" ? [] : value.split("\n") })} />, <>{t("harnesses.env.options.about")}{seen && <> {t("connections.field.options.seen")}</>}</>)}
          </>
        )}
        <div>
          <span id={`${id}v`}>{t("harnesses.env.variables")}</span>
          <div role="group" aria-labelledby={`${id}v`} data-tb-field="variables">
            <Variables rows={one.variables} saved={saved} set={set} wrong={at === "variables" && refused ? namesIn(refused) : []} off={saving} onChange={variables => changeTyped({ variables })} />
            {wrong("variables")}
          </div>
        </div>
        {shown && (one.kind === "web" ? (
          <div>
            <span id={`${id}h`}>{t("connections.field.headers")}</span>
            <div role="group" aria-labelledby={`${id}h`} data-tb-field="headers" tabIndex={-1}><Headers rows={one.headers} off={saving} onChange={headers => changeTyped({ headers })} />{wrong("headers")}</div>
          </div>
        ) : text("folder", "connections.field.folder", one.folder, undefined, t("connections.field.folder.own")))}
      </div>
      <button type="button" className={styles.fold} data-tb="connection.more" aria-expanded={shown} onClick={pressOnce(() => changeForm({ more: !shown }))}><Caret aria-hidden="true" focusable="false" />{t("settings.more")}</button>
    </>
  );
  return (
    <form ref={box} className={styles.form} data-tb="settings.form" aria-labelledby={labelledBy} aria-label={labelledBy === undefined ? t("connections.servers.add") : undefined} onSubmit={event => { event.preventDefault(); send(); }} onKeyDown={event => {
      if (event.key !== "Escape" || event.nativeEvent.isComposing) return;
      event.preventDefault();
      event.stopPropagation();
      if (!event.repeat) leave();
    }}>
      {server === null && (
        <div className={styles.lines}>
          <div>
            <label htmlFor={`${id}p`}>{t("connections.putIn")}</label>
            <textarea id={`${id}p`} rows={Math.min(6, Math.max(1, put.split("\n").length))} autoComplete="off" spellCheck={false} data-tb="connection.putIn" data-tb-kind={typed !== null && put === "" ? "json" : several ? "json" : kind} value={put} readOnly={saving} aria-invalid={nothing || undefined} aria-describedby={`${id}ps`}
              onChange={event => typePut(event.currentTarget.value)} onBlur={() => setLeft(true)} onKeyDown={event => {
                // Enter goes on, as in a field of one line, and Shift+Enter breaks the line.
                if (event.key !== "Enter" || event.shiftKey || event.nativeEvent.isComposing) return;
                event.preventDefault();
                setLeft(true);
                if (!event.repeat && ready) box.current?.querySelector<HTMLElement>('[data-tb-field="name"], [data-tb="connection.found"] input')?.focus();
              }} />
            <div id={`${id}ps`} role="status">{nothing ? <p className={styles.wrong} data-tb="settings.fieldError" data-tb-field="putIn">{t("connections.bad.nothing")}</p> : t("connections.putIn.about")}</div>
          </div>
        </div>
      )}
      {several ? (
        <fieldset className={styles.found} data-tb="connection.found">
          <legend>{t("connections.putIn.found", { count: found.length })}</legend>
          {found.map((one, place) => (
            <label key={place}>
              <input type="checkbox" checked={ticked[place] === true} disabled={saving} onChange={event => { const on = event.currentTarget.checked; changeForm({ ticked: ticked.map((held, which) => (which === place ? on : held)) }); }} />
              <span data-tb-data="">{one.name}</span> <small data-tb-data="">{one.kind === "web" ? one.url : [one.command, ...one.args].join(" ")}</small>
            </label>
          ))}
        </fieldset>
      ) : typed && fields(typed)}
      {refused && (refused.field === null || !["name", "url", "command", "args", "headers", "variables"].includes(refused.field) || several) && <p className={styles.wrong} role="alert" data-tb="settings.fieldError" data-tb-field="">{several && <span className={styles.whose} data-tb-data="">{found[0]?.name}</span>}{wordsOf(refused)}</p>}
      {failed !== null && <SaveFailed failure={{ reason: failed, fails: server === null ? { id: "connections.addFailed" } : undefined }} onRetry={send} />}
      <div className={styles.buttons}>
        <button type="submit" className={styles.save} data-tb="settings.formSave" aria-disabled={saving || !ready || undefined} onClick={pressOnce(() => {})}>{slow ? t("action.save.doing") : several ? t("settings.look.library.addCount", { count: chosen }) : t(server === null ? "action.add" : "action.save")}</button>
        <button type="button" className={body.back} data-tb="settings.formCancel" onClick={pressOnce(leave)}>{t("action.cancel")}</button>
      </div>
    </form>
  );
}
