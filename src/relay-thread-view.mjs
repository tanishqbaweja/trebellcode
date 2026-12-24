// The agent socket and the window share this part of the hello without loading the wire schemas in the app.
// Reading a relay thread needs both the live snapshot and a way to repair each stream from its last known offset.
export const RELAY_THREAD_OWNERS=Object.freeze(["claude","cursor","grok","opencode","antigravity","muse"]);
export const canViewRelayThreads=(protocol,features)=>protocol===1&&["timeline","segments","streamIdentity","itemRead"].every(feature=>features.includes(feature));
