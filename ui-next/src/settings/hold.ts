/** How long a row keeps its place while something above it still loads (LEDGER-SET-14). */
export const HOLD_MS = 10_000;

/**
 * Keeps a row where it is in the view as what is read later comes above it, until the person moves the view or works in it. list: what holds the row
 * and all that can grow, in the element that scrolls. over: called as that ends. Gives the way to end it.
 */
export function holdInView(row: HTMLElement, list: HTMLElement, over: () => void = () => {}): () => void {
  const page = list.parentElement!, at = row.getBoundingClientRect().top;
  const watcher = new ResizeObserver(() => { page.scrollTop += row.getBoundingClientRect().top - at; });
  for (const child of list.children) watcher.observe(child);
  const stop = (): void => {
    clearTimeout(timer);
    watcher.disconnect();
    over();
    for (const name of ["wheel", "pointerdown", "keydown"]) page.removeEventListener(name, stop);
  };
  for (const name of ["wheel", "pointerdown", "keydown"]) page.addEventListener(name, stop, { passive: true });
  const timer = setTimeout(stop, HOLD_MS);
  return stop;
}
