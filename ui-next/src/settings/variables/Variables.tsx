import { useId, useLayoutEffect, useRef, useState, type ChangeEvent } from "react";
import { CaretDownIcon } from "@phosphor-icons/react/dist/csr/CaretDown";
import { XIcon } from "@phosphor-icons/react/dist/csr/X";
import { holdsSecret, isSecretEnvironmentName } from "../../../../src/secret-names.mjs";
import { Picker } from "../../composer/Picker";
import { pressOnce } from "../../press/press-once";
import { HiddenInput } from "../../shell/HiddenInput";
import { t } from "../../strings/strings";
import { Switch } from "../controls";
import type { TypedVariable } from "../connections/put-in";
import body from "../SettingsBody.module.css";
import styles from "./Variables.module.css";

// The variables a program is started with (CONNECT-KEYS-01, HARNESS-ENV-01): each a name with a value, one of this computer's by its name alone, or
// a secret, whose value goes one way and never shows again.

const EMPTY: TypedVariable = { name: "", from: "value", value: "" };
/** What was pasted for a name: names on several lines or with commas between them, or lines of NAME=value as a file of variables has them. */
export function pastedVariables(text: string): readonly TypedVariable[] | null {
  const lines = text.split(/\r?\n/).map(line => line.trim().replace(/^export\s+/, "")).filter(line => line !== "" && !line.startsWith("#")), pairs = lines.map(line => /^([A-Za-z_]\w*)\s*=\s*(.*)$/.exec(line));
  if (lines.length > 0 && pairs.every(pair => pair !== null)) {
    return pairs.map(pair => {
      const [, name = "", raw = ""] = pair!, value = raw.replace(/^(["'])(.*)\1$/, "$2");
      return { name, from: isSecretEnvironmentName(name) || holdsSecret(value) ? "secret" : "value", value };
    });
  }
  const names = text.split(/[\s,]+/).filter(name => name !== "");
  return names.length > 1 && names.every(name => /^[A-Za-z_]\w*$/.test(name)) ? names.map(name => ({ name, from: "computer", value: "" })) : null;
}

/** saved: the secrets that are kept, by name. set: whether this computer has a variable, for those the server told of. wrong: the names that were refused. */
export function Variables({ rows, saved, set, wrong, off, onChange }: {
  readonly rows: readonly TypedVariable[];
  readonly saved: ReadonlySet<string>;
  readonly set: ReadonlyMap<string, boolean>;
  readonly wrong: readonly string[];
  readonly off: boolean;
  readonly onChange: (rows: readonly TypedVariable[]) => void;
}) {
  const id = useId(), list = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState<number | null>(null);
  // A line that was just added takes the keyboard, and where one went the one in its place does.
  const next = useRef<number | null>(null);
  useLayoutEffect(() => {
    if (next.current === null) return;
    const names = list.current!.querySelectorAll<HTMLElement>("input[data-tb-part=name]");
    (names[Math.min(next.current, names.length - 1)] ?? list.current!.querySelector<HTMLElement>('[data-tb="connection.addVariable"]'))?.focus();
    next.current = null;
  });
  const change = (at: number, patch: Partial<TypedVariable>): void => onChange(rows.map((row, place) => (place === at ? { ...row, ...patch } : row)));
  const line = (row: TypedVariable, at: number) => {
    const own = `${id}${String(at)}`, here = set.get(row.name), computer = row.from === "computer";
    const value = {
      "aria-label": t("harnesses.env.variable.value"), autoComplete: "off", spellCheck: false, "data-tb-part": "value", value: row.value, readOnly: off,
      onChange: (event: ChangeEvent<HTMLInputElement>): void => change(at, { value: event.currentTarget.value }),
    } as const;
    return (
      <div key={at} className={styles.variable} data-tb="connection.variable" data-tb-name={row.name} data-tb-state={row.from} data-tb-set={computer && here !== undefined ? String(here) : undefined}>
        <input type="text" aria-label={t("settings.field.name")} autoComplete="off" spellCheck={false} data-tb-part="name" value={row.name} readOnly={off} aria-invalid={(row.name !== "" && wrong.includes(row.name)) || undefined}
          onChange={event => change(at, { name: event.currentTarget.value })} onPaste={event => {
            const several = off ? null : pastedVariables(event.clipboardData.getData("text/plain"));
            if (several === null || (several.length < 2 && several[0]?.from === "computer")) return;
            event.preventDefault();
            onChange([...rows.slice(0, at), ...(row.name === "" ? [] : [row]), ...several, ...rows.slice(at + 1)]);
          }} />
        <Picker hook="connection.variableFrom" look={body.picker} labelledBy={`${own}k`} listName={t("harnesses.env.variable.value")} open={open === at} onOpen={shown => setOpen(shown ? at : null)} off={off ? "" : null}
          options={(["value", "computer"] as const).map(from => ({ value: from, checked: (from === "computer") === computer, hook: "settings.option", data: { "data-tb-value": from }, children: t(from === "computer" ? "harnesses.env.variable.computer" : "harnesses.env.variable.value") }))}
          onPick={from => { change(at, from === "computer" ? { from: "computer", value: "" } : { from: isSecretEnvironmentName(row.name) ? "secret" : "value" }); return false; }}>
          <span id={`${own}k`}>{t(computer ? "harnesses.env.variable.computer" : "harnesses.env.variable.value")}</span>
          <CaretDownIcon aria-hidden="true" focusable="false" />
        </Picker>
        {!computer && (
          <>
            {row.from === "secret" ? <HiddenInput {...value} placeholder={saved.has(row.name) ? t("harnesses.env.variable.saved") : undefined} /> : <input type="text" {...value} />}
            <span className={styles.secret}><span id={`${own}s`}>{t("harnesses.env.variable.secret")}</span><Switch on={row.from === "secret"} option="secret" labelledBy={`${own}s`} off={off} onChange={on => change(at, { from: on ? "secret" : "value" })} /></span>
          </>
        )}
        {computer && here !== undefined && <span className={styles.here}>{t(here ? "connections.variable.set" : "connections.variable.notSet")}{!here && <small>{t("connections.variable.restart")}</small>}</span>}
        <button type="button" className={styles.away} data-tb="connection.removeVariable" aria-label={`${t("action.remove")} ${row.name}`} aria-disabled={off || undefined} onClick={pressOnce(() => { if (off) return; next.current = at; onChange(rows.filter((_row, place) => place !== at)); })}><XIcon aria-hidden="true" focusable="false" /></button>
      </div>
    );
  };
  return (
    <div ref={list} className={styles.variables}>
      {rows.map(line)}
      <button type="button" className={body.link} data-tb="connection.addVariable" aria-disabled={off || undefined} onClick={pressOnce(() => { if (off) return; next.current = rows.length; onChange([...rows, EMPTY]); })}>{t("harnesses.env.variable.add")}</button>
    </div>
  );
}
