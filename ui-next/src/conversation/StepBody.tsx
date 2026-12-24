import { Code } from "../code/Code";
import { durationText } from "../format/durations";
import { externalHref } from "../markdown/links";
import { t, type StringId } from "../strings/strings";
import { CopyButton } from "./CopyButton";
import { dataOf, dataRows } from "./data-rows";
import { commandFacts, commandLanguage, commandOutput, cutStart, fileChangeRows, givenData, isCommand, openedFile, outputNote, pageOf, readPath, refusalText, resultData, searchHits, toolText, type ChangeKind, type DiffLine, type OpenedFile } from "./step-details";
import { shownPath, type StepStatus, type ToolItem } from "./steps";
import { TerminalOutput } from "./TerminalOutput";
import styles from "./Conversation.module.css";

// What an opened step shows (CONV-STEP-02), each fact once: a command's line, exit code, folder and duration, then its output, its end kept
// when it is long, in the colours the program gave it; a file change's files with what happened to each and its diff; a read's file, with
// its line numbers and the colours of its language; the pages a web search found; what a call was given and what it answered, as text or as
// data laid out to read; why a step did not run. Output and diffs show in the code face, never as Markdown.

export const CHANGE_WORDS: Readonly<Record<ChangeKind, StringId>> = {
  added: "conv.step.change.added",
  changed: "conv.step.change.changed",
  deleted: "conv.step.change.deleted",
  moved: "conv.step.change.moved",
};
const TONES: Readonly<Record<DiffLine["tone"], string | undefined>> = { meta: styles.diffMeta, hunk: styles.diffHunk, add: styles.diffAdd, del: styles.diffDel, ctx: undefined };

/** The lines an edit, or several, added and removed (CONV-STEP-01), quiet beside its words; one of the two is left out when there are none. */
export function LineCounts({ lines }: { readonly lines: { readonly added: number; readonly removed: number } }) {
  const { added, removed } = lines;
  return (
    <span className={styles.counts} data-tb="step.lines" title={t("conv.step.lines", { added, removed })}>
      {added > 0 && <span>{t("conv.step.linesAdded", { count: added })}</span>}
      {removed > 0 && <span>{t("conv.step.linesRemoved", { count: removed })}</span>}
    </span>
  );
}

/** A cut text's count of the lines left out. */
function Cut({ id, left }: { readonly id: StringId; readonly left: number }) {
  return left > 0 ? (
    <p className={styles.cut} data-tb="step.cut">
      {t(id, { count: left })}
    </p>
  ) : null;
}

/** A diff in the code face, its added and removed lines tinted, and how many of its lines are left out. */
export function DiffText({ lines, more }: { readonly lines: readonly DiffLine[]; readonly more: number }) {
  return (
    <>
      {lines.length > 0 && (
        <pre className={styles.output} data-tb="step.diff" data-tb-data="">
          {lines.map((line, at) => (
            <span key={at} className={TONES[line.tone]}>
              {`${line.text}\n`}
            </span>
          ))}
        </pre>
      )}
      <Cut id="conv.step.cutAfter" left={more} />
    </>
  );
}

/** An address on the web that opens in the browser, or its words alone when it is none. */
function WebLink({ href, children }: { readonly href: string; readonly children: string }) {
  const address = externalHref(href);
  return address ? (
    <a className={styles.webLink} href={address} target="_blank" rel="noopener noreferrer" title={address} data-tb="step.link">
      {children}
    </a>
  ) : (
    <span>{children}</span>
  );
}

/** Data laid out to read: a line for each value, by its name (data-rows.ts). What a call answered stands on the code's ground, as its text does. */
function Data({ value, hook }: { readonly value: unknown; readonly hook: "step.given" | "step.output" }) {
  const { rows, more } = dataRows(value);
  return rows.length === 0 ? null : (
    <>
      <div className={hook === "step.output" ? `${styles.data} ${styles.dataAnswer}` : styles.data} data-tb={hook} data-tb-data="">
        {rows.map((row, index) => (
          <div key={index} className={styles.dataRow} style={{ paddingInlineStart: `calc(${String(row.depth)} * var(--space-4))` }}>
            {row.name && <span className={styles.dataName}>{row.name}</span>}
            {row.value !== null && <span className={styles.dataValue}>{row.value}</span>}
          </div>
        ))}
      </div>
      <Cut id="conv.step.cutAfter" left={more} />
    </>
  );
}

/** What a call answered: its text, or its data laid out when the text is JSON. */
function Answer({ text }: { readonly text: string }) {
  const data = dataOf(text);
  if (data !== null) return <Data value={data} hook="step.output" />;
  const shown = cutStart(text);
  return (
    <>
      <pre className={`${styles.output} ${styles.wraps}`} data-tb="step.output" data-tb-data="">
        {shown.text}
      </pre>
      <Cut id="conv.step.cutAfter" left={shown.left} />
    </>
  );
}

