import { useId, useLayoutEffect, useRef } from "react";
import { useStore } from "zustand";
import { WarningIcon } from "@phosphor-icons/react/dist/csr/Warning";
import { XIcon } from "@phosphor-icons/react/dist/csr/X";
import { desktopPicker, fileSource } from "../composer/browser-files";
import { MAX_FILES } from "../composer/limits";
import { pressOnce } from "../press/press-once";
import { harnessName } from "../sidebar/rows";
import { threadOwner, useTrebell } from "../store/store";
import { t } from "../strings/strings";
import type { Approval, Decision, Question } from "./answers";
import type { FormSheet } from "./form-sheet";
import type { RequestSession } from "./inbox";
import { questionKey, requestPress } from "./press";
import type { QuestionSheet } from "./question-sheet";
import { requestRows, type RequestRow } from "./rows";
import styles from "./RequestView.module.css";

/** Cards are in the first load. A thread whose screen is still loading and a thread not opened in M1 need no conversation to answer. */
export function ThreadRequests({ threadId, other = false }: { readonly threadId: string; readonly other?: boolean }) {
  const cards = useTrebell(state => state.requestCards[threadId]);
  const title = useTrebell(state => state.feed.records[threadId]?.title || state.threads.byId[threadId]?.name || t("sidebar.row.untitled"));
  if (!cards?.length) return null;
  return (
    <div className={styles.stack}>
      {requestRows(cards).map(row => <RequestView key={row.key} row={row} thread={other ? title : undefined} />)}
    </div>
  );
}

export function RequestView({ row, thread }: { readonly row: RequestRow; readonly thread?: string }) {
  const { card, more } = row;
  const wrap = useRef<HTMLDivElement>(null);
  const focused = useRef(false);
  // A question can finish after the person moved on. Return only the keyboard the card just lost, within its own thread.
  useLayoutEffect(() => {
    if (card.state === "waiting" || !focused.current || document.activeElement !== document.body || !document.hasFocus()) return;
    const screen = wrap.current?.closest<HTMLElement>('[data-tb="thread"]');
    if (card.state === "answered" && screen?.dataset.tbThreadId === card.threadId) {
      screen.querySelector<HTMLTextAreaElement>('[data-tb="composer.input"]')?.focus({ preventScroll: true });
    }
    // Without a composer, Tab continues from the answered line.
    if (document.activeElement === document.body) wrap.current?.focus({ preventScroll: true });
  }, [card.state, card.threadId]);
  return (
    <div ref={wrap} className={styles.row} tabIndex={-1} data-tb="turn.request" data-tb-row-id={row.key} data-tb-request-id={card.id}
      data-tb-kind={card.kind} data-tb-state={card.state} data-tb-turn-id={row.turnId ?? undefined}
      onFocusCapture={() => { focused.current = true; }}
      onBlurCapture={event => { if (event.relatedTarget) focused.current = event.currentTarget.contains(event.relatedTarget); }}>
      {card.state === "waiting" ? (
        <Waiting session={card.session} id={card.id} threadId={card.threadId} thread={thread} more={more} />
      ) : card.state === "refused" ? (
        <div className={styles.line} data-tb="turn.notice" data-tb-kind="form" data-tb-tone="warning" role="status">
          <WarningIcon className={styles.warning} role="img" aria-label={t("conv.notice.warning")} focusable="false" />
          <span>{card.line}</span>
        </div>
      ) : (
        <p className={styles.line} role="status" data-tb={card.state === "moved" ? "request.moved" : undefined}>{card.line}</p>
      )}
    </div>
  );
}

interface WaitingProps {
  readonly session: RequestSession;
  readonly id: string;
  readonly threadId: string;
  readonly thread?: string;
  readonly more: number;
}

function Waiting({ session, id, threadId, thread, more }: WaitingProps) {
  const { busy, retry } = useStore(session.sending);
  const runtime = useTrebell(state => threadOwner(state, threadId));
  const harness = harnessName(runtime ?? "");
  const { prompt, sheet, form } = session;
  const heading = useId();
  const card = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    // Show a failed send inside a long question without moving the conversation itself.
    if (retry && card.current) card.current.scrollTop = card.current.scrollHeight;
  }, [retry]);
  if (form?.consent && runtime !== "claude") return null;
  const title = prompt.kind === "approval" ? prompt.title : form ? t("request.form.title", { server: form.server })
    : t("request.question.title", { harness: "data" in harness ? harness.data : t(harness.id) });
  const cancel = () => void session.answer("cancel");
  return (
    <section ref={card} className={styles.card} data-tb={`request.${prompt.kind}`} data-tb-request-id={id}
      aria-labelledby={heading} aria-busy={busy} onKeyDown={sheet || form ? event => questionKey(event, cancel) : undefined}>
      <header className={styles.header}>
        <h3 id={heading} data-tb-data="">{title}</h3>
        {thread && <span data-tb="request.waitingIn">{t("request.waitingIn", { thread })}</span>}
        {more > 0 && <span data-tb="request.more">{t("request.more", { count: more })}</span>}
      </header>
      {prompt.kind === "approval" && <ApprovalBody approval={prompt} session={session} />}
      {sheet && <QuestionBody sheet={sheet} session={session} busy={busy} />}
      {form && <FormBody form={form} session={session} busy={busy} />}
      {retry && (
        <div className={styles.retry} data-tb="request.notSent" role="alert">
          <span>{t("request.notSent")}</span><span data-tb-data="">{retry.reason}</span>
          <button type="button" data-tb="request.sendAgain" disabled={busy} onClick={requestPress(() => void session.answer(retry.press))}>{t("request.sendAgain")}</button>
        </div>
      )}
    </section>
  );
}

