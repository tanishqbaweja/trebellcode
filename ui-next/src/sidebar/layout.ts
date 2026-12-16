import { useSyncExternalStore } from "react";
import { sidebarColumn, sidebarMaximum, windowSize } from "../shell/sizes";
import { useTrebellStore, type SidebarLayout, type TrebellStore } from "../store/store";

// Whether the sidebar shows, and how wide (LAYOUT-RESIZE-01, LAYOUT-NARROW-01): docked beside the page at its column's width; hidden by
// the person (Ctrl+B, Hide the sidebar, a pull past half its smallest width), which a wider window keeps; hidden by a window narrower than
// 820 px, which a window 820 px wide or wider shows again; or opened over the page in such a window, until a thread, the draft or a page
// is picked in it.

/** The default window's width, for a drawing outside the browser: the desktop window opens 1600 px wide (LAYOUT-SHELL-01). */
const DRAWN_WIDTH = 1600;

function watchWidth(changed: () => void): () => void {
  let frame = 0;
  const resized = (): void => {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(changed);
  };
  window.addEventListener("resize", resized);
  return () => {
    cancelAnimationFrame(frame);
    window.removeEventListener("resize", resized);
  };
}

/** The window's width, which draws again once a frame at most as the window is resized. */
export function useWindowWidth(): number {
  return useSyncExternalStore(
    watchWidth,
    () => window.innerWidth,
    () => DRAWN_WIDTH,
  );
}

export type SidebarState = "docked" | "hidden" | "over";

/** How the sidebar shows in a window this wide, as the person left it. */
export function sidebarState(windowWidth: number, sidebar: Pick<SidebarLayout, "hidden" | "over">): SidebarState {
  if (windowSize(windowWidth) === "smallest") return sidebar.over ? "over" : "hidden";
  return sidebar.hidden ? "hidden" : "docked";
}

export interface SidebarShown {
  readonly state: SidebarState;
  /** The column's width, and whether a handle can change it here. */
  readonly width: number;
  readonly handle: boolean;
  readonly stored: number;
  readonly maximum: number;
  readonly windowWidth: number;
}

/** The sidebar as it shows in this window, from a store's layout. */
export function useSidebarShown(store: TrebellStore): SidebarShown {
  const windowWidth = useWindowWidth();
  const sidebar = useTrebellStore(store, state => state.layout.sidebar);
  const stored = useTrebellStore(store, state => state.layout.sizes.sidebarWidth);
  const column = sidebarColumn(windowWidth, sidebar.width);
  return { state: sidebarState(windowWidth, sidebar), width: column.width, handle: column.handle, stored, maximum: sidebarMaximum(windowWidth), windowWidth };
}

/** Ctrl+B, Hide the sidebar and the header's sidebar button (KEYS-TABLE-01's sidebarToggle): hides a shown sidebar, shows a hidden one. */
export function toggleSidebar(store: TrebellStore, windowWidth: number): void {
  const { layout, setSidebarHidden, setSidebarOver } = store.getState();
  const state = sidebarState(windowWidth, layout.sidebar);
  if (windowSize(windowWidth) === "smallest") setSidebarOver(state !== "over");
  else setSidebarHidden(state !== "hidden");
}
