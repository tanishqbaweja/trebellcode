import { currentRoute } from "../router/router";

// Keys and the palette can load before the thread screen. A command belongs to the mounted thread only while its route still shows.
interface Action {
  readonly threadId: string;
  readonly run: () => void;
}
let stop: Action | null = null;
let oldest: Action | null = null;

function shown(action: Action | null): boolean {
  const route = currentRoute();
  return route.name === "thread" && route.threadId === action?.threadId;
}

export function bindStop(threadId: string, run: () => void): () => void {
  const action = { threadId, run };
  stop = action;
  return () => { if (stop === action) stop = null; };
}

export function bindSendNow(threadId: string, run: () => void): () => void {
  const action = { threadId, run };
  oldest = action;
  return () => { if (oldest === action) oldest = null; };
}

export const canStopShownThread = (): boolean => shown(stop);
export const hasShownQueue = (): boolean => shown(oldest);

/** Stop the shown turn or cancel its pending send, including while the person is composing another message. */
export function stopShownThread(): void {
  if (shown(stop)) stop?.run();
}

export function sendOldestNow(): void {
  if (shown(oldest)) oldest?.run();
}
