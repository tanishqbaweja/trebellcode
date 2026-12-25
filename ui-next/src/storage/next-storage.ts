// The browser storage the new UI keeps. Both UIs load from one origin and share it, so every key the new UI writes starts with
// "trebell-next:" and it writes no key of the classic's (WIRE-COEXIST-01). A storage that is missing or refuses (a private window, a
// full disk) reads as empty and drops the write: the view is all it holds, never anything the server needs.

const PREFIX = "trebell-next:";

export type NextKey = "appearance" | "panel" | "drafts" | "layout" | "sidebar" | "composer" | "pictures" | "settings" | "update" | "private" | "usage";

/** The storage key of one of the new UI's own values. */
export const nextKey = (name: NextKey): string => PREFIX + name;

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

/** The parsed value stored under key, or null when there is none or it is not JSON. */
export function readJson(storage: StorageLike | null | undefined, key: string): unknown {
  try {
    const text = storage?.getItem(key);
    return text == null ? null : (JSON.parse(text) as unknown);
  } catch {
    return null;
  }
}

/** Stores value under one of the new UI's own keys; the key is always the new UI's, so no classic key can be written through it. */
export function writeNextJson(storage: StorageLike | null | undefined, name: NextKey, value: unknown): void {
  try {
    storage?.setItem(nextKey(name), JSON.stringify(value));
  } catch {
    // A storage that refuses keeps the value for this page only.
  }
}

/** The page's local storage, or null where there is none (a render outside the browser). */
export function localStore(): StorageLike | null {
  try {
    return typeof localStorage === "undefined" ? null : localStorage;
  } catch {
    return null;
  }
}

/** The window's session storage, which each window keeps for itself, or null where there is none. */
export function sessionStore(): StorageLike | null {
  try {
    return typeof sessionStorage === "undefined" ? null : sessionStorage;
  } catch {
    return null;
  }
}
