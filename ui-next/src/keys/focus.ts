// Focus is local to a window. Only mounted, visible controls can reclaim it; when a virtual row has gone the list supplies its own
// entry point. The composer lives inside the conversation region, so the nearest area, not the outer region, owns each control.
const areas = ["sidebar", "conversation", "composer", "panel"];
const field = 'input,textarea,select,[contenteditable]:not([contenteditable="false"])';
const control = 'button,a[href],[role="button"],[role="separator"]';
const shown = (element: HTMLElement | null | undefined): element is HTMLElement => !!element?.isConnected && !element.closest("[inert], [hidden]") && element.getClientRects().length > 0;
const areaOf = (element: Element | null): string => element?.closest<HTMLElement>("[data-tb-area]")?.dataset.tbArea ?? "";
export const inField = (): boolean => !!document.activeElement?.closest(field);
export const modalOpen = (): boolean => !!document.querySelector('[data-tb-layer="dialog"], [data-tb-layer="rename"], [data-tb-layer="palette"]');

// A modal only borrows focus. Navigation or another menu takes it over, even when the new menu opened without a pointer press.
// A dialog over a menu leaves it open, and a menu in a dialog, whose opener is in it, closes at a press beside it there too.
let closeMenu: (() => void) | null = null;
export function watchMenu(inside: (target: Element) => boolean, dismiss: () => void, opener: Element | null = null): () => void {
  const pressed = ({ target }: PointerEvent): void => {
    if (target instanceof Element) {
      const dialog = target.closest("dialog[open]");
      if ((dialog && !dialog.contains(opener)) || inside(target)) return;
    }
    dismiss();
  };
  dismissMenus();
  closeMenu = dismiss;
  document.addEventListener("pointerdown", pressed, true);
  return () => {
    if (closeMenu === dismiss) closeMenu = null;
    document.removeEventListener("pointerdown", pressed, true);
  };
}

export function dismissMenus(): void {
  closeMenu?.();
}

/** Closing a native dialog returns focus, but can leave a text box at offset zero. Keep its selection unless its text changed. */
export function showModalAtCaret(dialog: HTMLDialogElement): () => void {
  const opener = document.activeElement;
  const input = opener instanceof HTMLTextAreaElement || opener instanceof HTMLInputElement ? opener : null;
  const start = input?.selectionStart, end = input?.selectionEnd, direction = input?.selectionDirection, value = input?.value;
  dialog.showModal();
  return () => {
    if (!dialog.open) return;
    dialog.close();
    if (input && input.value === value && start != null && end != null && document.activeElement === input) {
      input.setSelectionRange(start, end, direction ?? "none");
    }
  };
}

/** Send ordinary typing to the end of the draft. Native insertion keeps the first character in the same undo history as the rest. */
function typeHere(text: string | null): boolean {
  const input = document.querySelector<HTMLTextAreaElement>('[data-tb="composer.input"]');
  if (!shown(input) || input.disabled || input.readOnly) return false;
  input.focus({ preventScroll: true });
  input.setSelectionRange(input.value.length, input.value.length);
  if (text && !document.execCommand("insertText", false, text)) {
    input.setRangeText(text, input.value.length, input.value.length, "end");
    input.dispatchEvent(new InputEvent("input", { bubbles: true, data: text, inputType: "insertText" }));
  }
  return true;
}

export function startFocus(): () => void {
  const remembered = new Map<string, HTMLElement>();
  const remember = (): void => {
    const element = document.activeElement;
    if (!(element instanceof HTMLElement) || element.closest("[data-tb-layer]")) return;
    const name = areaOf(element);
    if (name) remembered.set(name, element);
  };
  remember();
  const move = (back: boolean): void => {
    const at = areas.indexOf(areaOf(document.activeElement));
    for (let step = 1; step <= areas.length; step++) {
      const name = areas[((at < 0 && back ? 0 : at) + (back ? -step : step) + areas.length) % areas.length]!;
      const root = document.querySelector<HTMLElement>(`[data-tb-area="${name}"]`);
      if (!shown(root)) continue;
      const last = remembered.get(name);
      const first = root.querySelector<HTMLElement>('[data-tb="composer.input"], [data-tb="panel.tab"], [data-tb="sidebar.row"][aria-current], [data-tb="sidebar.list"][tabindex="0"]')
        ?? root.querySelector<HTMLElement>('[data-tb="sidebar.row"]');
      const next = shown(last) && areaOf(last) === name ? last : name === "conversation" ? root : first ?? root.querySelector<HTMLElement>("button");
      if (!shown(next)) continue;
      next.focus();
      return;
    }
  };
  const keyed = (event: KeyboardEvent): void => {
    if (event.defaultPrevented || event.ctrlKey || event.altKey || event.metaKey) return;
    const typing = inField();
    if (typing && event.key !== "F6") return;
    if (document.querySelector("[data-tb-layer]")) return;
    if (event.isComposing || event.keyCode === 229) {
      if (!typing) typeHere(null);
      return;
    }
    if (event.key === "F6") {
      event.preventDefault();
      if (!event.repeat) move(event.shiftKey);
      return;
    }
    const active = document.activeElement;
    if (["PageUp", "PageDown", "Home", "End", " "].includes(event.key)) {
      if (event.key === " " && active?.closest(control)) return;
      const scroller = document.querySelector<HTMLElement>('[data-tb="conv.scroller"]');
      if (!shown(scroller) || scroller.contains(active)) return;
      event.preventDefault();
      // A key on the page is still the person's scroll, so the conversation must stop following new output as it would for a local key.
      scroller.dispatchEvent(new KeyboardEvent("keydown", { key: event.key, shiftKey: event.shiftKey }));
      const up = event.key === "PageUp" || (event.key === " " && event.shiftKey);
      if (event.key === "Home" || event.key === "End") scroller.scrollTop = event.key === "Home" ? 0 : scroller.scrollHeight;
      else scroller.scrollBy(0, (up ? -1 : 1) * scroller.clientHeight * 0.9);
    } else if ([...event.key].length === 1 && typeHere(event.key)) event.preventDefault();
  };
  const composing = (): void => {
    if (!inField() && !document.querySelector("[data-tb-layer]")) typeHere(null);
  };
  window.addEventListener("focusin", remember);
  window.addEventListener("keydown", keyed);
  window.addEventListener("compositionstart", composing);
  return () => {
    window.removeEventListener("focusin", remember);
    window.removeEventListener("keydown", keyed);
    window.removeEventListener("compositionstart", composing);
  };
}
