import { t } from "../strings/strings";
import type { FormSheet } from "./form-sheet";

// These are the agent relay's choices, not names of tools or policy rules inferred by the window. Only a choice on the card can
// become a decision, including when a harness offers fewer choices than Native or gives them ids of its own.
export interface Decision {
  readonly decision: string;
  readonly label: string;
  readonly warning?: string;
  readonly answered: string;
}

export interface Approval {
  readonly kind: "approval";
  readonly title: string;
  readonly reason: string;
  readonly command: string;
  readonly files: readonly string[];
  /** Files beyond those named, where a change touches more than the request lists. */
  readonly moreFiles: number;
  /** A page the person is asked to open first, by its address. */
  readonly link: string | null;
  readonly options: readonly Decision[];
}

export interface Question {
  readonly id: string;
  readonly header: string;
  readonly question: string;
  readonly required: boolean;
  readonly multiple: boolean;
  readonly custom: boolean;
  /** An answer nobody else should read: a password or a key. */
  readonly secret: boolean;
  readonly options: readonly { readonly value: string; readonly label: string; readonly description: string }[];
}

export type Prompt = Approval | FormSheet | { readonly kind: "question"; readonly questions: readonly Question[] };

export const fields = (value: unknown): Readonly<Record<string, unknown>> => value !== null && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {};
export const text = (value: unknown): string => typeof value === "string" ? value : "";
const list = (value: unknown): unknown[] => Array.isArray(value) ? value : [];

function approvalOptions(params: Readonly<Record<string, unknown>>): Decision[] {
  const given = list(params.approvalOptions);
  if (given.length) return given.flatMap(value => {
    const { decision, label, warning } = fields(value);
    return typeof decision === "string" && decision && typeof label === "string" && label
      ? [{ decision, label, warning: text(warning), answered: t("request.answered.option", { option: label }) }]
      : [];
  });
  return [
    { decision: "decline", label: t("request.deny"), answered: t("request.answered.deny") },
    ...allowOptions(params.trebellSessionScope),
  ];
}

export function allowOptions(scope?: unknown): Decision[] {
  return [
    { decision: "acceptForSession", label: t(scope === "command" ? "request.allowCommands" : scope === "fileChange" ? "request.allowEdits" : "request.allowSession"), answered: t("request.answered.allowSession") },
    { decision: "accept", label: t("request.allowOnce"), answered: t("request.answered.allowOnce") },
  ];
}

// A relay can send just the summary in reason and leave the command in the call. Preserve a script verbatim, but show where
// each argument begins and ends when the harness supplies them separately.
function approvalCommand(params: Readonly<Record<string, unknown>>): string {
  const quote = (part: string) => !part || /[\s"]/.test(part) ? JSON.stringify(part) : part;
  const line = (command: unknown, args?: unknown): string => {
    const words = list(args);
    if (!Array.isArray(command)) {
      if (!text(command).trim()) return "";
      if (!words.length) return text(command);
    }
    return [...(Array.isArray(command) ? command : [command]), ...words].map(part => quote(String(part))).join(" ");
  };
  const { kind, rawInput } = fields(params.toolCall);
  const input = fields(rawInput);
  return line(params.command) || line(input.command ?? input.cmd, input.args) || (kind === "execute" ? line(rawInput) : "");
}

// Only a page of the web opens from a card. Any other address shows as words, which nobody can press by mistake.
const webAddress = (value: string): string | null => /^https?:\/\//i.test(value) && URL.canParse(value) ? new URL(value).href : null;

export function approvalOf(params: Readonly<Record<string, unknown>>): Approval | null {
  const options = approvalOptions(params);
  if (!options.length) return null;
  const files = list(params.trebellFileChanges).flatMap(file => [text(fields(file).path), text(fields(file).movePath)]).filter(Boolean);
  const target = fields(params.networkApprovalContext);
  const kind = fields(params.toolCall).kind;
  const title = text(params.trebellTitle) || t(target.host ? "request.approval.network" : files.length || kind === "write" || kind === "edit" ? "request.approval.files" : "request.approval.command");
  const command = approvalCommand(params);
  const given = text(params.trebellLink), link = webAddress(given);
  // The host is what the person decides on, so words about it never stand in its place.
  const reason = [text(target.host), text(params.reason), link ? "" : given].filter(Boolean).join("\n") || text(params.path);
  const moreFiles = files.length > 0 && typeof params.trebellFileChangesMore === "number" ? params.trebellFileChangesMore : 0;
  return { kind: "approval", title, command, reason, files, moreFiles, link, options };
}

export function questionsOf(params: Readonly<Record<string, unknown>>): Prompt | null {
  const questions: Question[] = [];
  const ids = new Set<string>();
  for (const part of list(params.questions)) {
    const q = fields(part);
    const id = text(q.id);
    if (!id || ids.has(id) || !text(q.question)) return null;
    ids.add(id);
    const options = list(q.options).flatMap(value => {
      const option = fields(value);
      const label = text(option.label);
      return label ? [{ label, value: text(option.value) || label, description: text(option.description) }] : [];
    });
    questions.push({ id, header: text(q.header), question: text(q.question), required: q.required !== false, multiple: q.allowMultiple === true, custom: q.allowCustomAnswer !== false, secret: q.secret === true, options });
  }
  return questions.length ? { kind: "question", questions } : null;
}
