import { createStore } from "zustand/vanilla";
import { distinctNames } from "../../../src/choice-names.mjs";
import { t } from "../strings/strings";
import { allowOptions, fields, text, type Decision } from "./answers";

type ObjectFields = Readonly<Record<string, unknown>>;
type Value = string | number | boolean | string[];
type Option = { value: string; label: string };
interface Field {
  id: string;
  label: string;
  description: string;
  required: boolean;
  type: "string" | "integer" | "number" | "boolean" | "select" | "multiselect";
  format: string;
  multiline?: boolean;
  options: Option[];
  min?: number;
  max?: number;
  /** The field for an answer of the person's own that belongs to this list of choices: the two are one question (REQUEST-FORM-01). */
  own?: Field;
}
interface Draft {
  values: Record<string, Value>;
  problem: { id: string; message: string } | null;
}

// Only the flat part of the protocol can be answered here. Never discard an unknown constraint or half a list of choices.
const only = (object: ObjectFields, keys: string[]) => Object.keys(object).every(key => keys.includes(key));
const names = ["title", "description"];
const choices = ["enum", "enumNames", "oneOf", "anyOf"];
const named = (item: ObjectFields) => names.every(key => item[key] === undefined || typeof item[key] === "string");

function optionsOf(item: ObjectFields): Option[] | null {
  const { enum: values, enumNames, oneOf, anyOf } = item;
  if ([values, oneOf, anyOf].filter(value => value !== undefined).length !== 1) return null;
  const list = values ?? oneOf ?? anyOf;
  if (!Array.isArray(list) || !list.length || (enumNames !== undefined && (!values || !Array.isArray(enumNames) || enumNames.length !== list.length))) return null;
  const options: Option[] = [];
  const seen = new Set<string>();
  for (const [index, entry] of list.entries()) {
    const part = fields(entry);
    if (!values && (!only(part, ["const", "title", "type"]) || (part.type !== undefined && part.type !== "string"))) return null;
    const value = values ? entry : part.const;
    const title = values ? enumNames?.[index] : part.title;
    if (typeof value !== "string" || !value.trim() || seen.has(value) || (title !== undefined && (typeof title !== "string" || !title.trim()))) return null;
    seen.add(value);
    options.push({ value, label: title ?? value });
  }
  return distinctNames(options);
}

// A schema has no word for "another answer", so a list of choices that takes one is followed by a text field of its own, named after it.
const ownAnswerOf = (list: Field | undefined, field: Field): boolean => !!list && !list.own && (list.type === "select" || list.type === "multiselect") && field.type === "string" && !field.required &&
  field.id.startsWith(list.id) && /^[\s_.-]*(?:own|other|custom|else|free_?(?:form|text))(?:[\s_.-]*(?:answer|text|value|input|response))?$/i.test(field.id.slice(list.id.length));

function fieldOf(id: string, item: ObjectFields, required: boolean): Field | null {
  const type = item.type;
  if (!id.trim() || ["__proto__", "constructor", "prototype"].includes(id) || !named(item)) return null;
  if (type !== "string" && type !== "boolean" && type !== "integer" && type !== "number" && type !== "array") return null;
  const numeric = type === "number" || type === "integer";
  const range = numeric ? ["minimum", "maximum"] : type === "array" ? ["minItems", "maxItems"] : type === "string" ? ["minLength", "maxLength"] : [];
  const keys = type === "array" ? ["items", "uniqueItems"] : type === "string" ? ["format", ...choices] : [];
  if (!only(item, ["type", "default", ...names, ...keys, ...range])) return null;
  const [min, max] = range.map(key => item[key]);
  const bound = (n: unknown): n is number | undefined => n === undefined || (typeof n === "number" && Number.isFinite(n) && (numeric || (Number.isSafeInteger(n) && n >= 0)));
  if (!bound(min) || !bound(max) || (min !== undefined && max !== undefined && min > max)) return null;
  const label = text(item.title).trim() || id;
  const description = text(item.description);
  const format = item.format === undefined ? "" : item.format;
  if (typeof format !== "string" || !["", "email", "uri", "date", "date-time"].includes(format)) return null;
  if (required && !numeric && max === 0) return null;
  // A text area preserves line feeds, but even it would silently replace a carriage return in the supplied value.
  if (text(item.default).includes("\r")) return null;
  const base = { id, label, description, required, format, min, max };
  if (type === "array" || choices.some(key => key in item)) {
    const list = type === "array" ? fields(item.items) : item;
    if (type === "array" && (!only(list, ["type", ...choices]) || (list.type !== undefined && list.type !== "string") ||
        (item.uniqueItems !== undefined && typeof item.uniqueItems !== "boolean"))) return null;
    const options = optionsOf(list);
    if (!options || (type === "array" && (min ?? 0) > options.length)) return null;
    // An offered choice must still satisfy the string rules. Check the values, not their display titles.
    if (required && type === "string" && !options.some(option => !problem({ ...base, type, options: [] }, option.value))) return null;
    return { ...base, type: type === "array" ? "multiselect" : "select", options };
  }
  // A yes or no nobody has to answer has a third state, unanswered, which a checkbox cannot show.
  const either = type === "boolean" && !required && item.default === undefined ? [{ value: "true", label: t("request.form.yes") }, { value: "false", label: t("request.form.no") }] : [];
  return { ...base, type, options: either, multiline: type === "string" && text(item.default).includes("\n") };
}

