import { useLayoutEffect } from "react";
import { navigate } from "../router/router";

interface Arrival {
  readonly id: string;
  readonly focus: boolean;
  readonly top: number | undefined;
  readonly duration: number;
  readonly selection: [number, number] | null;
}
let arrival: Arrival | null = null;

/** Only a submit still on its own start screen may navigate. A dialog that took the keyboard meanwhile keeps it. */
export function dockDraft(id: string, start: HTMLElement, duration: number): void {
  const card = start.querySelector<HTMLElement>('[data-tb="composer"]');
  const field = card?.querySelector<HTMLTextAreaElement>("textarea");
  arrival = {
    id,
    focus: !!card?.contains(document.activeElement) || document.activeElement === document.body,
    selection: field && field.value ? [field.selectionStart, field.selectionEnd] : null,
    top: duration > 0 ? card?.getBoundingClientRect().top : undefined,
    duration,
  };
  navigate({ name: "thread", threadId: id });
}

/** Consume the handoff outside React. The compiler treats a module variable read in a hook as constant, even across a write. */
function takeArrival(): Arrival | null {
  const move = arrival;
  arrival = null;
  return move;
}

/** Mounted inside the same suspense boundary as the thread, so even a late screen load receives the keyboard on its first frame. */
export function DraftArrival({ threadId }: { readonly threadId: string }) {
  useLayoutEffect(() => {
    const move = takeArrival();
    if (!move || move.id !== threadId) return;
    const card = document.querySelector<HTMLElement>('[data-tb="thread"] [data-tb="composer"]');
    if (!card) return;
    if (move.focus && document.activeElement === document.body) {
      const field = card.querySelector("textarea");
      field?.focus({ preventScroll: true });
      if (move.selection) field?.setSelectionRange(...move.selection);
    }
    if (move.top === undefined || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const shift = move.top - card.getBoundingClientRect().top;
    card.animate([{ transform: `translateY(${String(shift)}px)` }, { transform: "translateY(0)" }], { duration: move.duration, easing: getComputedStyle(card).getPropertyValue("--ease-out") });
  }, [threadId]);
  return null;
}
