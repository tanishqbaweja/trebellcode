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
