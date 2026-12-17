import { test, expect, _electron as electron } from "@playwright/test";
import { spawnSync } from "node:child_process";
import { mkdirSync } from "node:fs";
import { createServer } from "node:http";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { hook, overlapping, pageScrolls } from "./helpers.js";

// The new UI in the desktop app's window: the app is started hidden (TREBELL_TEST_HIDDEN=1, as tests/desktop-shell-guards.test.mjs
// starts it), in mock mode and offline, with every home empty and its own GUI server serving the suite's build of the new UI
// (TREBELL_UI_NEXT_DIST). That server attaches its agent relay (TREBELL_GUI_MOCK_AGENT_RELAY=1), as the suite's own server does, so the
// page's agent socket opens. It is set here because the suite's server gets it in that server's own environment, not in this run's,
// which the desktop app's is copied from (DECISIONS, U1-11 review). No window shows on the screen.

// The repository's folder with no separator at its end: on Windows Playwright starts Electron through the shell with each argument in
// quotes, where a backslash before the closing quote would escape it and hand Electron a folder that does not exist.
const repoRoot=resolve(fileURLToPath(new URL("../..",import.meta.url)));
async function freePort(){
  const server=createServer();await new Promise((resolve,reject)=>server.listen(0,"127.0.0.1",resolve).once("error",reject));
  const {port}=server.address();await new Promise(resolve=>server.close(resolve));return port;
}
// The desktop app's environment: this run's, with no key, token or sign-in of anyone's, and every home a new empty folder.
function desktopEnv(home,ports){
  const env=Object.fromEntries(Object.entries(process.env).filter(([name])=>!/^(CLAUDE|ANTHROPIC|OPENAI|CODEX_HOME$)|API_KEY|_TOKEN$/.test(name)));
  const dirs=Object.fromEntries(["trebell","user","appdata","localappdata","codex-home","claude-config"].map(name=>[name,join(home,name)]));
  for(const dir of Object.values(dirs))mkdirSync(dir,{recursive:true});
  return {...env,TREBELL_TEST_HIDDEN:"1",TREBELL_GUI_MOCK:"1",TREBELL_GUI_MOCK_AGENT_RELAY:"1",TREBELL_E2E_OFFLINE:"1",TREBELL_E2E_ALLOW_NETWORK:"0",HARBOR_TELEMETRY:"0",
    TREBELL_GUI_PORT:String(ports.gui),TREBELL_APP_SERVER_PORT:String(ports.app),TREBELL_UI_NEXT_DIST:String(process.env.TREBELL_UI_NEXT_DIST),
    TREBELL_HOME:dirs.trebell,USERPROFILE:dirs.user,HOME:dirs.user,APPDATA:dirs.appdata,LOCALAPPDATA:dirs.localappdata,CODEX_HOME:dirs["codex-home"],CLAUDE_CONFIG_DIR:dirs["claude-config"],
    OPENAI_API_KEY:"",ANTHROPIC_API_KEY:"",GEMINI_API_KEY:"",GOOGLE_API_KEY:"",XAI_API_KEY:"",META_API_KEY:""};
}
async function closeApp(app){
  if(!app)return;
  const child=app.process(),closing=app.close().catch(()=>{});
  await Promise.race([closing,new Promise(resolve=>setTimeout(resolve,3_000))]);
  if(child.exitCode==null){
    if(process.platform==="win32")spawnSync("taskkill",["/PID",String(child.pid),"/T","/F"],{windowsHide:true,stdio:"ignore"});
    else child.kill("SIGKILL");
  }
}

test("LAYOUT-SHELL-01 a, WIRE-SOCKET-01 a in the desktop app: /next/ shows the shell's regions in a hidden Electron window, and the page's agent socket opens on the app's own server",async()=>{
  test.skip(process.platform!=="win32","The desktop window checks target the Windows desktop build.");
  test.setTimeout(120_000);
  expect(process.env.TREBELL_UI_NEXT_DIST,"the suite built the new UI").toBeTruthy();
  const home=join(String(process.env.TREBELL_NEXT_E2E_HOME),"desktop-"+Date.now());
  const ports={gui:await freePort(),app:await freePort()};
  let app=null;
  try{
    app=await electron.launch({args:[repoRoot],env:desktopEnv(home,ports)});
    const window=await app.firstWindow();
    await window.waitForLoadState("load");
    // The app's own first load of its page must end before the window is sent elsewhere: a navigation that cut it short would make
    // the app take its start as failed and quit (desktop/main.mjs, openWindow).
    await expect.poll(()=>app.evaluate(({BrowserWindow})=>BrowserWindow.getAllWindows().every(item=>item.isDestroyed()||!item.webContents.isLoading())),{timeout:30_000}).toBe(true);
    const origin=new URL(window.url()).origin;
    expect(origin).toBe(`http://127.0.0.1:${ports.gui}`);
    await window.goto(origin+"/next/");
    for(const name of ["layout.shell","layout.sidebar","layout.header","layout.lane","home"])await expect(hook(window,name)).toBeVisible();
    await expect(hook(window,"layout.composer")).toHaveAttribute("data-tb-state","docked");
    await expect(hook(window,"layout.panel")).toHaveAttribute("data-tb-state","closed");
    // The page's agent socket says hello to the app's own server and is ready (DECISIONS, U1-8 repair question and U1-11 review).
    await expect(hook(window,"layout.shell")).toHaveAttribute("data-tb-connection","ready");
    await expect(window.locator("html")).toHaveAttribute("data-tb-theme",/^(dark|light)$/);
    const boxes={};
    for(const [key,name] of [["sidebar","layout.sidebar"],["header","layout.header"],["notices","layout.notices"],["lane","layout.lane"],["composer","layout.composer"]])boxes[key]=await hook(window,name).boundingBox();
    expect(boxes.sidebar.width).toBe(264);
    expect(boxes.header.height).toBe(48);
    expect(overlapping(boxes)).toEqual([]);
    expect(await pageScrolls(window)).toBe(false);
    // The right panel opens docked here too.
    await hook(window,"header.panelToggle").click();
    await expect(hook(window,"layout.panel")).toHaveAttribute("data-tb-state","docked");
    expect((await hook(window,"layout.panel").boundingBox()).width).toBe(440);
    // The desktop bridge is the app's own page's: the new UI's page at /next/ is one of them.
    expect(await window.evaluate(()=>typeof window.trebellDesktop)).toBe("object");
    expect(await app.evaluate(({BrowserWindow})=>BrowserWindow.getAllWindows().filter(item=>!item.isDestroyed()&&item.isVisible()).length),"no window shows on the screen").toBe(0);
  }finally{await closeApp(app)}
});
