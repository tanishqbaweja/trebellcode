// What a page in the Agent Browser may use. The agent opens pages Trebell does not control, and Electron grants every permission a
// session has no handler for: such a page could read the clipboard (where a token or a password often is), turn on the camera or the
// microphone, show notifications under Trebell's name, read where the person is, or hand a custom link (a protocol handler) to
// another program on this machine. So the Agent Browser's session refuses every permission but these, which an ordinary browser tab
// has without asking and which tell a page nothing about the person: writing to the clipboard after a click (a page's Copy button),
// and reaching this machine's or the local network's servers (the dev servers the agent tests, as before). Fullscreen and pointer
// lock are refused too: the window usually works hidden, and either would take the screen or the mouse from the person.
const GRANTED=new Set(["clipboard-sanitized-write","loopback-network","local-network","local-network-access"]);

export function agentBrowserGrants(permission){return GRANTED.has(String(permission||""))}

// The session's handlers. Electron asks the request handler or the check handler depending on the API (most check first), so both
// answer the same; a USB, serial or HID device is never granted either.
export function guardAgentBrowserSession(session){
  session.setPermissionRequestHandler((_contents,permission,callback)=>callback(agentBrowserGrants(permission)));
  session.setPermissionCheckHandler((_contents,permission)=>agentBrowserGrants(permission));
  session.setDevicePermissionHandler(()=>false);
}
