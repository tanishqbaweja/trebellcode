import { create } from "zustand";
import type { HARNESS_NOTES, HARNESS_REASONS, HARNESS_STATES } from "../../../src/ui-protocol/harnesses.mjs";
import type { HarnessAccount, HarnessUpdate } from "../protocol/wire";

// What the server knows of the harnesses of this computer, by profile (HARNESS-STATE-01, WIRE-HARNESS-01). It comes with the app's start,
// with a harness's models, with the list in Settings, and by itself as a check ends anywhere, so every place says the same of a harness.

export interface HarnessStatus {
  /** The profile's id. */
  readonly id: string;
  readonly kind: string;
  readonly state: (typeof HARNESS_STATES)[number];
  readonly why: (typeof HARNESS_REASONS)[number] | null;
  readonly note: (typeof HARNESS_NOTES)[number] | null;
  /** The limit a check ran out of. */
  readonly seconds?: number;
  /** What the program printed, or its provider said. */
  readonly said?: string | null;
  /** The server's own sentence, for a why this window does not know. */
  readonly detail?: string | null;
  readonly checking: boolean;
  readonly checkedAtMs: number | null;
  /** Whether a message can go to it. */
  readonly available: boolean;
  readonly authenticated?: boolean | null;
  readonly version?: string | null;
  /** What it runs on, in one form for every harness (HARNESS-SIGNIN-01). */
  readonly account?: HarnessAccount | null;
  /** What is known of a newer version of its program (HARNESS-UPDATE-01). */
  readonly update?: Readonly<Partial<HarnessUpdate>> | null;
  /** The slow action of its program that is on its way, while its state is installing. */
  readonly work?: "install" | "update" | "remove";
  /** The version to install in the place of one that does not work here. */
  readonly install?: string | null;
  /** Trebell Code's own copy of its program. */
  readonly copy?: { readonly version: string; readonly bytes: number };
  /** The provider Trebell Native calls. */
  readonly provider?: string | null;
}
interface Known {
  readonly of: Readonly<Record<string, HarnessStatus>>;
  /** Counts the times the list itself changed: a profile came, went or changed, or a harness was switched off or on. */
  readonly lists: number;
}
export const useKnown = create<Known>(() => ({ of: {}, lists: 0 }));

/** Whether a status is from before the one that is held: a read that was on its way while a check ended, which said more since (WIRE-HARNESS-01). */
const older = (status: HarnessStatus, held: HarnessStatus | undefined): boolean =>
  typeof held?.checkedAtMs === "number" && (typeof status.checkedAtMs === "number" ? status.checkedAtMs < held.checkedAtMs : status.state === "checking");
/** Keeps a status the server gave, if it is one, and gives back what is known then. */
export function learnStatus(value: unknown): HarnessStatus | null {
  const status = value as HarnessStatus | null | undefined;
  if (typeof status?.id !== "string" || typeof status.state !== "string") return null;
  const held = useKnown.getState().of[status.id];
  if (older(status, held)) return held!;
  useKnown.setState(({ of }) => ({ of: { ...of, [status.id]: status } }));
  return status;
}
/** Takes what the server says by itself of a harness, or of the list, and gives back the status it learned. */
export function harnessChanged(params: unknown): HarnessStatus | null {
  const { status, list } = (params ?? {}) as { readonly status?: unknown; readonly list?: unknown };
  if (list !== true) return learnStatus(status);
  useKnown.setState(({ lists }) => ({ lists: lists + 1 }));
  return null;
}
export const useStatus = (profile: string | null | undefined): HarnessStatus | null => useKnown(({ of }) => (profile ? (of[profile] ?? null) : null));
/** Whether a status says that the harness cannot be used as it is, which its sentence explains. One that is only being updated, or signs in to another account, still takes a message. */
export const notReady = (status: HarnessStatus | null): status is HarnessStatus => status !== null && !["ready", "checking", "off"].includes(status.state) && !(["installing", "signing-in"].includes(status.state) && status.available);
