/** Whether this window is the desktop app's. A browser tab has nothing of the desktop's. */
export const inDesktop = (): boolean => "trebellDesktop" in globalThis;
/** One part of what the desktop app gives its window (desktop/preload.cjs), or null in a browser tab. */
export const desktopPart = <Part,>(name: string): Part | null => (globalThis as { trebellDesktop?: Readonly<Record<string, Part | undefined>> }).trebellDesktop?.[name] ?? null;

/** The desktop window controls are absent in a browser. Maximize toggles both ways, even after a change made outside the app. */
interface WindowControls {
  minimize(): void;
  maximize(): void;
  close(): void;
  maximized(): Promise<boolean>;
  onMaximized(changed: (maximized: boolean) => void): () => void;
}

export function desktopWindow(): WindowControls | null {
  const bridge = (globalThis as { trebellDesktop?: WindowControls }).trebellDesktop;
  return typeof bridge?.maximized === "function" ? bridge : null;
}
