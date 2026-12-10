// The new UI's routes and their addresses under the app's base (/next/). The address names the screen (LAYOUT-SHELL-01): the base is
// Home and <base>thread/<thread id> a thread, so a reload shows the same screen; <base>gallery is the development gallery, whose code
// loads only when it is opened.

export type Route =
  | { readonly name: "home" }
  | { readonly name: "thread"; readonly threadId: string }
  | { readonly name: "gallery"; readonly entry: string | null };

export type RouteName = Route["name"];

export const HOME: Route = Object.freeze({ name: "home" });

function decodePart(part: string): string | null {
  try {
    return decodeURIComponent(part) || null;
  } catch {
    return null;
  }
}

/** The route an address's path names under base (which ends with "/"), or null when it names none of the new UI's screens. */
export function parseRoute(pathname: string, base: string): Route | null {
  const root = base.endsWith("/") ? base.slice(0, -1) : base;
  if (pathname !== root && !pathname.startsWith(root + "/")) return null;
  const parts = pathname.slice(root.length).split("/").filter(part => part !== "");
  const [first, second, ...rest] = parts;
  if (first === undefined) return HOME;
  if (rest.length > 0) return null;
  if (first === "thread") {
    const threadId = second === undefined ? null : decodePart(second);
    return threadId === null ? null : { name: "thread", threadId };
  }
  if (first === "gallery") {
    if (second === undefined) return { name: "gallery", entry: null };
    const entry = decodePart(second);
    return entry === null ? null : { name: "gallery", entry };
  }
  return null;
}

/** The address of a route under base (which ends with "/"). */
export function routePath(route: Route, base: string): string {
  switch (route.name) {
    case "home":
      return base;
    case "thread":
      return `${base}thread/${encodeURIComponent(route.threadId)}`;
    case "gallery":
      return route.entry === null ? `${base}gallery` : `${base}gallery/${encodeURIComponent(route.entry)}`;
  }
}

/** Whether two routes name the same screen. */
export function sameRoute(a: Route, b: Route): boolean {
  if (a.name === "thread" && b.name === "thread") return a.threadId === b.threadId;
  if (a.name === "gallery" && b.name === "gallery") return a.entry === b.entry;
  return a.name === b.name;
}
