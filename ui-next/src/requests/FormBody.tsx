import { useId, useLayoutEffect, useRef, type InputHTMLAttributes, type TextareaHTMLAttributes } from "react";
import { useStore } from "zustand";
import { t } from "../strings/strings";
import { countWords, type FormSheet } from "./form-sheet";
import type { RequestSession } from "./inbox";
import { requestPress } from "./press";
import { Actions, DecisionButtons } from "./RequestView";
import styles from "./RequestView.module.css";

/** A field for words: one line, or as many as its default has. */
function Entry({ field: { id, type, format, required, multiline, min, max }, form, value, control }: {
  readonly field: FormSheet["fields"][number]; readonly form: FormSheet; readonly value: unknown; readonly control: InputHTMLAttributes<HTMLInputElement> & TextareaHTMLAttributes<HTMLTextAreaElement>;
}) {
  const numeric = type === "number" || type === "integer";
  return multiline ? (
    <textarea {...control} required={required} className={styles.own} autoComplete="off" rows={3} value={String(value ?? "")} onChange={event => form.write(id, event.target.value)} />
  ) : (
    <input {...control} required={required} className={styles.own} autoComplete="off" value={Number.isNaN(value) ? "" : String(value ?? "")}
      type={numeric ? "number" : format === "email" || format === "date" ? format : "text"}
      step={type === "integer" ? 1 : numeric ? "any" : undefined} min={numeric ? min : undefined} max={numeric ? max : undefined}
      onChange={event => form.write(id, event.target.validity.badInput ? NaN : event.target.value)} />
  );
}

/** What an MCP server asks for, one field after the other, and its buttons (REQUEST-FORM-01). */
export function FormBody({ form, session, busy }: { readonly form: FormSheet; readonly session: RequestSession; readonly busy: boolean }) {
  const { values, problem } = useStore(form.draft);
  const choice = useStore(session.sending, state => state.retry?.press);
  const prefix = useId();
  const error = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    // A long card has its own scroll port. Reveal the first problem without taking the keyboard on arrival or remount.
    const note = error.current;
    if (note?.closest("section")?.contains(document.activeElement)) note.scrollIntoView({ block: "nearest" });
  }, [problem]);
  return (
    <>
      {form.message && <p className={styles.reason} data-tb-data="">{form.message}</p>}
      {form.fields.map((field, index) => {
        const { id, label, description, required, type, options, own } = field;
        const name = `${prefix}-${index}`;
        const value = values[id];
        const selected = Array.isArray(value) ? value : [];
        const invalid = problem?.id === id, count = countWords(field);
        const describedBy = (wrong: boolean) => [description && `${name}-hint`, count && `${name}-count`, wrong && `${name}-error`].filter(Boolean).join(" ") || undefined;
        const control = { id: name, disabled: busy, "aria-invalid": invalid || undefined, "aria-describedby": describedBy(invalid) };
        const choices = (type === "select" || type === "boolean") && options.length ? options : null;
        const ownWrong = problem?.id === own?.id && !!own;
        const title = <><span data-tb-data="">{label}</span>{required && <small className={styles.required}>{t("request.form.required")}</small>}</>;
        return (
          <div className={styles.part} data-tb="form.field" data-tb-field-id={id} key={id}>
            {type === "multiselect" ? <div className={styles.fieldTitle} id={`${name}-label`}>{title}</div> : (
              <label className={styles.fieldTitle} htmlFor={name}>
                {type === "boolean" && !choices && <input {...control} type="checkbox" checked={value === true} onChange={event => form.write(id, event.target.checked)} />}
                {title}
              </label>
            )}
            {description && <small id={`${name}-hint`} data-tb-data="">{description}</small>}
            {count && <small id={`${name}-count`} data-tb="form.count">{count}</small>}
            {type === "multiselect" ? (
              <fieldset {...control} className={styles.part} aria-labelledby={`${name}-label`}>
                {options.map(option => (
                  <label className={styles.check} key={option.value}>
                    <input type="checkbox" checked={selected.includes(option.value)} onChange={event => form.write(id, event.target.checked
                      ? [...selected, option.value] : selected.filter(choice => choice !== option.value))} />
                    <span data-tb-data="">{option.label}</span>
                  </label>
                ))}
              </fieldset>
            ) : choices ? (
              <select {...control} required={required} className={styles.own} value={String(value ?? "")} onChange={({ target }) => form.write(id, type === "boolean" && target.value ? target.value === "true" : target.value)}>
                <option value="">{t("request.form.choose")}</option>
                {choices.map(option => <option key={option.value} value={option.value} data-tb-data="">{option.label}</option>)}
              </select>
            ) : type !== "boolean" && <Entry field={field} form={form} value={value} control={control} />}
            {own && <Entry field={own} form={form} value={values[own.id]} control={{ disabled: busy, "aria-label": own.label, placeholder: own.description || own.label, "aria-invalid": ownWrong || undefined, "aria-describedby": describedBy(ownWrong) }} />}
            {problem && (invalid || ownWrong) && <div ref={error} id={`${name}-error`} className={styles.note} role="alert" data-tb="form.error">{problem.message}</div>}
          </div>
        );
      })}
      <Actions>
        <button type="button" data-tb="form.cancel" disabled={busy} aria-pressed={form.consent && choice ? choice === "cancel" : undefined}
          onClick={requestPress(() => void session.answer("cancel"))}>{t("action.cancel")}</button>
        <button type="button" data-tb="form.decline" disabled={busy} aria-pressed={form.consent && choice ? choice === "decline" : undefined}
          onClick={requestPress(() => void session.answer("decline"))}>{t("request.form.decline")}</button>
        {form.consent ? <DecisionButtons options={form.consent} session={session} /> : (
          <button type="button" data-tb="form.submit" className={styles.main} disabled={busy} onClick={requestPress(() => void session.answer("submit"))}>{t("request.question.submit")}</button>
        )}
      </Actions>
    </>
  );
}
