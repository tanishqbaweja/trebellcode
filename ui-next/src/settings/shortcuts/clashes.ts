import { shadowedKeybindings } from "../../../../ui/src/keybindings.js";
import type { KeyRule } from "../../keys/rules";

/** Which rules never run because a later one on the same keys always does (SETTINGS-KEYS-01), by their places in the list. */
export interface Clashes {
  /** The places of the rules that run instead of one. */
  readonly takenBy: ReadonlyMap<number, readonly number[]>;
  /** The places of the rules one takes the key from. */
  readonly takes: ReadonlyMap<number, readonly number[]>;
}
export function clashesOf(rules: readonly KeyRule[]): Clashes {
  // The classic tells of commands. Here one can have several keys, so each rule goes by its place.
  const found = shadowedKeybindings(rules.map((rule, at) => ({ ...rule, command: String(at) }))) as ReadonlyMap<string, { readonly by: readonly string[] }>;
  const takenBy = new Map([...found].map(([at, { by }]) => [Number(at), by.map(Number)] as const)), takes = new Map<number, number[]>();
  for (const [loser, winners] of takenBy) for (const winner of winners) takes.set(winner, [...(takes.get(winner) ?? []), loser]);
  return { takenBy, takes };
}
