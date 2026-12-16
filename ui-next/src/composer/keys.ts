// The composer's Enter (COMPOSER-KEYS-01): Enter sends, and Shift+Enter starts a new line. In M1 Ctrl+Enter (Cmd+Enter on macOS) does
// what Enter does; a send that starts its task without opening it comes in M4. A held Enter acts once: only its press sends, and its
// repeats do nothing, not even a new line, so a held Enter never leaves lines behind in the next draft. While an input method composes
// (Japanese, Chinese, Korean and others), Enter is the input method's: it ends the composition and never sends (PRIN-KEYS-01). The
// browser marks such a key as composing, or, for the key the input method took, with key code 229.

/** What the composer needs of a key press: the key, its modifiers, whether it repeats a held key and whether an input method composes. */
export interface EnterKey {
  readonly key: string;
  readonly shiftKey: boolean;
  readonly altKey: boolean;
  readonly ctrlKey: boolean;
  readonly metaKey: boolean;
  readonly repeat: boolean;
  readonly isComposing: boolean;
  readonly keyCode: number;
}

/**
 * What Enter does in the text box: send (if Send would), start a new line (the browser's own), the input method's (nothing of the
 * composer's), or a held Enter's repeat (nothing at all); null for a key that is not the composer's Enter.
 */
export type EnterAction = "send" | "line" | "compose" | "repeat" | null;

// The key code the browser gives a key an input method took.
const INPUT_METHOD_KEY = 229;

export function enterAction(key: EnterKey): EnterAction {
  if (key.key !== "Enter") return null;
  if (key.isComposing || key.keyCode === INPUT_METHOD_KEY) return "compose";
  if (key.altKey) return null;
  // A held Shift+Enter types its new lines as any held key types.
  if (key.shiftKey) return "line";
  if (key.repeat) return "repeat";
  return "send";
}
