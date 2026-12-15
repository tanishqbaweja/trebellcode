import { useEffect, useSyncExternalStore } from "react";
import type * as MarkdownModule from "./Markdown";

// The Markdown renderer is not among the app's first scripts (PERF-BUDGET-01): the app starts loading it as it boots, by a dynamic import
// rather than a preload link (src/main.tsx), and a text waits for it rather than show its Markdown as plain text (PERF-P7). A row that
// draws Markdown reads it through useMarkdown, which gives null until it has loaded and draws the row again once it has.

export type MarkdownRenderer = typeof MarkdownModule;

let loaded: MarkdownRenderer | null = null;
let loading: Promise<MarkdownRenderer> | null = null;
const listeners = new Set<() => void>();

/** Loads the renderer once; a load that failed is tried again by the next call. */
export function loadMarkdown(): Promise<MarkdownRenderer> {
  loading ??= import("./Markdown").then(
    renderer => {
      loaded = renderer;
      for (const listener of listeners) listener();
      return renderer;
    },
    (error: unknown) => {
      loading = null;
      throw error;
    },
  );
  return loading;
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

const current = (): MarkdownRenderer | null => loaded;

/** The renderer once it has loaded, else null; a component that reads it draws again when it loads. */
export function useMarkdown(): MarkdownRenderer | null {
  const renderer = useSyncExternalStore(subscribe, current, current);
  // The app starts the load as it boots; a page that draws Markdown without that start (or after a failed load) starts it here.
  useEffect(() => {
    if (renderer === null) loadMarkdown().catch((error: unknown) => console.error("The Markdown renderer could not be loaded", error));
  }, [renderer]);
  return renderer;
}
