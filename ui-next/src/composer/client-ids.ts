// The window's own id for a message it sends (WIRE-SUBMIT-01's clientMessageId), which the server stores as the message's clientId and
// by which it knows a submit sent again. The server keeps each id it took for 10 minutes and refuses a different message under an id it
// still keeps, so an id counted per page load would meet the one the page before the reload sent. Each is a random UUID instead, unique
// across page loads and windows (DECISIONS, S1-10a repair question), as the server's own submission ids are (WIRE-SUBMIT-05).

/** What the ids are made from: the browser's crypto, whose randomUUID only a secure page has. */
export interface RandomSource {
  readonly randomUUID?: () => string;
  getRandomValues(array: Uint8Array<ArrayBuffer>): Uint8Array<ArrayBuffer>;
}

const hex = (bytes: Uint8Array): string => [...bytes].map(byte => byte.toString(16).padStart(2, "0")).join("");

/** A random version 4 UUID from 16 random bytes, as randomUUID makes one (RFC 9562). */
function uuidFrom(random: RandomSource): string {
  const bytes = random.getRandomValues(new Uint8Array(16));
  bytes[6] = ((bytes[6] ?? 0) & 0x0f) | 0x40;
  bytes[8] = ((bytes[8] ?? 0) & 0x3f) | 0x80;
  const digits = hex(bytes);
  return `${digits.slice(0, 8)}-${digits.slice(8, 12)}-${digits.slice(12, 16)}-${digits.slice(16, 20)}-${digits.slice(20)}`;
}

/**
 * A new client id for a message the person sends: "c-" and a random UUID. A page that is not a secure context (an http address of another
 * computer) has no randomUUID, and the UUID is made from random bytes the same way.
 */
export function newClientMessageId(random: RandomSource = globalThis.crypto): string {
  return `c-${typeof random.randomUUID === "function" ? random.randomUUID() : uuidFrom(random)}`;
}
