// The development build's check of every frame against the wire contract (src/ui-protocol/, docs/ui-spec/15-wire.md). The app imports
// this module only behind import.meta.env.DEV (src/socket/connection.ts), which the production build reads as false and drops, so
// neither the schemas nor zod reach it. The schemas load on the first frame; a frame that does not match is logged with what is wrong,
// and is applied all the same: the check tells the developer, it never stops a frame.

type FrameIssues = (message: unknown, options: { from: "server" | "window"; method?: string | null }) => readonly string[];

let contract: Promise<FrameIssues> | null = null;

/** Checks a message from the server, or the result of a request with the request's method, and logs what does not match. */
export function checkFrame(message: unknown, method: string | null): void {
  contract ??= import("../../../src/ui-protocol/index.mjs").then(module => module.frameIssues as FrameIssues);
  void contract.then(frameIssues => {
    const issues = frameIssues(message, { from: "server", method });
    if (issues.length === 0) return;
    const name = method ?? (message as { method?: unknown } | null)?.method ?? "a message";
    console.warn(`Trebell's wire contract: ${String(name)} does not match 15-wire.md`, issues, message);
  });
}
