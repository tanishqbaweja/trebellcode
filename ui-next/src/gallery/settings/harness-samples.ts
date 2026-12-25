import type { HarnessStatus } from "../../harness/status";
import type { HarnessDefinition } from "../../settings/harnesses/list";
import { HARNESS_NOTES, HARNESS_REASONS, HARNESS_STATES } from "../../../../src/ui-protocol/harnesses.mjs";

// The gallery's harnesses: one row for each way a line can read, and every state, reason and note there is, so that every sentence is drawn.

const sample = (kind: string, more: Partial<HarnessStatus>, id = `${kind}-default`): HarnessStatus => ({ id, kind, state: "ready", why: null, note: null, checking: false, checkedAtMs: Date.UTC(2026, 11, 24, 12, 5), available: true, authenticated: true, ...more });

const DAY = Date.UTC(2026, 11, 29, 9, 30);
const HOW: Readonly<Record<string, Partial<HarnessDefinition>>> = {
  codex: { installWith: "npm", installCommand: "npm install -g --allow-scripts=@openai/codex @openai/codex" }, cursor: { installWith: "page", installPage: "https://cursor.com/cli" },
  antigravity: { installWith: "download", installHost: "storage.googleapis.com" }, muse: { installWith: "installer", installCommand: "curl -fsSL https://dev.meta.ai/install.sh | sh" },
};
/** What is known of a newer version, in each of its ways. */
export const SAMPLE_UPDATES: readonly Partial<HarnessStatus>[] = [
  { update: { latest: "0.183.0", newer: true, canUpdate: true, by: "npm", tool: "npm", command: "npm install -g --prefix C:\\Users\\sam\\AppData\\Roaming\\npm --allow-scripts=@openai/codex @openai/codex@0.183.0", binary: "C:\\Users\\sam\\AppData\\Roaming\\npm\\codex.cmd", held: { version: "0.184.0", fromMs: DAY }, auto: { fromMs: DAY } } },
  { update: { latest: "0.183.0", newer: true, canUpdate: true, by: "download", tool: "Trebell Code", command: null, held: null, auto: { waits: "work" } } },
  { update: { latest: "0.183.0", newer: true, canUpdate: false, by: "bun", tool: "bun", command: "bun add -g @openai/codex@0.183.0", held: { version: "0.184.0", fromMs: null } } },
  { update: { latest: "0.183.0", newer: true, canUpdate: false, by: null, command: null, binary: "/srv/tools/codex" } },
  { update: { latest: "0.183.0", newer: true, canUpdate: false, by: "winget", tool: "WinGet", toolBehind: true, command: null } },
  { update: { latest: "0.183.0", newer: true, canUpdate: true, by: "winget", tool: "WinGet", command: "winget upgrade --id OpenAI.Codex --exact", auto: { waits: "press" } } },
  { update: { newer: false, serverVersion: "1.18.30", serverAddress: "http://127.0.0.1:4096", updatedBy: "self", updatedAtMs: DAY } },
  { update: { newer: false, auto: { failed: "npm error 503 Service Unavailable", code: "tool-failed", facts: { tool: "npm" }, atMs: DAY } } },
  { state: "wrong-version", why: "fault", install: "0.176.1", update: { latest: "0.176.1", canUpdate: false, command: "brew install codex@0.176.1" } },
  { state: "wrong-version", why: "too-old", install: "0.183.0", update: { latest: "0.183.0", canUpdate: false, command: null } },
];
/** Each way a slow action of a program fails. */
export const SAMPLE_FAILURES = [
  ["no-npm", {}], ["no-room", { neededMb: 764, freeMb: 120, folder: "H:\\trebell" }], ["bad-download", {}], ["not-for-here", {}], ["offline", {}], ["did-not-start", {}], ["too-long", { minutes: 10 }], ["tool-failed", { tool: "npm" }], ["in-use", {}],
  ["unmoved", { version: "0.181.0", path: "/usr/bin/codex" }], ["tool-behind", { tool: "WinGet" }], [null, {}],
] as const;

export const SAMPLE_LIST = {
  definitions: [
    ["native", "Trebell Native"], ["codex", "Codex"], ["claude", "Claude Code"], ["cursor", "Cursor"], ["grok", "Grok Build"], ["opencode", "OpenCode"], ["antigravity", "Antigravity"], ["muse", "Muse Code"],
  ].map(([id, name]): HarnessDefinition => ({ id: id!, name: name!, off: id === "antigravity", settings: id === "native" ? [] : ["use"], ...HOW[id!] })),
  instances: [
    ...["native", "codex", "claude", "cursor", "grok", "opencode", "antigravity", "muse"].map(kind => ({ id: `${kind}-default`, kind, displayName: null })), { id: "codex-work", kind: "codex", displayName: "Work" },
  ],
  statuses: [
    sample("native", { provider: "OpenAI API" }),
    sample("codex", { version: "codex-cli 0.181.0", account: { by: "sign-in", label: "ChatGPT Plus", address: "sam@example.com", organization: null, everywhere: true }, ...SAMPLE_UPDATES[0], copy: { version: "0.181.0", bytes: 212_000_000 } }),
    sample("codex", { state: "signed-out", available: false, authenticated: false, version: "codex-cli 0.181.0" }, "codex-work"),
    sample("claude", { note: "own-endpoint", version: "2.1.330 (Claude Code)", update: { latest: "2.1.334", newer: true, canUpdate: false } }),
    sample("cursor", { state: "not-answering", why: "timed-out", seconds: 6 }),
    sample("grok", { version: "grok 1.0.41", ...SAMPLE_UPDATES[5] }),
    sample("opencode", { version: "2.2.5", account: { by: "provider", label: null, address: null, organization: null, count: 3 } }),
    sample("antigravity", { state: "off" }),
    sample("muse", { state: "checking", checking: true, checkedAtMs: null }),
  ],
};
/** Every state with nothing else to say of it, then each reason and each note. */
export const SAMPLE_STATES: readonly HarnessStatus[] = [
  ...HARNESS_STATES.map(state => sample(state, { state })), ...(["update", "remove"] as const).map(work => sample(work, { state: "installing", work })),
  ...HARNESS_REASONS.map(why => sample(why, { state: "not-answering", why, version: "1.18.32", seconds: 1, said: "Error: port in use" })),
  ...HARNESS_NOTES.map(note => sample(note, { note, detail: "Your key moved to Models." })),
];