const empty = (value: unknown) => value === "" || (Array.isArray(value) && !value.length);

function problem(field: Field, value: unknown): string | null {
  const { label, type, options, format, min, max } = field;
  const invalid = () => t("request.form.invalid", { label });
  const offered = (value: unknown) => options.some(option => option.value === value);
  if (type === "boolean") return typeof value === "boolean" ? null : invalid();
  if (type === "multiselect") {
    if (!Array.isArray(value) || !value.every(offered) || new Set(value).size !== value.length) return invalid();
    if (min !== undefined && value.length < min) return t("request.form.minItems", { label, count: min });
    if (max !== undefined && value.length > max) return t("request.form.maxItems", { label, count: max });
  } else if (type === "number" || type === "integer") {
    if (typeof value !== "number" || !Number.isFinite(value)) return t("request.form.number", { label });
    if (type === "integer" && !Number.isSafeInteger(value)) return t("request.form.integer", { label });
    if (min !== undefined && value < min) return t("request.form.minimum", { label, limit: String(min) });
    if (max !== undefined && value > max) return t("request.form.maximum", { label, limit: String(max) });
  } else {
    if (typeof value !== "string" || (type === "select" && !offered(value))) return invalid();
    const length = Array.from(value).length;
    if (min !== undefined && length < min) return t("request.form.minLength", { label, count: min });
    if (max !== undefined && length > max) return t("request.form.maxLength", { label, count: max });
    if (format === "email" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) return t("request.form.email", { label });
    if (format === "uri" && (/\s/.test(value) || !URL.canParse(value))) return t("request.form.uri", { label });
    if (format === "date" || format === "date-time") {
      const day = value.slice(0, 10);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || !Number.isFinite(Date.parse(day)) || new Date(day).toISOString().slice(0, 10) !== day ||
          (format === "date" ? value !== day : !/^T\d\d:\d\d:\d\d(?:\.\d+)?(?:Z|[+-]\d\d:\d\d)$/.test(value.slice(10)) || !Number.isFinite(Date.parse(value)))) return invalid();
    }
  }
  return null;
}

// The request owns the draft, not the mounted row or the composer. Only its declared fields can reach the wire.
export class FormSheet {
  readonly kind = "form";
  readonly server: string;
  readonly message: string;
  readonly acp: boolean;
  readonly consent: readonly Decision[] | null;
  readonly fields: readonly Field[];
  readonly draft = createStore<Draft>(() => ({ values: {}, problem: null }));

  constructor(server: string, message: string, format: "typed" | "acp" | "consent", fields: Field[], values: Draft["values"]) {
    this.server = server;
    this.message = message;
    this.acp = format === "acp";
    this.consent = format === "consent" ? allowOptions() : null;
    this.fields = fields;
    this.draft.setState({ values });
  }

  write(id: string, value: Value): void {
    const { values } = this.draft.getState();
    if (Object.hasOwn(values, id)) this.draft.setState({ values: { ...values, [id]: value }, problem: null });
  }

