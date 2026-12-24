// The agent socket and the window share this part of the hello without loading the wire schemas in the app.
// Reading a relay thread needs both the live snapshot and a way to repair each stream from its last known offset.
export const RELAY_THREAD_OWNERS=Object.freeze(["claude","cursor","grok","opencode","antigravity","muse"]);
// Further ACP owners require an explicit request. A previous reader must keep its original Cursor-only grant.
export const ACP_REPLY_OWNERS=Object.freeze(["grok","antigravity"]);
export const acpReplyOwners=value=>Array.isArray(value)&&value.length<=ACP_REPLY_OWNERS.length&&new Set(value).size===value.length&&value.every(owner=>ACP_REPLY_OWNERS.includes(owner))?value:[];
export const canViewRelayThreads=(protocol,features)=>protocol===1&&["timeline","segments","streamIdentity","itemRead"].every(feature=>features.includes(feature));
