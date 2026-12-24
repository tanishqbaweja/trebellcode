import type { StringEntry } from "./strings";

/** The words of Harnesses (docs/ui-spec/strings.md, 17-harnesses). */
export const HARNESSES_STRINGS = {
  "harnesses.state.keyRefused": "Key refused",
  "harnesses.key": "{provider} API key",
  "harnesses.key.stops": { one: "{count} thread is working on this key and is stopped.", other: "{count} threads are working on this key and are stopped." },
} as const satisfies Readonly<Record<string, StringEntry>>;