function Why({ why }: { readonly why: string | null }) {
  return why ? (
    <p className={styles.why} data-tb="step.why" data-tb-data="">
      {why}
    </p>
  ) : null;
}

function CommandBody({ item, why }: { readonly item: ToolItem; readonly why: string | null }) {
  const facts = commandFacts(item);
  const note = outputNote(item);
  return (
    <>
      {facts.line && <Code text={facts.line} file={commandLanguage(facts.line)} className={styles.output} hook="step.command" />}
      {(facts.exitCode !== null || facts.cwd || facts.durationMs !== null) && (
        <p className={styles.facts} data-tb="step.facts">
          {facts.exitCode !== null && <span className={facts.exitCode === 0 ? undefined : styles.failedWord}>{t("conv.step.exitCode", { code: facts.exitCode })}</span>}
          {facts.cwd && (
            <span data-tb-data="" title={facts.cwd}>
              {facts.cwd}
            </span>
          )}
          {facts.durationMs !== null && <span>{durationText(facts.durationMs)}</span>}
        </p>
      )}
      <TerminalOutput output={commandOutput(item)} />
      {note && (
        <p className={styles.facts} data-tb="step.log">
          {note.shortened && <span>{t("conv.step.outputCut")}</span>}
          {note.logPath && (
            <>
              <span>{t("conv.step.outputLog")}</span>
              <span className={styles.errorText} data-tb-data="">
                {note.logPath}
              </span>
              <CopyButton text={note.logPath} name={t("conv.step.copyPath")} hook="step.copyPath" />
            </>
          )}
        </p>
      )}
      <Why why={why} />
    </>
  );
}

/** The file a read showed, its first lines when it is long, and what its harness said of it. */
function FileText({ file }: { readonly file: OpenedFile }) {
  const shown = cutStart(file.text);
  return (
    <>
      <Code text={shown.text} file={file.path} from={file.from ?? null} className={styles.output} hook="step.output" />
      <Cut id="conv.step.cutAfter" left={shown.left} />
      {file.note && (
        <p className={styles.why} data-tb="step.note" data-tb-data="">
          {file.note}
        </p>
      )}
    </>
  );
}

function CallBody({ item, status, folder, why }: StepBodyProps & { readonly why: string | null }) {
  // A change that failed or was declined claims no change: it shows why, or the call itself.
  const changes = status === "done" ? fileChangeRows(item["changes"]) : [];
  const path = readPath(item);
  const file = openedFile(item);
  const page = pageOf(item);
  const hits = searchHits(item);
  const answer = changes.length === 0 && !why ? toolText(item) : null;
  const own = changes.length > 0 || Boolean(why);
  return (
    <>
      {path !== null && (
        <p className={`${styles.facts} ${styles.errorText}`} data-tb="step.path" data-tb-data="">
          {path}
        </p>
      )}
      {page && (
        <p className={`${styles.facts} ${styles.errorText}`} data-tb="step.page" data-tb-data="">
          <WebLink href={page}>{page}</WebLink>
        </p>
      )}
      {changes.map((change, index) => (
        <div key={`${change.path}\n${String(index)}`} className={styles.change} data-tb="step.change" data-tb-change-kind={change.kind || undefined}>
          <p className={styles.facts}>
            <span data-tb-data="" title={change.path}>
              {shownPath(change.path, folder)}
            </span>
            {change.kind && <span>{t(CHANGE_WORDS[change.kind], { path: shownPath(change.movePath, folder) })}</span>}
            {changes.length > 1 && change.counts && <LineCounts lines={change.counts} />}
          </p>
          <DiffText lines={change.lines} more={change.more} />
        </div>
      ))}
      <Why why={why} />
      {file && <FileText file={file} />}
      {!own && <Data value={givenData(item)} hook="step.given" />}
      {hits.length > 0 && (
        <ul className={styles.hits} data-tb="step.hits" data-tb-data="">
          {hits.map(hit => (
            <li key={hit.url} data-tb="step.hit">
              <WebLink href={hit.url}>{hit.title}</WebLink>
              <span className={styles.hitAddress}>{hit.url}</span>
              {hit.snippet && <p className={styles.hitText}>{hit.snippet}</p>}
            </li>
          ))}
        </ul>
      )}
      {answer !== null ? <Answer text={answer} /> : !own && <Data value={resultData(item)} hook="step.output" />}
    </>
  );
}

export interface StepBodyProps {
  readonly item: ToolItem;
  readonly status: StepStatus;
  /** The thread's folder, from which a changed file is named. */
  readonly folder: string | null;
}

/** What an opened step did (CONV-STEP-02). */
export function StepBody(props: StepBodyProps) {
  const { item, status } = props;
  const why = status === "declined" || status === "notAllowed" || status === "notRun" ? refusalText(item) : null;
  return (
    <div className={styles.body} data-tb="step.body">
      {isCommand(item) ? <CommandBody item={item} why={why} /> : <CallBody {...props} why={why} />}
    </div>
  );
}
