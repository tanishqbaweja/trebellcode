import { trebellStore } from "../store/store";

let openedFrom: HTMLElement | null = null;

export function togglePanel(): void {
  const { layout, setPanel } = trebellStore.getState();
  if (layout.panel === "closed") {
    openedFrom = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setPanel("docked");
  } else {
    setPanel("closed");
    const previous = openedFrom;
    openedFrom = null;
    requestAnimationFrame(() => {
      if (trebellStore.getState().layout.panel !== "closed") return;
      const target = previous?.isConnected && previous !== document.body && previous.getClientRects().length ? previous
        : document.querySelector<HTMLElement>('[data-tb="composer.input"], [data-tb="header.panelToggle"]');
      target?.focus({ preventScroll: true });
    });
  }
}

export function maximizePanel(): void {
  const { layout, setPanel } = trebellStore.getState();
  if (layout.panel !== "closed") setPanel(layout.panel === "maximized" ? "docked" : "maximized");
}
