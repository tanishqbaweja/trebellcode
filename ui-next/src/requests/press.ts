import type { KeyboardEvent, MouseEvent } from "react";
import { pressOnce } from "../press/press-once";

// A nearby second click can start a fresh click count when the card or chip went away. Catch it before even the page behind the
// card can see it. A press anywhere else releases the hold at once. Enter and Space repeats already belong to pressOnce.
const REST_MS = 500;
const POINTER = ["pointerdown", "mousedown", "mouseup", "click", "dblclick"] as const;

export function requestPress(run: () => void) {
  return pressOnce((event: MouseEvent<HTMLButtonElement>) => {
    if (event.detail > 0) {
      const { clientX, clientY } = event;
      const release = (): void => {
        window.clearTimeout(timer);
        for (const type of POINTER) window.removeEventListener(type, next, true);
      };
      const next = (press: globalThis.MouseEvent): void => {
        if (Math.hypot(press.clientX - clientX, press.clientY - clientY) >= 24) return release();
        if (press.type === "click" && !press.detail) return;
        press.preventDefault();
        press.stopImmediatePropagation();
      };
      const timer = window.setTimeout(release, REST_MS);
      for (const type of POINTER) window.addEventListener(type, next, true);
    }
    run();
  });
}

/** A question's Escape cancels only with the keyboard in that question. A quick second Escape cannot fall through to Stop. */
export function questionKey(event: KeyboardEvent, cancel: () => void): void {
  if (event.key !== "F6") event.stopPropagation();
  if (event.key !== "Escape" || event.nativeEvent.isComposing) return;
  event.preventDefault();
  if (event.repeat || event.ctrlKey || event.altKey || event.metaKey || event.shiftKey) return;
  const rest = (press: globalThis.KeyboardEvent): void => {
    if (press.key !== "Escape") return;
    press.preventDefault();
    press.stopImmediatePropagation();
  };
  window.addEventListener("keydown", rest, true);
  window.setTimeout(() => window.removeEventListener("keydown", rest, true), REST_MS);
  cancel();
}
