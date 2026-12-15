// Copying text to the clipboard (CONV-TEXT-02): through the Clipboard API, else the older copy command on a hidden field, which a page
// whose clipboard access is refused (or a browser without the API) still allows. This is the classic window's helper
// (ui/src/clipboard.js) carried over with its tests. It says whether the text was copied; it never throws.

/** What the copy reads of the browser, given by a test in place of the page's own. */
export interface ClipboardScope {
  readonly navigatorObj?: { readonly clipboard?: { writeText?: (text: string) => Promise<void> } } | null;
  readonly documentObj?: ClipboardDocument | null;
}

interface CopyField {
  value: string;
  readonly style?: Record<string, string>;
  setAttribute?(name: string, value: string): void;
  focus?(): void;
  select?(): void;
  remove?(): void;
}

interface FocusOwner {
  readonly isConnected?: boolean;
  focus?(options?: { preventScroll?: boolean }): void;
}

interface ClipboardDocument {
  readonly body?: { appendChild(node: unknown): unknown } | null;
  readonly activeElement?: FocusOwner | null;
  createElement?(tag: "textarea"): CopyField;
  execCommand?(command: string): boolean;
}

export async function writeClipboardText(value: unknown, scope: ClipboardScope = {}): Promise<boolean> {
  const navigatorObj = scope.navigatorObj === undefined ? (globalThis.navigator as ClipboardScope["navigatorObj"]) : scope.navigatorObj;
  const documentObj = scope.documentObj === undefined ? (globalThis.document as unknown as ClipboardDocument | undefined) : scope.documentObj;
  const text = String(value ?? "");
  if (!text) return false;
  const clipboard = navigatorObj?.clipboard;
  const modern = clipboard?.writeText;
  if (typeof modern === "function") {
    try {
      await modern.call(clipboard, text);
      return true;
    } catch {
      // A refused write falls through to the copy command.
    }
  }
  if (!documentObj?.body || typeof documentObj.createElement !== "function" || typeof documentObj.execCommand !== "function") return false;
  const input = documentObj.createElement("textarea");
  input.value = text;
  input.setAttribute?.("readonly", "");
  if (input.style) {
    input.style["position"] = "fixed";
    input.style["opacity"] = "0";
    input.style["pointerEvents"] = "none";
  }
  // The copy borrows the keyboard for its hidden field; the control that had it (the Copy button pressed) gets it back.
  const owner = documentObj.activeElement;
  documentObj.body.appendChild(input);
  try {
    input.focus?.();
    input.select?.();
    return Boolean(documentObj.execCommand("copy"));
  } catch {
    return false;
  } finally {
    input.remove?.();
    if (owner?.isConnected && owner !== (documentObj.body as unknown)) owner.focus?.({ preventScroll: true });
  }
}
