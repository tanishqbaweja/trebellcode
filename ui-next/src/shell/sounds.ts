import { nextUiOf, type Settings } from "../settings/values";

// The sounds that go with what calls the person (SETTINGS-ALERTS-01). They are Trebell's own files, and the window plays them itself.

export const SOUNDS = ["chime", "two-notes", "knock", "bell", "pop"] as const;
export type Sound = (typeof SOUNDS)[number];
/** What calls: a turn that ended, or a thread that waits for the person. */
export type Calls = "done" | "waits";
const CAME: Readonly<Record<Calls, Sound>> = { done: "chime", waits: "two-notes" };
/** Which sound each of the two has, or none. */
export function soundsOf(settings: Settings): Readonly<Record<Calls, Sound | "none">> {
  const held = nextUiOf(settings)["sounds"] as Partial<Record<Calls, unknown>> | null | undefined;
  const picked = (calls: Calls): Sound | "none" => [...SOUNDS, "none" as const].find(sound => sound === held?.[calls]) ?? CAME[calls];
  return { done: picked("done"), waits: picked("waits") };
}

/** Plays one to its end. It fails where this computer has nothing to play it on. */
export async function playSound(sound: Sound): Promise<void> {
  const audio = new Audio(`/next/sounds/${sound}.ogg`);
  const over = new Promise<void>(resolve => { for (const event of ["ended", "error", "pause"]) audio.addEventListener(event, () => resolve(), { once: true }); });
  await audio.play();
  await over;
}

/** How long one that has played stays silent for what else calls at that moment. */
const APART_MS = 1_000;
const played: Record<Calls, number> = { done: -Infinity, waits: -Infinity };
/** Plays the sound for what calls. One that cannot be played is passed over: the alert and the sidebar say the same. */
export function soundFor(calls: Calls, sound: Sound | "none", now = performance.now()): void {
  if (sound === "none" || now - played[calls] < APART_MS) return;
  played[calls] = now;
  playSound(sound).catch(() => {});
}
