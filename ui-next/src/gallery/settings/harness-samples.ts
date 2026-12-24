import type { HarnessStatus } from "../../harness/status";
import { HARNESS_NOTES, HARNESS_REASONS, HARNESS_STATES } from "../../../../src/ui-protocol/harnesses.mjs";

// The gallery's harnesses: one row for each way a line can read, and every state, reason and note there is, so that every sentence is drawn.

const sample = (kind: string, more: Partial<HarnessStatus>, id = `${kind}-default`): HarnessStatus => ({ id, kind, state: "ready", why: null, note: null, checking: false, checkedAtMs: Date.UTC(2026, 11, 24, 12, 5), available: true, authenticated: true, ...more });

export const SAMPLE_LIST = {
  definitions: [
    ["native", "Trebell Native"], ["codex", "Codex"], ["claude", "Claude Code"], ["cursor", "Cursor"], ["grok", "Grok Build"], ["opencode", "OpenCode"], ["antigravity", "Antigravity"], ["muse", "Muse Code"],
  ].map(([id, name]) => ({ id: id!, name: name!, off: id === "antigravity", settings: id === "native" ? [] : ["use"] })),
  instances: [
    ...["native", "codex", "claude", "cursor", "grok", "opencode", "antigravity", "muse"].map(kind => ({ id: `${kind}-default`, kind, displayName: null })), { id: "codex-work", kind: "codex", displayName: "Work" },
  ],
  statuses: [
    sample("native", { provider: "OpenAI API" }),
    sample("codex", { version: "codex-cli 0.181.0", account: { label: "ChatGPT Plus" }, update: { latest: "0.183.0", newer: true, canUpdate: true } }),
    sample("codex", { state: "signed-out", available: false, authenticated: false, version: "codex-cli 0.181.0" }, "codex-work"),
    sample("claude", { note: "own-endpoint", version: "2.1.330 (Claude Code)", update: { latest: "2.1.334", newer: true, canUpdate: false } }),
    sample("cursor", { state: "not-answering", why: "timed-out", seconds: 6 }),
    sample("grok", { version: "grok 1.0.41" }),
    sample("opencode", { version: "2.2.5", account: { connectedProviders: 3 } }),
    sample("antigravity", { state: "off" }),
    sample("muse", { state: "checking", checking: true, checkedAtMs: null }),
  ],
};
/** Every state with nothing else to say of it, then each reason and each note. */
export const SAMPLE_STATES: readonly HarnessStatus[] = [
  ...HARNESS_STATES.map(state => sample(state, { state })),
  ...HARNESS_REASONS.map(why => sample(why, { state: "not-answering", why, version: "1.18.32", seconds: 1, said: "Error: port in use" })),
  ...HARNESS_NOTES.map(note => sample(note, { note, detail: "Your key moved to Models." })),
];
