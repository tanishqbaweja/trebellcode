import { localStore, nextKey, readJson, writeNextJson } from "../storage/next-storage";

// Which pictures from the web may load (CONV-TEXT-04). The address of a picture is a message to whoever runs its site: an agent tricked by a
// text it read can write what it knows into one, and a picture that loads by itself sends that before anyone has seen it. So each waits for
// the person's press, which lets one address load in this window until the page is loaded again, or lets a whole site load from then on.

/** A picture from the web: its whole address, and its site as the address begins. */
export interface WebPicture {
  readonly href: string;
  readonly origin: string;
  /** The site's name, as the person reads it. */
  readonly site: string;
}

/** The picture an address names when it is a full web address, else null: a path, or an address of any other kind, is asked of nobody. */
export function webPicture(address: string | null | undefined): WebPicture | null {
  try {
    const url = new URL(String(address ?? "").trim());
    return url.protocol === "https:" || url.protocol === "http:" ? { href: url.href, origin: url.origin, site: url.host } : null;
  } catch {
    return null;
  }
}

const shown = new Set<string>();
let trusted: ReadonlySet<string> | null = null;
const listeners = new Set<() => void>();
const changed = (): void => {
  for (const listener of listeners) listener();
};

/** The sites whose pictures load by themselves. Read as the first picture on screen asks, and again once another window changes them. */
export function trustedSites(): ReadonlySet<string> {
  if (trusted) return trusted;
  const kept = readJson(localStore(), nextKey("pictures")) as { readonly sites?: unknown } | null;
  trusted = new Set(Array.isArray(kept?.sites) ? kept.sites.filter(site => typeof site === "string") : []);
  return trusted;
}
const fromAnotherWindow = (event: StorageEvent): void => {
  if (event.key !== nextKey("pictures") && event.key !== null) return;
  trusted = null;
  changed();
};

/** Whether the person has let this picture load. */
export const mayLoad = (picture: WebPicture): boolean => shown.has(picture.href) || trustedSites().has(picture.origin);

/** The person's press on Show picture: this address, wherever it stands. */
export function showPicture(picture: WebPicture): void {
  shown.add(picture.href);
  changed();
}

/** From now on the pictures of these sites load by themselves, in every thread and window, and no others. */
export function trustSites(sites: Iterable<string>): void {
  trusted = new Set(sites);
  writeNextJson(localStore(), "pictures", { sites: [...trusted] });
  changed();
}
/** The person's press on Always show: every picture of the site. */
export const trustSite = (picture: WebPicture): void => trustSites([...trustedSites(), picture.origin]);

export function onPictures(listener: () => void): () => void {
  if (listeners.size === 0 && typeof window !== "undefined") window.addEventListener("storage", fromAnotherWindow);
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
    if (listeners.size > 0) return;
    trusted = null;
    if (typeof window !== "undefined") window.removeEventListener("storage", fromAnotherWindow);
  };
}
