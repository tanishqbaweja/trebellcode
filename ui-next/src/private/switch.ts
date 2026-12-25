import { localStore, nextKey, readJson, writeNextJson } from "../storage/next-storage";

// "Cover private details" (SETTINGS-PRIVATE-01). The search for them and the bars are code of their own, which comes after the first paint. A
// page that opens with the switch on shows no words until it is there, and does not wait for the settings to say so.

const loadCover = () => import("./cover");
let stop: (() => void) | null = null;
let wanted = false;
const say = (state: string | null): void => {
  if (state === null) document.documentElement.removeAttribute("data-tb-private");
  else document.documentElement.setAttribute("data-tb-private", state);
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
  }, (error: unknown) => console.error("Private details could not be covered", error));
}

/** As the page starts: as the switch stood last in this browser. */
export function startPrivate(): void {
  const kept = readJson(localStore(), nextKey("private")) as { readonly on?: unknown } | null;
  if (kept?.on === true) coverPrivate(true);
  else loadCover().catch((error: unknown) => console.error("The cover of private details could not be loaded", error));
}

/** A text for where no bar can lie, such as an alert, as others may read it. */
export const forOthers = async (text: string): Promise<string> => (wanted ? (await loadCover()).inBlocks(text) : text);
