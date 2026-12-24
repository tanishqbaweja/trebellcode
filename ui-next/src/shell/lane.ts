import { useSyncExternalStore } from "react";
import { shownWidth, watchLook } from "../appearance/appearance";

/** How wide the person has the conversation's lane (LAYOUT-LANE-01). */
export const useLaneWidth = (): ReturnType<typeof shownWidth> => useSyncExternalStore(watchLook, shownWidth, () => "reading" as const);
