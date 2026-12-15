// Only absolute web and mail links are links in the model's text (CONV-TEXT-01). A relative or file-path href would load inside the app
// window (or, from the desktop app, reach the system browser as a local server address), so the renderer keeps it as text with its
// target in the tooltip. This is the classic window's rule (ui/src/markdown-links.js) carried over with its test.

const LINK_PROTOCOLS: ReadonlySet<string> = new Set(["http:", "https:", "mailto:"]);

/** The link's address when it is an absolute web or mail link, else null. */
export function externalHref(href: string | null | undefined): string | null {
  const value = String(href ?? "").trim();
  try {
    const url = new URL(value);
    return LINK_PROTOCOLS.has(url.protocol) ? url.href : null;
  } catch {
    return null;
  }
}
