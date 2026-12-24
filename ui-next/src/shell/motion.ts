import { useSyncExternalStore } from "react";

// Whether a working mark may pulse now (PRIN-MOTION-01): the page is visible, and the person has not asked for reduced motion.

const asked = (): MediaQueryList | null => (typeof window.matchMedia === "function" ? window.matchMedia("(prefers-reduced-motion: reduce)") : null);
function watch(changed: () => void): () => void {
  const media = asked();
  media?.addEventListener("change", changed);
  document.addEventListener("visibilitychange", changed);
  return () => {
    media?.removeEventListener("change", changed);
    document.removeEventListener("visibilitychange", changed);
  };
}
const allowed = (): boolean => document.visibilityState !== "hidden" && asked()?.matches !== true;

/** Whether the computer asks for less motion. */
export const useStill = (): boolean => useSyncExternalStore(watch, () => asked()?.matches === true, () => false);
export const useMayPulse = (): boolean => useSyncExternalStore(watch, allowed, () => true);
