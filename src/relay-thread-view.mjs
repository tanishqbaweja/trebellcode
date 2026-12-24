// The agent socket and the window share this part of the hello without loading the wire schemas in the app.
// Reading a relay thread needs both the live snapshot and a way to repair each stream from its last known offset.
// Codex's threads live in its own app-servers: the server follows them for the window (src/codex-threads.mjs).
export const RELAY_THREAD_OWNERS=Object.freeze(["codex","claude","cursor","grok","opencode","antigravity","muse"]);
// The harnesses a window can send to, each thread in its own harness and profile whichever one the app has active. A window asks for
// those it can drive, so one that only reads never gains a way to start work. A list with anything else in it counts as none.
export const HARNESS_SENDERS=Object.freeze(["native",...RELAY_THREAD_OWNERS]);
export const harnessSendList=value=>Array.isArray(value)&&new Set(value).size===value.length&&value.every(owner=>HARNESS_SENDERS.includes(owner))?value:[];
export const canViewRelayThreads=(protocol,features)=>protocol===1&&["timeline","segments","streamIdentity","itemRead"].every(feature=>features.includes(feature));
