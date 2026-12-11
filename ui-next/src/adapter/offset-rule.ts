// The offset rule (WIRE-RESYNC-01): what the window does with a delta at offset for an item of which it holds held characters (UTF-16
// code units, as a string's length counts them). A delta that starts where the held text ends is appended; one whose text the window
// holds already is dropped; any other (one past the end, or one that starts inside the held text and goes past it) means the window
// missed or repeated a piece, so it reads the item again. The classic applies the same rule to Native's drafts
// (ui/src/assistant-stream-sync.js).

export type DeltaPlace = "append" | "drop" | "read";

export function placeDelta(held: number, offset: number, length: number): DeltaPlace {
  if (!Number.isSafeInteger(offset) || offset < 0) return "read";
  if (offset === held) return "append";
  if (offset + length <= held) return "drop";
  return "read";
}
