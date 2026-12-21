import type { MouseEvent } from "react";

interface DesktopUi {
  readonly useClassic: () => void;
  readonly drawn: () => void;
}

function desktopUi(): DesktopUi | undefined {
  return (globalThis as { readonly trebellDesktop?: { readonly ui?: DesktopUi } }).trebellDesktop?.ui;
}

// This action lives in the first bundle. The error screen must not need a request, the router or any more code to get back.
// A tab keeps the normal behaviour of a link to /, including opening it in another tab.
export function backToClassic(event?: MouseEvent<HTMLElement>): void {
  const ui = desktopUi();
  if (ui?.useClassic) {
    event?.preventDefault();
    ui.useClassic();
  } else if (!(event?.currentTarget instanceof HTMLAnchorElement)) {
    window.location.assign("/");
  }
}

// Wait for something in the root, not just React starting a render: a suspended screen can leave it empty. The second frame
// callback runs after that first paint, whether the app or its error boundary drew it. A tab has nothing to report.
export function reportFirstFrame(root: HTMLElement): void {
  const ui = desktopUi();
  if (!ui?.drawn) return;
  const observer = new MutationObserver(() => {
    if (!root.firstElementChild) return;
    observer.disconnect();
    requestAnimationFrame(() => requestAnimationFrame(() => {
      if (root.firstElementChild) ui.drawn();
      else observer.observe(root, { childList: true });
    }));
  });
  observer.observe(root, { childList: true });
}
