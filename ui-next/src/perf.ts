import { useLayoutEffect } from "react";

// Only the e2e build selects these callbacks. Vite folds the mode check at build time, so a normal build has neither counters nor
// effects to run. The gallery can still supply its own callbacks instead of the app's defaults.
const measured = import.meta.env.MODE === "perf";

function counters() {
  return {
    rowRenders: Object.create(null) as Record<string, number>,
    markdownParses: [] as number[],
    composerRenders: 0,
    sidebarRenders: 0,
    headerRenders: 0,
    panelRenders: 0,
  };
}

function installProbe() {
  const probe = { ...counters(), reset: () => { Object.assign(probe, counters()); } };
  Object.assign(window, { __tbPerf: probe });
  return probe;
}

const probe = measured ? installProbe() : null;

export const countRow = probe ? (key: string): void => {
  probe.rowRenders[key] = (probe.rowRenders[key] ?? 0) + 1;
} : null;
export const countParse = probe ? (length: number): void => { probe.markdownParses.push(length); } : null;
export const countComposer = probe ? (): void => { probe.composerRenders += 1; } : null;

// A child with its own subscription (a thread title or a sidebar row) can draw without its parent. Count it in the same region.
function useMeasuredRegion(region: "sidebarRenders" | "headerRenders" | "panelRenders"): void {
  useLayoutEffect(() => {
    if (probe) probe[region] += 1;
  });
}

export const useRegionDraw = measured ? useMeasuredRegion : () => {};
