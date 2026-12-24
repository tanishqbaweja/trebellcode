import { useLayoutEffect } from "react";
import { create } from "zustand";

/** The harness the shown composer sends to, which a notice about a harness's setup is for (LAYOUT-NOTICES-01); null while none shows. */
export const useShownHarness = create<{ readonly harness: string | null }>(() => ({ harness: null }));

/** A screen with a composer says which harness that one sends to. */
export function useSendsTo(harness: string): void {
  useLayoutEffect(() => {
    useShownHarness.setState({ harness });
    return () => useShownHarness.setState({ harness: null });
  }, [harness]);
}
