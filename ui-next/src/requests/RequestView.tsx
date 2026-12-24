import { createContext, useContext, useEffect, useId, useLayoutEffect, useRef, useState, type ChangeEvent, type InputHTMLAttributes, type KeyboardEvent as ReactKeyboardEvent, type ReactNode, type RefObject, type TextareaHTMLAttributes } from "react";
import { useStore } from "zustand";
import { WarningIcon } from "@phosphor-icons/react/dist/csr/Warning";
import { XIcon } from "@phosphor-icons/react/dist/csr/X";
import { desktopPicker, fileSource } from "../composer/browser-files";
import { MAX_FILES } from "../composer/limits";
import { inField } from "../keys/focus";
import { pressOnce } from "../press/press-once";
import { harnessName } from "../sidebar/rows";
import type { QuestionItem } from "../protocol/wire";
import { threadOwner, useTrebell } from "../store/store";
import { t } from "../strings/strings";
import type { Approval, Decision, FileChange, Question } from "./answers";
import { countWords, type FormSheet } from "./form-sheet";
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
      {card.state === "kept" ? <Kept item={card.asked} /> : card.state === "waiting" ? (
        <Waiting session={card.session} id={card.id} threadId={card.threadId} thread={thread} more={more} open={card.open === true && card.kind === "question"} />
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

// A part of a card that scrolls says so for as long as something lies below its edge: nobody allows what they did not know was there.
function useBelow(box: RefObject<HTMLElement | null>): [boolean, () => void] {
  const [below, setBelow] = useState(false);
  const look = () => {
    const at = box.current;
    if (at) setBelow(at.scrollHeight - at.clientHeight - at.scrollTop > 1);
  };
  useLayoutEffect(look);
  useLayoutEffect(() => {
    const sized = new ResizeObserver(look);
    if (box.current) sized.observe(box.current);
    return () => sized.disconnect();
  }, []);
  return [below, look];
}
const CardBelow = createContext(false);
const Below = () => <span className={styles.below} data-tb="request.below">{t("request.below")}</span>;

/** The buttons stay in view as a long card scrolls under them, so they are where the card says that it goes on. */
function Actions({ children }: { readonly children: ReactNode }) {
  return <div className={styles.actions}>{useContext(CardBelow) && <Below />}{children}</div>;
}

function Code({ hook, sketch = false, children }: { readonly hook: string; readonly sketch?: boolean; readonly children: ReactNode }) {
  const box = useRef<HTMLPreElement>(null);
  const [below, look] = useBelow(box);
  return (
    <div className={styles.part}>
      <pre ref={box} className={sketch ? `${styles.code} ${styles.sketch}` : styles.code} data-tb={hook} data-tb-data="" tabIndex={0} onScroll={look}>{children}</pre>
      {below && <Below />}
    </div>
  );
}

interface WaitingProps {
  readonly session: RequestSession;
  readonly id: string;
  readonly threadId: string;
  readonly thread?: string;
  readonly more: number;
  readonly open: boolean;
}

function Waiting({ session, id, threadId, thread, more, open }: WaitingProps) {
  const { busy, retry } = useStore(session.sending);
  const runtime = useTrebell(state => threadOwner(state, threadId));
  const harness = harnessName(runtime ?? "");
  const { prompt, sheet, form, asker } = session;
  const heading = useId();
  const card = useRef<HTMLElement>(null);
  const [below, look] = useBelow(card);
  useLayoutEffect(() => {
    // Show a failed send inside a long question without moving the conversation itself.
    if (retry && card.current) card.current.scrollTop = card.current.scrollHeight;
  }, [retry]);
  if (form?.consent && runtime !== "claude") return null;
  const title = prompt.kind === "approval" ? prompt.title : form ? t("request.form.title", { server: form.server })
    : t("request.question.title", { harness: "data" in harness ? harness.data : t(harness.id) });
  const cancel = () => void session.answer("cancel");
  return (
    <CardBelow value={below}><section ref={card} className={styles.card} data-tb={`request.${prompt.kind}`} data-tb-request-id={id} onScroll={look}
      aria-labelledby={heading} aria-busy={busy} onKeyDown={sheet || form ? event => questionKey(event, cancel) : undefined}>
      <header className={styles.header}>
        <h3 id={heading} data-tb-data="">{title}</h3>
        {thread && <span data-tb="request.waitingIn">{t("request.waitingIn", { thread })}</span>}
        {asker && <span data-tb="request.asker" data-tb-data="">{asker}</span>}
        {open && <span data-tb="request.open">{t("request.question.open")}</span>}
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
    </section></CardBelow>
  );
}

function DecisionButtons({ options, session }: { readonly options: readonly Decision[]; readonly session: RequestSession }) {
  const { busy, retry } = useStore(session.sending);
  const { text } = useStore(session.note);
  const choice = typeof retry?.press === "object" ? retry.press.decision : null;
  return options.map(({ decision, label }) => {
    // Words written for the agent go with the refusal, and its button says so.
    const note = decision === "decline" && text.trim() ? text : undefined;
    return (
      <button type="button" key={decision} className={decision === "accept" ? styles.main : undefined} data-tb="request.option" data-tb-decision={decision}
        data-tb-data="" aria-pressed={choice === null ? undefined : choice === decision} disabled={busy} onClick={requestPress(() => void session.answer({ decision, note }))}>
        {note ? t("request.denyNote", { option: label }) : label}
      </button>
    );
  });
}

function Note({ session }: { readonly session: RequestSession }) {
  const { busy } = useStore(session.sending);
  const { text } = useStore(session.note);
  return (
    <textarea className={styles.own} rows={1} maxLength={4000} autoComplete="off" disabled={busy} data-tb="request.note" aria-label={t("request.note")} placeholder={t("request.note")}
      value={text} onChange={event => session.note.setState({ text: event.target.value })} onKeyDown={event => {
        if (event.key !== "Enter" || event.shiftKey || event.nativeEvent.isComposing) return;
        event.preventDefault();
        if (!event.repeat && text.trim()) void session.answer({ decision: "decline", note: text });
      }} />
  );
}

function ApprovalBody({ approval, session }: { readonly approval: Approval; readonly session: RequestSession }) {
  const { busy } = useStore(session.sending);
  return (
    <>
      {approval.reason && <p className={styles.reason} data-tb-data="">{approval.reason}</p>}
      {approval.access.length > 0 && (
        <div className={styles.access} data-tb="request.access">
          {t("request.access")}
          <ul>{approval.access.map(line => <li key={line} data-tb-data="">{line}</li>)}</ul>
        </div>
      )}
      {approval.command && <Command approval={approval} />}
      {approval.files.length > 0 && <div className={styles.changes} data-tb="request.files">{approval.files.map((file, at) => <Change key={at} file={file} />)}</div>}
      {approval.moreFiles > 0 && <p className={styles.reason} data-tb="request.moreFiles">{t("request.moreFiles", { count: approval.moreFiles })}</p>}
      {approval.link && <p className={styles.reason}><a href={approval.link} target="_blank" rel="noopener noreferrer" data-tb="request.link" data-tb-data="">{approval.link}</a></p>}
      {approval.options.map(option => option.warning && <p key={option.decision} className={styles.note} data-tb-data="">{option.label} {option.warning}</p>)}
      {approval.refusal.note && <Note session={session} />}
      <Actions>
        {approval.refusal.stop && <button type="button" data-tb="request.stop" disabled={busy} onClick={requestPress(() => void session.answer({ decision: "decline", stop: true }))}>{t("request.denyStop")}</button>}
        <DecisionButtons options={approval.options} session={session} />
      </Actions>
    </>
  );
}

function Command({ approval: { command, parts } }: { readonly approval: Approval }) {
  const [whole, setWhole] = useState(false);
  const cut = !whole && parts.some(part => typeof part !== "string" && "between" in part);
  return (
    <>
      <Code hook="request.command"><code>{whole ? command : parts.map((part, at) => typeof part === "string" ? part
        : "hidden" in part ? <mark key={at} data-tb="request.hidden" title={part.code}>{part.hidden}</mark>
        : <span key={at} className={styles.between} data-tb="request.between">{t("request.between", { count: part.between })}</span>)}</code></Code>
      {cut && <button type="button" className={styles.all} data-tb="request.showAll" onClick={pressOnce(() => setWhole(true))}>{t("request.showAll")}</button>}
    </>
  );
}

const TONES: Readonly<Record<string, string | undefined>> = { "+": styles.add, "-": styles.del, "@": styles.place };
const KINDS = { add: "request.file.add", delete: "request.file.delete", write: "request.file.write" } as const;

function Change({ file: { path, kind, movePath, secret, added, removed, lines, more } }: { readonly file: FileChange }) {
  return (
    <div data-tb="request.file" data-tb-kind={kind}>
      <p className={styles.path}>
        <span data-tb="request.path" data-tb-data="">{path}</span>
        {movePath ? <small>{t("request.file.move", { path: movePath })}</small> : kind in KINDS && <small>{t(KINDS[kind as keyof typeof KINDS])}</small>}
        {added + removed > 0 && <small data-tb="request.counts">{added > 0 && <span className={styles.add}>{t("request.file.added", { count: added })}</span>} {removed > 0 && <span className={styles.del}>{t("request.file.removed", { count: removed })}</span>}</small>}
      </p>
      {secret && <small>{t("request.file.secret")}</small>}
      {lines.length > 0 && <Code hook="request.lines">{lines.map((line, at) => <span key={at} className={TONES[line[0]!]}>{line + "\n"}</span>)}</Code>}
      {more > 0 && <small data-tb="request.moreLines">{t("conv.step.cutAfter", { count: more })}</small>}
    </div>
  );
}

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

/** An agent's words as it wrote them: their lines, and what stands between backticks in the code face. */
function Said({ text }: { readonly text: string }) {
  return text.split(/(\n?```[\s\S]*?(?:```\n?|$)|`[^`\n]+`)/).map((part, at) => at % 2 === 0 ? part : part.includes("```")
    ? <code key={at} className={styles.block}>{part.replace(/^\n?```(?:[^\n]*\n)?|\n?```\n?$/g, "")}</code> : <code key={at}>{part.slice(1, -1)}</code>);
}

/** What an agent asked and what the person answered, with the choices there were, as their thread keeps it (REQUEST-KEPT-01). */
function Kept({ item }: { readonly item: QuestionItem }) {
  return (
    <div className={`${styles.line} ${styles.kept}`}>
      {item.questions.map(({ question, header, answered, secret, picked, said, files, others }, at) => (
        <div key={at} data-tb="asked.question">
          <p className={styles.asked} data-tb-data=""><Said text={question || header} /></p>
          <p data-tb="asked.answer">
            {!answered ? t(item.state === "waiting" ? "request.asked.waiting" : "request.asked.none") : secret ? t("request.asked.secret") : t("request.asked.answer", { answer: [picked.join(", "), said].filter(Boolean).join("\n") || files.join(", ") })}
          </p>
          {files.length > 0 && (picked.length > 0 || said) && <small data-tb="asked.files">{t("request.asked.files", { files: files.join(", ") })}</small>}
          {others.length > 0 && <small data-tb="asked.others">{t(answered ? "request.asked.others" : "request.asked.choices", { choices: others.join(", ") })}</small>}
        </div>
      ))}
      {item.note !== undefined && <p data-tb="asked.note" data-tb-data="">{item.note}</p>}
    </div>
  );
}

const partsOf = (card: Element): HTMLElement[] => [...card.querySelectorAll<HTMLElement>('[data-tb="question.part"]')];
const optionsOf = (part: Element | undefined): HTMLElement[] => [...part?.querySelectorAll<HTMLElement>('[data-tb="question.option"]') ?? []];

/** After an answer the keyboard goes on to the first question without one, or to Submit. */
function goOn(sheet: QuestionSheet, card: Element): void {
  // Submit can take the keyboard only once it is on.
  requestAnimationFrame(() => {
    const open = partsOf(card)[sheet.questions.findIndex((_, index) => !sheet.answered(index))];
    (open?.querySelector<HTMLElement>("button, textarea, input") ?? card.querySelector<HTMLElement>('[data-tb="question.submit"]'))?.focus();
  });
}

/**
 * A digit picks the choice of that number while the keyboard is in no field (REQUEST-QUESTION-01): in the question that has it, else in the
 * first one without an answer.
 */
function useDigits(sheet: QuestionSheet, busy: boolean, body: RefObject<HTMLElement | null>): void {
  useEffect(() => {
    if (busy) return;
    const pick = (event: KeyboardEvent): void => {
      const card = body.current?.closest("section");
      if (!card || event.defaultPrevented || event.repeat || event.ctrlKey || event.altKey || event.metaKey || event.shiftKey || !/^[1-9]$/.test(event.key) || inField() || document.querySelector("[data-tb-layer]")) return;
      const parts = partsOf(card), held = parts.findIndex(part => part.contains(document.activeElement));
      const at = held >= 0 ? held : Math.max(0, sheet.questions.findIndex((_, index) => !sheet.answered(index)));
      const question = sheet.questions[at], option = question?.options[Number(event.key) - 1];
      if (!question || !option) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      sheet.choose(question, option.value);
      // Several can be picked where a question takes several, so the keyboard stays there.
      if (question.multiple) optionsOf(parts[at])[Number(event.key) - 1]?.focus();
      else goOn(sheet, card);
    };
    window.addEventListener("keydown", pick, true);
    return () => window.removeEventListener("keydown", pick, true);
  }, [sheet, busy, body]);
}

function QuestionBody({ sheet, session, busy }: { readonly sheet: QuestionSheet; readonly session: RequestSession; readonly busy: boolean }) {
  const parts = useStore(sheet.parts);
  const first = useRef<HTMLFieldSetElement>(null);
  useDigits(sheet, busy, first);
  const enter = (event: ReactKeyboardEvent): void => {
    if (event.key !== "Enter" || event.shiftKey || event.nativeEvent.isComposing) return;
    event.preventDefault();
    if (event.repeat) return;
    if (sheet.complete && !sheet.uploading) void session.answer("submit");
    else goOn(sheet, event.currentTarget.closest("section")!);
  };
  const reason = sheet.uploading ? t("composer.off.uploading") : !sheet.complete ? t("request.question.needsAnswer") : undefined;
  return (
    <>
      {sheet.questions.map((q, index) => {
        const { selected, draft } = parts[index]!;
        const own = {
          className: styles.own, autoComplete: "off", "data-tb": "question.own", "aria-label": t("request.question.own"), placeholder: t("request.question.own"), value: draft.text,
          onKeyDown: enter, onChange: (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => sheet.write(q, event.target.value),
        };
        return (
          <fieldset key={q.id} ref={index ? undefined : first} className={styles.part} disabled={busy} data-tb="question.part">
            <legend data-tb-data="">{q.header && <small>{q.header}</small>}<Said text={q.question} /></legend>
            {countWords(q) && <small data-tb="question.count">{countWords(q)}</small>}
            {q.options.map((option, at) => (
              <div key={option.value}>
                <button type="button" className={styles.option} data-tb="question.option" aria-pressed={selected.includes(option.value)} aria-keyshortcuts={at < 9 ? String(at + 1) : undefined}
                  onClick={requestPress(() => sheet.choose(q, option.value))} data-tb-data="">
                  {at < 9 && <span className={styles.number} aria-hidden="true">{at + 1}</span>}
                  <span>{option.label}{option.description && <small><Said text={option.description} /></small>}</span>
                </button>
                {option.preview && <Code hook="question.preview" sketch>{option.preview}</Code>}
              </div>
            ))}
            {q.custom && (
              <>
                {q.secret ? <input {...own} type="password" /> : (
                  <textarea {...own} rows={1} onPaste={event => {
                    // A picture on the clipboard goes with the answer. Text stays text, even where a picture of it comes along.
                    const files = [...event.clipboardData.files];
                    if (!files.length || event.clipboardData.getData("text/plain")) return;
                    event.preventDefault();
                    void sheet.attach(q, files.map(fileSource));
                  }} />
                )}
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
      <Actions>
        {sheet.count > 0 && <span>{t("request.question.files", { count: sheet.count })}</span>}
        <button type="button" data-tb="question.cancel" disabled={busy} onClick={requestPress(() => void session.answer("cancel"))}>{t("action.cancel")}</button>
        <button type="button" data-tb="question.submit" className={styles.main} disabled={busy || !!reason} title={reason}
          onClick={requestPress(() => void session.answer("submit"))}>{t("request.question.submit")}</button>
      </Actions>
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