function DecisionButtons({ options, session }: { readonly options: readonly Decision[]; readonly session: RequestSession }) {
  const { busy, retry } = useStore(session.sending);
  const choice = typeof retry?.press === "object" ? retry.press.decision : null;
  return options.map(({ decision, label }) => (
    <button type="button" key={decision} className={decision === "accept" ? styles.main : undefined} data-tb="request.option" data-tb-decision={decision}
      data-tb-data="" aria-pressed={choice === null ? undefined : choice === decision} disabled={busy} onClick={requestPress(() => void session.answer({ decision }))}>
      {label}
    </button>
  ));
}

function ApprovalBody({ approval, session }: { readonly approval: Approval; readonly session: RequestSession }) {
  return (
    <>
      {approval.reason && <p className={styles.reason} data-tb-data="">{approval.reason}</p>}
      {approval.command && <pre className={styles.code} data-tb="request.command" data-tb-data="" tabIndex={0}><code>{approval.command}</code></pre>}
      {approval.files.length > 0 && <pre className={styles.code} data-tb="request.files" data-tb-data="" tabIndex={0}>{approval.files.join("\n")}</pre>}
      {approval.moreFiles > 0 && <p className={styles.reason} data-tb="request.moreFiles">{t("request.moreFiles", { count: approval.moreFiles })}</p>}
      {approval.link && <p className={styles.reason}><a href={approval.link} target="_blank" rel="noopener noreferrer" data-tb="request.link" data-tb-data="">{approval.link}</a></p>}
      {approval.options.map(option => option.warning && <p key={option.decision} className={styles.note} data-tb-data="">{option.label} {option.warning}</p>)}
      <div className={styles.actions}>
        <DecisionButtons options={approval.options} session={session} />
      </div>
    </>
  );
}

function FormBody({ form, session, busy }: { readonly form: FormSheet; readonly session: RequestSession; readonly busy: boolean }) {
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
      {form.fields.map(({ id, label, description, required, type, format, multiline, options, min, max }, index) => {
        const name = `${prefix}-${index}`;
        const value = values[id];
        const selected = Array.isArray(value) ? value : [];
        const invalid = problem?.id === id;
        const numeric = type === "number" || type === "integer";
        const control = {
          id: name, disabled: busy, "aria-invalid": invalid || undefined,
          "aria-describedby": [description && `${name}-hint`, invalid && `${name}-error`].filter(Boolean).join(" ") || undefined,
        };
        const title = <><span data-tb-data="">{label}</span>{required && <small className={styles.required}>{t("request.form.required")}</small>}</>;
        return (
          <div className={styles.part} data-tb="form.field" data-tb-field-id={id} key={id}>
            {type === "multiselect" ? <div className={styles.fieldTitle} id={`${name}-label`}>{title}</div> : (
              <label className={styles.fieldTitle} htmlFor={name}>
                {type === "boolean" && <input {...control} type="checkbox" checked={value === true} onChange={event => form.write(id, event.target.checked)} />}
                {title}
              </label>
            )}
            {description && <small id={`${name}-hint`} data-tb-data="">{description}</small>}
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
            ) : type === "select" ? (
              <select {...control} required={required} className={styles.own} value={String(value ?? "")} onChange={event => form.write(id, event.target.value)}>
                <option value="">{t("request.form.choose")}</option>
                {options.map(option => <option key={option.value} value={option.value} data-tb-data="">{option.label}</option>)}
              </select>
            ) : multiline ? (
              <textarea {...control} required={required} className={styles.own} autoComplete="off" rows={3}
                value={String(value ?? "")} onChange={event => form.write(id, event.target.value)} />
            ) : type !== "boolean" && (
              <input {...control} required={required} className={styles.own} autoComplete="off" value={Number.isNaN(value) ? "" : String(value ?? "")}
                type={numeric ? "number" : format === "email" || format === "date" ? format : "text"}
                step={type === "integer" ? 1 : numeric ? "any" : undefined} min={numeric ? min : undefined} max={numeric ? max : undefined}
                onChange={event => form.write(id, event.target.validity.badInput ? NaN : event.target.value)} />
            )}
            {invalid && <div ref={error} id={`${name}-error`} className={styles.note} role="alert" data-tb="form.error">{problem.message}</div>}
          </div>
        );
      })}
      <div className={styles.actions}>
        <button type="button" data-tb="form.cancel" disabled={busy} aria-pressed={form.consent && choice ? choice === "cancel" : undefined}
          onClick={requestPress(() => void session.answer("cancel"))}>{t("action.cancel")}</button>
        <button type="button" data-tb="form.decline" disabled={busy} aria-pressed={form.consent && choice ? choice === "decline" : undefined}
          onClick={requestPress(() => void session.answer("decline"))}>{t("request.form.decline")}</button>
        {form.consent ? <DecisionButtons options={form.consent} session={session} /> : (
          <button type="button" data-tb="form.submit" className={styles.main} disabled={busy} onClick={requestPress(() => void session.answer("submit"))}>{t("request.question.submit")}</button>
        )}
      </div>
    </>
  );
}

