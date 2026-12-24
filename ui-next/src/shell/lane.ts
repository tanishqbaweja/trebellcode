import { useMemo, useSyncExternalStore } from "react";
import { shownLook, shownWidth, watchLook } from "../appearance/appearance";

/** How wide the person has the conversation's lane (LAYOUT-LANE-01). */
export const useLaneWidth = (): ReturnType<typeof shownWidth> => useSyncExternalStore(watchLook, shownWidth, () => "reading" as const);

/** What of the person's look changes how tall a conversation's rows are (SETTINGS-TYPE-01), against the look's own. */
export interface Reading {
  /** The widest the lane is, in px. */
  readonly widest: number;
  /** The size of its text and the height of its lines, as shares of the look's. */
  readonly size: number;
  readonly line: number;
}
const WIDEST = { reading: 704, wide: 960, full: Infinity } as const;
const FACTS = "reading 15px comfortable ";
const facts = (): string => {
  const { type, density = "comfortable" } = shownLook();
  return [shownWidth(), type?.["fs-conv"] ?? "15px", density, type?.["fs-code"] ?? ""].join(" ");
};
/** The same record until one of these changes, so that rows are estimated again only then. */
export function useReading(): Reading {
  const now = useSyncExternalStore(watchLook, facts, () => FACTS);
  return useMemo(() => {
    const [width, size, density] = now.split(" ") as [keyof typeof WIDEST, string, string];
    return { widest: WIDEST[width], size: parseFloat(size) / 15, line: density === "compact" ? 1.5 / 1.6 : 1 };
  }, [now]);
}
