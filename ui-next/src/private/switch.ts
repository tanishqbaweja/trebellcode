import { createStore } from "zustand/vanilla";
import { localStore, nextKey, readJson, writeNextJson } from "../storage/next-storage";

// "Cover private details" (SETTINGS-PRIVATE-01). The search for them and the bars are code of their own, which comes after the first paint. A
// page that opens with the switch on shows no words until it is there, and does not wait for the settings to say so.

/** No bars can be drawn though the person wants them: nothing shows then but the question what to do (Uncovered). */
export const coverFailed = createStore<boolean>(() => false);
const loadCover = () => import("./cover");
let stop: (() => void) | null = null;
let wanted = false;
const say = (state: "starting" | "true" | "failed" | null): void => {
  if (state === null) document.documentElement.removeAttribute("data-tb-private");
  else document.documentElement.setAttribute("data-tb-private", state);
  coverFailed.setState(state === "failed", true);
};

/** Covers what others should not read, or shows it again. */
export function coverPrivate(on: boolean): void {
  if (on === wanted) return;
  wanted = on;
  writeNextJson(localStore(), "private", { on });
  if (!on) {
    stop?.();
    stop = null;
    return say(null);
  }
  say("starting");
  loadCover().then(({ startCover }) => {
    if (!wanted || stop) return;
    stop = startCover(document.body);
    say("true");
  }).catch((error: unknown) => {
    console.error("Private details could not be covered", error);
    if (wanted) say("failed");
  });
}

/** As the page starts: as the switch stood last in this browser. */
export function startPrivate(): void {
  const kept = readJson(localStore(), nextKey("private")) as { readonly on?: unknown } | null;
  if (kept?.on === true) coverPrivate(true);
}

/** A text for where no bar can lie, such as an alert, as others may read it. */
export const forOthers = async (text: string): Promise<string> => (wanted ? loadCover().then(({ inBlocks }) => inBlocks(text), () => "\u2588".repeat(5)) : text);
