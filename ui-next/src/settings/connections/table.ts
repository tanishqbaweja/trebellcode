import type { Setting } from "../table";

// Connections: what agents can reach outside Trebell Code (docs/ui-spec/18-connections.md). The servers and skills a harness brings along by itself
// are still the classic UI's.
export const CONNECTIONS: readonly Setting[] = [
  {
    id: "connections.servers", name: "connections.servers", about: "connections.servers.about", place: "first", takes: "settings.takes.message", control: { kind: "own", wide: true },
    // Each server is found by its own name too.
    more: settings => (Array.isArray(settings["agentServers"]) ? (settings["agentServers"] as readonly { readonly name?: unknown }[]).map(({ name }) => String(name ?? "")).join(" ") : ""),
    words: "tools Model Context Protocol MCP stdio HTTP API key plugins Trebell Native Codex Claude Code Cursor Grok Build OpenCode Antigravity Muse Code",
  },
];
