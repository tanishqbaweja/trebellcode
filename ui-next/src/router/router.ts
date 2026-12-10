import { useSyncExternalStore } from "react";
import { HOME, parseRoute, routePath, sameRoute, type Route } from "./routes";

// Trebell's own router for the new UI: the page's address and the browser's history are the route's one record. A press on a link or
// navigate() pushes the address; Back and Forward (popstate) are read back from it. Components read the route with useRoute().

/** The app's base address, "/next/" (ui-next/vite.config.ts). */
export const BASE: string = import.meta.env.BASE_URL;

const listeners = new Set<() => void>();
let current: Route = HOME;

function addressRoute(): Route | null {
  return typeof window === "undefined" ? HOME : parseRoute(window.location.pathname, BASE);
}

function emit(): void {
  for (const listener of [...listeners]) listener();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/**
 * Reads the route from the page's address and follows Back and Forward from then on. An address under the base that names no screen
 * shows Home, and the address is replaced with Home's, so it names the screen shown.
 */
export function startRouter(): () => void {
  const read = (): void => {
    const route = addressRoute();
    if (route === null) window.history.replaceState(null, "", routePath(HOME, BASE));
    const next = route ?? HOME;
    if (!sameRoute(next, current)) {
      current = next;
      emit();
    }
  };
  read();
  window.addEventListener("popstate", read);
  return () => window.removeEventListener("popstate", read);
}

/** Shows a route: its address is pushed onto the history, or replaces the present one. */
export function navigate(route: Route, { replace = false }: { replace?: boolean } = {}): void {
  const path = routePath(route, BASE);
  if (replace) window.history.replaceState(null, "", path);
  else if (window.location.pathname !== path) window.history.pushState(null, "", path);
  if (!sameRoute(route, current)) {
    current = route;
    emit();
  }
}

/** The route shown. Outside the browser (a render for the strings check) it is Home. */
export function useRoute(): Route {
  return useSyncExternalStore(subscribe, () => current, () => HOME);
}