  content(): Record<string, Value> | null {
    if (this.consent) return null;
    const { values } = this.draft.getState();
    const result: Record<string, Value> = {};
    for (const field of this.fields.flatMap(field => field.own ? [field, field.own] : [field])) {
      const { id, type, label } = field;
      let value = values[id]!;
      if (empty(value) && !field.required) continue;
      if ((type === "integer" || type === "number") && typeof value === "string" && value !== "") {
        value = /^-?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(value) ? Number(value) : NaN;
      }
      const message = empty(value) ? t("request.form.requiredField", { label }) : problem(field, value);
      if (message) {
        this.draft.setState({ problem: { id, message } });
        return null;
      }
      result[id] = value;
    }
    return result;
  }

  close(): void {
    this.draft.setState({ values: {}, problem: null });
  }
}

/** How many choices a list wants, where that is more than its label says. */
export function countWords({ type, min = 0, max = Infinity, options }: { readonly type: string; readonly min?: number; readonly max?: number; readonly options: readonly unknown[] }): string {
  if (type !== "multiselect" || (min < 2 && max >= options.length)) return "";
  if (max >= options.length) return t("request.form.atLeast", { count: min });
  return min < 2 ? t("request.form.atMost", { count: max }) : min === max ? t("request.form.exactly", { count: min }) : t("request.form.between", { min: String(min), max: String(max) });
}

export function formOf(params: ObjectFields): FormSheet | null {
  // Native can omit mode. An approval or an out-of-band challenge with a schema is not a form.
  const envelope = ["threadId", "serverName", "message", "mode", "requestedSchema", "_meta"];
  if (!only(params, [...envelope, "turnId", "itemId", "sessionId"]) ||
      (params.mode !== undefined && params.mode !== "form") || !text(params.serverName).trim() || typeof params.message !== "string") return null;
  const meta = fields(params._meta);
  if (params._meta != null && params._meta !== meta) return null;
  const source = meta.trebell_source;
  if (source !== undefined && source !== "native" && source !== "claude" && source !== "acp") return null;
  const schema = fields(params.requestedSchema), properties = fields(schema.properties);
  if (schema.type !== "object" || !named(schema) || !only(schema, ["type", "properties", "required", "$schema", "additionalProperties", ...names]) ||
      (schema.additionalProperties !== undefined && typeof schema.additionalProperties !== "boolean")) return null;
  const required = schema.required === undefined ? [] : schema.required;
  if (!Array.isArray(required) || required.some(id => typeof id !== "string" || !Object.hasOwn(properties, id)) || new Set(required).size !== required.length) return null;
  // Only the relay's explicit offer can ask for consent. The empty fallback of fields() is not an empty properties object.
  if (meta.persist !== undefined) {
    if (source !== "claude" || params.mode !== "form" || !params.message.trim() || !only(params, envelope) ||
        !only(meta, ["trebell_source", "persist"]) || !Array.isArray(meta.persist) || meta.persist.length !== 1 || meta.persist[0] !== "session" ||
        !only(schema, ["type", "properties", "required", "additionalProperties"]) || schema.additionalProperties === true ||
        schema.properties !== properties || Object.keys(properties).length) return null;
    return new FormSheet(text(params.serverName), params.message, "consent", [], {});
  }
  if (Object.keys(meta).some(key => /^(codex_|approval|challenge|url|persist|verification)/i.test(key))) return null;
  const list: Field[] = [], values: Draft["values"] = {};
  for (const [id, raw] of Object.entries(properties)) {
    const item = fields(raw), field = fieldOf(id, item, required.includes(id));
    if (!field) return null;
    const initial = item.default;
    if (initial !== undefined && problem(field, initial)) return null;
    values[id] = initial !== undefined ? initial as Value : field.type === "multiselect" ? [] : field.type === "boolean" && field.required ? false : "";
    const before = list.at(-1);
    if (before && ownAnswerOf(before, field)) before.own = field;
    else list.push(field);
  }
  return list.length ? new FormSheet(text(params.serverName), params.message, source === "acp" ? "acp" : "typed", list, values) : null;
}
