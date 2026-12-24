import { useLayoutEffect } from "react";
import { create } from "zustand";

/** The harness the shown composer sends to, which a notice about a harness's setup is for (LAYOUT-NOTICES-01); null while none shows. */
interface Shown {
  readonly harness: string | null;
  /** The composer says itself that it is not ready, so no notice says it again. */
  readonly told: boolean;
  /** Of Trebell Native: the provider the composer runs on, and whether that lacks its key. */
  readonly provider: string | null;
  readonly needsKey: boolean;
}
const NONE: Shown = { harness: null, told: false, provider: null, needsKey: false };
export const useShownHarness = create<Shown>(() => NONE);

/** A screen with a composer says which harness that one sends to; null where something else says it. */
export function useSendsTo(harness: string | null, told = false, provider: string | null = null, needsKey = false): void {
  useLayoutEffect(() => {
    if (harness === null) return;
    useShownHarness.setState({ harness, told, provider, needsKey });
    return () => useShownHarness.setState(NONE);
  }, [harness, told, provider, needsKey]);
}
