import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { agentBrowserGrants, guardAgentBrowserSession } from "../desktop/agent-browser-permissions.mjs";

// The agent opens pages Trebell does not control, and Electron grants every permission a session has no handler for. The Agent
// Browser's session grants only what an ordinary tab has without asking and what tells a page nothing about the person.
test("the agent browser grants a page only writing to the clipboard and reaching local servers",()=>{
  for(const granted of ["clipboard-sanitized-write","loopback-network","local-network","local-network-access"])assert.equal(agentBrowserGrants(granted),true,granted);
  for(const refused of ["clipboard-read","deprecated-sync-clipboard-read","media","display-capture","notifications","geolocation","openExternal","fullscreen",
    "pointerLock","keyboardLock","midi","midiSysex","idle-detection","hid","serial","usb","fileSystem","storage-access","top-level-storage-access",
    "window-management","local-fonts","speaker-selection","mediaKeySystem","persistent-storage","unknown","",null,undefined])
    assert.equal(agentBrowserGrants(refused),false,String(refused));
});

test("the agent browser's session answers permission requests, permission checks and devices the same way",()=>{
  const handlers={};
  guardAgentBrowserSession({
    setPermissionRequestHandler:handler=>{handlers.request=handler},
    setPermissionCheckHandler:handler=>{handlers.check=handler},
    setDevicePermissionHandler:handler=>{handlers.device=handler},
  });
  const requested=permission=>{let answer;handlers.request(null,permission,granted=>{answer=granted},{});return answer};
  for(const [permission,expected] of [["clipboard-read",false],["media",false],["openExternal",false],["notifications",false],["clipboard-sanitized-write",true]]){
    assert.equal(requested(permission),expected,"request: "+permission);
    assert.equal(handlers.check(null,permission,"http://127.0.0.1:5173",{}),expected,"check: "+permission);
  }
  assert.equal(handlers.device({deviceType:"usb",origin:"http://127.0.0.1:5173"}),false);
});

// The wiring itself runs only in Electron (a hidden launch checks it in desktop-browser-runtime.test.mjs); this line is what keeps
// every agent browser window's session guarded before its first page.
test("the desktop shell guards the agent browser's session as it opens the window",async()=>{
  const main=await readFile(new URL("../desktop/main.mjs",import.meta.url),"utf8");
  const opening=main.slice(main.indexOf("async function ensureAgentBrowser("),main.indexOf("function browserState("));
  assert.match(opening,/partition:"persist:trebell-agent-browser"/);
  assert.match(opening,/guardAgentBrowserSession\(contents\.session\);/);
  assert.ok(opening.indexOf("guardAgentBrowserSession(")<opening.indexOf("setWindowOpenHandler("),"before the window can open anything");
});
