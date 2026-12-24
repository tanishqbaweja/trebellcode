import { createStore } from "zustand/vanilla";
import { desktopPart } from "../shell/desktop";
import { localStore, nextKey, readJson, writeNextJson } from "../storage/next-storage";

// How an update of Trebell Code stands (SETTINGS-ABOUT-01), as the desktop app tells it: the notice and the row in About read it here. A
// browser tab updates nothing, so there it stays null.

export interface UpdateState {
  readonly status: "idle" | "checking" | "current" | "available" | "downloading" | "downloaded" | "installing" | "error" | "development";
  readonly currentVersion: string | null;
  readonly availableVersion: string | null;
  readonly percent: number | null;
  readonly error: string | null;
  /** Which step the error is about. */
  readonly failed: "check" | "download" | "install" | null;
  /** When the release server answered last. */
  readonly checkedAtMs: number | null;
}
interface Updates {
  get(): Promise<UpdateState>;
  check(): Promise<UpdateState>;
  download(): Promise<UpdateState>;
  install(): Promise<unknown>;
  onState(heard: (state: UpdateState) => void): () => void;
}
export const updates = (): Updates | null => desktopPart<Updates>("updates");

export const appUpdate = createStore<{
  readonly state: UpdateState | null;
  /** The version whose notice the person has put away. */
  readonly dismissed: string | null;
}>(() => ({ state: null, dismissed: null }));

/** Follows it for as long as the shell shows. Returns the way to stop. */
export function watchUpdate(): () => void {
  const bridge = updates();
  if (!bridge) return () => {};
  const kept = readJson(localStore(), nextKey("update")) as { readonly dismissed?: unknown } | null;
  if (typeof kept?.dismissed === "string") appUpdate.setState({ dismissed: kept.dismissed });
  // What it tells while the first answer is on its way is newer than that answer.
  let heard = false;
  const stop = bridge.onState(state => { heard = true; appUpdate.setState({ state }); });
  void bridge.get().then(state => { if (!heard) appUpdate.setState({ state }); }, () => {});
  return stop;
}

/** Puts the notice of a version away, in every window and after a reload, until another is out. */
export function dismissUpdate(version: string): void {
  appUpdate.setState({ dismissed: version });
  writeNextJson(localStore(), "update", { dismissed: version });
}

/** Does a step of it. What a step fails with is in the state it leaves, so nobody has to catch it. */
export const updateStep = (step: "check" | "download" | "install"): void => void updates()?.[step]().catch(() => {});
