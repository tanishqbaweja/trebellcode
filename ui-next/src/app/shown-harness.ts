import { useLayoutEffect } from "react";
import { create } from "zustand";

/**
 * The harness the shown composer sends to, which a notice about a harness's setup is for (LAYOUT-NOTICES-01); null while none shows. told:
 * the composer says itself that it is not ready, so no notice says it again.
 */
export const useShownHarness = create<{ readonly harness: string | null; readonly told: boolean }>(() => ({ harness: null, told: false }));

/** A screen with a composer says which harness that one sends to. */
export function useSendsTo(harness: string, told = false): void {
  useLayoutEffect(() => {
    useShownHarness.setState({ harness, told });
    return () => useShownHarness.setState({ harness: null, told: false });
  }, [harness, told]);
}
