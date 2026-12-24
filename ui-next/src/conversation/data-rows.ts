// Data laid out to be read (CONV-STEP-02): what a call was given or answered with, when that is no text, as a line for each of its values,
// what stands inside another one step further in. No braces, quotes or commas are left of it.

/** One line of laid-out data: how far in it stands, its name (a list's entries are numbered), and its value, or null for one that only heads what follows. */
export interface DataRow {
  readonly depth: number;
  readonly name: string;
  readonly value: string | null;
}

const MOST_ROWS = 200;
const DEEPEST = 6;

const isPlain = (value: unknown): value is string | number | boolean | null | undefined => value === null || typeof value !== "object";
const shown = (value: string | number | boolean | null | undefined): string => (value === null || value === undefined ? "" : String(value));

/** The rows of a value, and how many more there are than are shown. */
export function dataRows(value: unknown): { readonly rows: readonly DataRow[]; readonly more: number } {
  const rows: DataRow[] = [];
  let more = 0;
  const add = (row: DataRow): void => {
    if (rows.length < MOST_ROWS) rows.push(row);
    else more += 1;
  };
  const walk = (entry: unknown, name: string, depth: number): void => {
    if (isPlain(entry)) return add({ depth, name, value: shown(entry) });
    // A list of plain values reads on one line, unless one of them has lines of its own.
    if (Array.isArray(entry) && entry.every(isPlain) && !entry.some(part => String(part).includes("\n"))) return add({ depth, name, value: entry.map(shown).join(", ") });
    if (depth >= DEEPEST) return add({ depth, name, value: JSON.stringify(entry) });
    if (name) add({ depth, name, value: null });
    const inside = name ? depth + 1 : depth;
    for (const [key, part] of Array.isArray(entry) ? entry.map((part, index) => [String(index + 1), part] as const) : Object.entries(entry as Record<string, unknown>)) walk(part, key, inside);
  };
  // Nothing at all has no row.
  if (value !== null && value !== undefined && value !== "") walk(value, "", 0);
  return { rows, more };
}

/** A text that is data written as JSON, as the data, or null for any other text. */
export function dataOf(value: string): unknown {
  const start = value.trimStart()[0];
  if (start !== "{" && start !== "[") return null;
  try {
    return JSON.parse(value) as unknown;
  } catch {
    return null;
  }
}
