import { createStore } from "zustand/vanilla";
import { closeSettings, settingsWindow } from "../settings/window";

// The ways into Usage (USAGE-WINDOW-01), which lies over the view as Settings does. The two are never open together (LAYOUT-MODAL-01).

/** Its parts, one below the other. */
export const USAGE_PARTS = ["left", "used", "turns", "records"] as const;
export type UsagePart = (typeof USAGE_PARTS)[number];

/** go: the part a way leads to, which is brought into view and marked, or null for the top. */
export const usageWindow = createStore<{ readonly open: { readonly go: UsagePart | null } | null }>(() => ({ open: null }));

/** Opens Usage. Settings closes for it, and asks first when a form in it is half filled. */
export function openUsage(go: UsagePart | null = null): void {
  const open = (): void => usageWindow.setState({ open: { go } });
  if (settingsWindow.getState().open) closeSettings(open);
  else open();
}
export const closeUsage = (): void => usageWindow.setState({ open: null });
settingsWindow.subscribe(({ open }) => { if (open) closeUsage(); });

/** What its window does as the person presses Escape, before it closes: true where that took something away. */
export const escapes: { current: () => boolean } = { current: () => false };

/** Who reads again as the server says that what Usage shows is another now (WIRE-USAGE-02): its window, while it is open. */
export const usageListeners = new Set<() => void>();
export const usageMoved = (): void => { for (const listener of usageListeners) listener(); };
