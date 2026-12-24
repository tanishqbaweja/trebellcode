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

/** A run of a command's text, a character in it that no screen draws, by its name, or how many characters lie between its start and end. */
export type CommandPart = string | { readonly hidden: string; readonly code: string } | { readonly between: number };

/** A file a request would change, and the lines that change in it, each behind its sign (`src/changed-lines.mjs`). */
export interface FileChange {
  readonly path: string;
  readonly kind: string;
  readonly movePath: string;
  /** It can hold passwords or keys, so its lines stay with the server. */
  readonly secret: boolean;
  readonly added: number;
  readonly removed: number;
  readonly lines: readonly string[];
  /** Lines beyond those sent. */
  readonly more: number;
}

export interface Approval {
  readonly kind: "approval";
  readonly title: string;
  readonly reason: string;
  /** What it asks for beyond its access level, a line each. */
  readonly access: readonly string[];
  /** The whole command, with the characters no screen draws named in it. */
  readonly command: string;
  /** How the command is drawn, where that is not simply its text. */
  readonly parts: readonly CommandPart[];
  readonly files: readonly FileChange[];
  /** Files beyond those named, where a change touches more than the request lists. */
  readonly moreFiles: number;
  /** A page the person is asked to open first, by its address. */
  readonly link: string | null;
  readonly options: readonly Decision[];
  /** What a refusal can carry: words for the agent, and the end of the turn. */
  readonly refusal: { readonly note: boolean; readonly stop: boolean };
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
  readonly options: readonly Choice[];
  /** How many choices it wants, where it takes several. */
  readonly type: "select" | "multiselect";
  readonly min?: number;
  readonly max?: number;
}

export interface Choice {
  readonly value: string;
  readonly label: string;
  readonly description: string;
  /** A sketch or a piece of code that shows what the choice would be. */
  readonly preview: string;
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

const number = (value: unknown): number => typeof value === "number" ? value : 0;
const fileChange = (value: unknown): FileChange => {
  const { path, kind, movePath, secret, added, removed, lines, more } = fields(value);
  return { path: text(path), kind: text(kind), movePath: text(movePath), secret: secret === true, added: number(added), removed: number(removed), lines: list(lines).map(text), more: number(more) };
};

// Only a page of the web opens from a card. Any other address shows as words, which nobody can press by mistake.
const webAddress = (value: string): string | null => /^https?:\/\//i.test(value) && URL.canParse(value) ? new URL(value).href : null;

export function approvalOf(params: Readonly<Record<string, unknown>>): Approval | null {
  const options = approvalOptions(params);
  if (!options.length) return null;
  const files = list(params.trebellFileChanges).map(fileChange).filter(file => file.path);
  const target = fields(params.networkApprovalContext);
  const kind = fields(params.toolCall).kind;
  const title = text(params.trebellTitle) || t(target.host ? "request.approval.network" : files.length || kind === "write" || kind === "edit" ? "request.approval.files" : "request.approval.command");
  const command = text(params.command), parts = list(params.trebellCommand) as CommandPart[];
  const given = text(params.trebellLink), link = webAddress(given);
  // The host is what the person decides on, so words about it never stand in its place.
  const reason = [text(target.host), text(params.reason), link ? "" : given].filter(Boolean).join("\n") || text(params.path);
  const refusal = options.some(option => option.decision === "decline") ? list(params.trebellRefusal) : [];
  const moreFiles = files.length > 0 ? number(params.trebellFileChangesMore) : 0;
  return { kind: "approval", title, reason, access: list(params.trebellAccess).map(text), command, parts: parts.length ? parts : [command], files, moreFiles, link, options, refusal: { note: refusal.includes("note"), stop: refusal.includes("stop") } };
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
      return label ? [{ label, value: text(option.value) || label, description: text(option.description), preview: text(option.preview) }] : [];
    });
    questions.push({ id, header: text(q.header), question: text(q.question), required: q.required !== false, multiple: q.allowMultiple === true, custom: q.allowCustomAnswer !== false, secret: q.secret === true, options, type: q.allowMultiple === true ? "multiselect" : "select", ...(number(q.minChoices) ? { min: number(q.minChoices) } : {}), ...(number(q.maxChoices) ? { max: number(q.maxChoices) } : {}) });
  }
  return questions.length ? { kind: "question", questions } : null;
}