function QuestionBody({ sheet, session, busy }: { readonly sheet: QuestionSheet; readonly session: RequestSession; readonly busy: boolean }) {
  const parts = useStore(sheet.parts);
  const reason = sheet.uploading ? t("composer.off.uploading") : !sheet.complete ? t("request.question.needsAnswer") : undefined;
  return (
    <>
      {sheet.questions.map((q, index) => {
        const { selected, draft } = parts[index]!;
        return (
          <fieldset key={q.id} className={styles.part} disabled={busy}>
            <legend data-tb-data="">{q.header && <small>{q.header}</small>}{q.question}</legend>
            {q.options.map(option => (
              <button type="button" key={option.value} className={styles.option} data-tb="question.option" aria-pressed={selected.includes(option.value)}
                onClick={requestPress(() => sheet.choose(q, option.value))} data-tb-data="">
                {option.label}{option.description && <small>{option.description}</small>}
              </button>
            ))}
            {q.custom && (
              <>
                <input className={styles.own} type={q.secret ? "password" : "text"} autoComplete="off" data-tb="question.own" aria-label={t("request.question.own")} placeholder={t("request.question.own")}
                  value={draft.text} onChange={event => sheet.write(q, event.target.value)} />
                {!q.secret && <div className={styles.files}>
                  {draft.files.map(file => (
                    <span className={styles.file} data-tb="question.file" key={file.id}>
                      <span data-tb-data="">{file.name}</span>
                      {file.state === "uploading" && <span>{t("composer.chip.uploading")}</span>}
                      <button type="button" aria-label={t("composer.chip.remove", { name: file.name })} onClick={requestPress(() => sheet.remove(q, file.id))}>
                        <XIcon aria-hidden="true" focusable="false" />
                      </button>
                    </span>
                  ))}
                  <Attach sheet={sheet} question={q} />
                </div>}
              </>
            )}
            {draft.note && <div role="alert" className={styles.note}>
              {draft.note.lines.map((line, i) => <p key={i}>{t(line.id, line.values)} {line.reason && <span data-tb-data="">{line.reason}</span>}</p>)}
            </div>}
          </fieldset>
        );
      })}
      <div className={styles.actions}>
        {sheet.count > 0 && <span>{t("request.question.files", { count: sheet.count })}</span>}
        <button type="button" data-tb="question.cancel" disabled={busy} onClick={requestPress(() => void session.answer("cancel"))}>{t("action.cancel")}</button>
        <button type="button" data-tb="question.submit" className={styles.main} disabled={busy || !!reason} title={reason}
          onClick={requestPress(() => void session.answer("submit"))}>{t("request.question.submit")}</button>
      </div>
    </>
  );
}

function Attach({ sheet, question }: { readonly sheet: QuestionSheet; readonly question: Question }) {
  const input = useRef<HTMLInputElement>(null);
  const pick = () => {
    const desktop = desktopPicker();
    if (desktop) void desktop().then(paths => sheet.attach(question, paths)).catch(error => sheet.pickerFailed(question, error));
    else input.current?.click();
  };
  return (
    <>
      <input type="file" hidden multiple ref={input} onChange={event => {
        void sheet.attach(question, Array.from(event.target.files ?? [], fileSource));
        event.target.value = "";
      }} />
      <button type="button" data-tb="question.attach" disabled={sheet.count >= MAX_FILES} onClick={pressOnce(pick)}>{t("request.question.attach")}</button>
    </>
  );
}
