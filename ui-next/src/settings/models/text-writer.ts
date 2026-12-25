import { createStore } from "zustand/vanilla";
import { settingsWindow } from "../window";

// Who writes short texts (PROVIDER-TEXTS-01), as the settings hold it, what is filled in and not saved yet, and what the program that was typed says.

/** null for the harness in use. */
export type TextWriter = null | { readonly provider: string; readonly model: string } | { readonly address: string; readonly model: string };
const isRecord = (value: unknown): value is Readonly<Record<string, unknown>> => typeof value === "object" && value !== null && !Array.isArray(value);
export function writerOf(value: unknown): TextWriter {
  if (!isRecord(value) || typeof value["model"] !== "string") return null;
  if (typeof value["address"] === "string") return { address: value["address"], model: value["model"] };
  return typeof value["provider"] === "string" ? { provider: value["provider"], model: value["model"] } : null;
}
export type WriterKind = "harness" | "provider" | "program";
export const kindOfWriter = (writer: TextWriter): WriterKind => (writer === null ? "harness" : "address" in writer ? "program" : "provider");

/** What stands in the row and counts only once it is whole: a provider without a model yet, or a program's address and model until Save. */
export interface TypedWriter {
  readonly kind: "provider" | "program";
  readonly address: string;
  readonly model: string | null;
}
/** By the place it is for; "" for this computer. */
export const typedWriters = createStore<Readonly<Record<string, TypedWriter | undefined>>>(() => ({}));
export const typeWriter = (place: string, typed: TypedWriter | undefined): void => typedWriters.setState({ [place]: typed });

export type WriterCode = "no-key" | "refused" | "not-answering" | "no-model" | "no-models" | "empty" | "not-here" | "cannot-write";
/** How a program stands: its models, or why there are none to pick. */
export interface Program {
  readonly state: "asking" | "listed" | "none" | "failed";
  readonly models: readonly string[];
  readonly code: WriterCode | null;
  readonly reason: string | null;
}
export const programs = createStore<Readonly<Record<string, Program>>>(() => ({}));
export type Tried = { readonly state: "testing" } | { readonly state: "answered"; readonly ms: number } | { readonly state: "failed"; readonly code: WriterCode | null; readonly reason: string | null };

async function ask(body: unknown): Promise<Readonly<Record<string, unknown>>> {
  const response = await fetch("/api/short-texts", { method: "POST", headers: { "content-type": "application/json", accept: "application/json" }, body: JSON.stringify(body) });
  const answer: unknown = await response.json().catch(() => null);
  return isRecord(answer) ? answer : { error: String(response.status) };
}
const codeOf = (answer: Readonly<Record<string, unknown>>): WriterCode | null => (typeof answer["code"] === "string" ? (answer["code"] as WriterCode) : null);
const reasonOf = (answer: Readonly<Record<string, unknown>>): string | null => (typeof answer["reason"] === "string" ? answer["reason"] : codeOf(answer) === null && typeof answer["error"] === "string" ? answer["error"] : null);
const lost = (error: unknown): Readonly<Record<string, unknown>> => ({ error: error instanceof Error ? error.message : String(error) });

/** Asks the program at an address for its models, once at a time. */
export async function askProgram(address: string): Promise<void> {
  if (address === "" || programs.getState()[address]?.state === "asking") return;
  programs.setState({ [address]: { state: "asking", models: [], code: null, reason: null } });
  const answer = await ask({ action: "models", address }).catch(lost), models = Array.isArray(answer["models"]) ? answer["models"].filter((model): model is string => typeof model === "string") : [];
  programs.setState({ [address]: models.length > 0 ? { state: "listed", models, code: null, reason: null } : { state: codeOf(answer) === "no-models" ? "none" : "failed", models: [], code: codeOf(answer), reason: reasonOf(answer) } });
}
/** Has a writer write a few words, saved or not. */
export async function tryWriter(writer: NonNullable<TextWriter>): Promise<Tried> {
  const answer = await ask({ action: "test", shortTexts: writer }).catch(lost);
  return answer["ok"] === true ? { state: "answered", ms: Number(answer["durationMs"]) } : { state: "failed", code: codeOf(answer), reason: reasonOf(answer) };
}
settingsWindow.subscribe(({ open }, before) => {
  if (open !== null || before.open === null) return;
  typedWriters.setState({}, true);
  programs.setState({}, true);
});
