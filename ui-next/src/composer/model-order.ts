// The order the model picker offers Trebell Native's models in (COMPOSER-MODEL-01; LEDGER-COMP-158): newest first. Ids that differ only
// in their numbers are versions of one model (claude-opus-4-8, claude-opus-5 and claude-opus-5-5), offered highest version first, a number
// an id lacks counting as 0, so 5 comes after 5.5. Eight digits that end an id are its date, never a version: they only order two ids of
// one version, the later first. A model's versions stay together, and the models go newest first by the latest time the provider says it
// made one of their versions (OpenAI's created seconds, Anthropic's created_at); the models it gives no time for follow, in the order the
// provider listed them. An id is offered once however often the list names it.

/** A model's row in the provider's catalog, as the server passes it on: its id and, where the provider says, when it was made. */
export interface CatalogRow {
  readonly id?: unknown;
  readonly created?: unknown;
  readonly created_at?: unknown;
}

/** One id in the order: the numbers of its version, its date, when it was made, and where the provider listed it. */
interface Version {
  readonly id: string;
  readonly numbers: readonly number[];
  readonly date: number;
  readonly madeAt: number;
  readonly listedAt: number;
}

/** A model with its versions: the latest time one of them was made, and the first place the provider listed one. */
interface Model {
  madeAt: number;
  listedAt: number;
  readonly versions: Version[];
}

const ENDS_WITH_DATE = /\D\d{8}$/;

/** When the provider says it made a model, in seconds since 1970; -Infinity where it says nothing it can be read from. */
function madeAtOf(row: CatalogRow): number {
  if (typeof row.created === "number" && Number.isFinite(row.created)) return row.created;
  if (typeof row.created_at === "string") {
    const ms = Date.parse(row.created_at);
    if (Number.isFinite(ms)) return ms / 1000;
  }
  return -Infinity;
}

/** The model an id is a version of: its letters, each run of numbers (with the dots, dashes or underscores inside it) as one mark. */
const modelOf = (id: string): string => id.toLowerCase().replace(/\d+(?:[._-]\d+)*/g, "#");

/** Newer first: the later made, and between two made at the same time, or with no time given, the one the provider listed first. */
function newer(a: { readonly madeAt: number; readonly listedAt: number }, b: { readonly madeAt: number; readonly listedAt: number }): number {
  if (a.madeAt !== b.madeAt) return b.madeAt > a.madeAt ? 1 : -1;
  return a.listedAt - b.listedAt;
}

/** Higher version first, number by number; then the later date; then the newer. */
function higher(a: Version, b: Version): number {
  for (let at = 0; at < Math.max(a.numbers.length, b.numbers.length); at += 1) {
    const step = (b.numbers[at] ?? 0) - (a.numbers[at] ?? 0);
    if (step !== 0) return step;
  }
  return b.date - a.date || newer(a, b);
}

/** The ids, newest first; rows: the provider's catalog, in the order it listed them, which says when each model was made. */
export function newestFirst(ids: readonly string[], rows: readonly CatalogRow[] = []): string[] {
  const listed = new Map<string, { readonly listedAt: number; readonly madeAt: number }>();
  for (const row of rows) {
    const id = typeof row.id === "string" ? row.id : "";
    if (id !== "" && !listed.has(id)) listed.set(id, { listedAt: listed.size, madeAt: madeAtOf(row) });
  }
  const models = new Map<string, Model>();
  const seen = new Set<string>();
  ids.forEach((id, index) => {
    if (seen.has(id)) return;
    seen.add(id);
    // An id the catalog's rows do not name comes after every id they do, in the list's own order.
    const place = listed.get(id) ?? { listedAt: listed.size + index, madeAt: -Infinity };
    const numbers = (id.match(/\d+/g) ?? []).map(Number);
    const date = ENDS_WITH_DATE.test(id) ? (numbers.pop() ?? 0) : 0;
    const key = modelOf(id);
    let model = models.get(key);
    if (model === undefined) {
      model = { madeAt: -Infinity, listedAt: Infinity, versions: [] };
      models.set(key, model);
    }
    model.madeAt = Math.max(model.madeAt, place.madeAt);
    model.listedAt = Math.min(model.listedAt, place.listedAt);
    model.versions.push({ id, numbers, date, madeAt: place.madeAt, listedAt: place.listedAt });
  });
  return [...models.values()].sort(newer).flatMap(model => model.versions.sort(higher).map(version => version.id));
}
