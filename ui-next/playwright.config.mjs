import { defineConfig } from "@playwright/test";
import { execFileSync } from "node:child_process";
import { mkdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

// The new UI's e2e suite (npm run ui-next:test, ui-next/e2e): Playwright, headless Chromium, a 1600 by 980 window, one worker. It
// builds the new UI into a folder of the run's own and starts Trebell's GUI server from the source in mock mode, offline, with
// TREBELL_UI_NEXT_DIST pointing at that build and every home empty, as ui/playwright.config.mjs does for the classic UI, and with its
// agent relay attached (TREBELL_GUI_MOCK_AGENT_RELAY=1), so the page's agent socket opens. A run on a server started elsewhere
// (TREBELL_E2E_BASE_URL) builds into the folder that server serves the new UI from, which it names in TREBELL_UI_NEXT_DIST, and that
// server is started with TREBELL_GUI_MOCK_AGENT_RELAY=1 too. The desktop spec starts the desktop app hidden with its own server on the
// same build, and asks that server for the relay itself: the variable is given to each server in that server's own environment, not in
// this run's.

// Do not pass a caller's account directory to the port helper, build, workers or mock server.
delete process.env.CLAUDE_CONFIG_DIR;
const repoRoot=fileURLToPath(new URL("../",import.meta.url));
const hostedBaseUrl=String(process.env.TREBELL_E2E_BASE_URL||"").trim();
const workerProcess=process.env.TEST_WORKER_INDEX!=null;
// Ask the OS for a free loopback port: a pick from a fixed range can land in a Windows excluded port range.
function freeLoopbackPort(){
  const script="const s=require('node:net').createServer();s.listen(0,'127.0.0.1',()=>{process.stdout.write(String(s.address().port));s.close()})";
  return Number(execFileSync(process.execPath,["-e",script],{encoding:"utf8",windowsHide:true}).trim());
}
const configuredPort=Number(process.env.TREBELL_NEXT_E2E_PORT);
const port=hostedBaseUrl?Number(new URL(hostedBaseUrl).port):Number.isInteger(configuredPort)&&configuredPort>=1024&&configuredPort<=65535?configuredPort:freeLoopbackPort();
process.env.TREBELL_NEXT_E2E_PORT=String(port);
const baseURL=hostedBaseUrl||`http://127.0.0.1:${port}`;
// The run's folder: the build, the server's homes and the desktop spec's homes.
const runHome=String(process.env.TREBELL_NEXT_E2E_HOME||"").trim()||join(tmpdir(),"trebell-next-e2e-"+port);
const givenDist=String(process.env.TREBELL_UI_NEXT_DIST||"").trim();
if(hostedBaseUrl&&!givenDist)throw new Error("A run on a server started elsewhere (TREBELL_E2E_BASE_URL) needs TREBELL_UI_NEXT_DIST, the folder that server serves /next/ from, to build the new UI into.");
const nextDist=givenDist||join(runHome,"ui-next-dist");
const homes=Object.fromEntries(["trebell","codex-home","user","appdata","localappdata"].map(name=>[name,join(runHome,"server",name)]));
if(process.platform==="win32"&&process.env.COMSPEC)process.env.COMSPEC=process.env.COMSPEC.trim();
if(!workerProcess){
  rmSync(runHome,{recursive:true,force:true,maxRetries:50,retryDelay:100});
  for(const dir of Object.values(homes))mkdirSync(dir,{recursive:true});
  const viteBin=fileURLToPath(new URL("../node_modules/vite/bin/vite.js",import.meta.url));
  // Perf mode builds the same optimized app with the render and parse counters that the browser checks read.
  execFileSync(process.execPath,[viteBin,"build","--mode","perf","--config",fileURLToPath(new URL("./vite.config.ts",import.meta.url)),"--outDir",nextDist,"--emptyOutDir"],{cwd:repoRoot,env:process.env,stdio:"inherit",windowsHide:true});
  process.env.TREBELL_NEXT_E2E_HOME=runHome;
  process.env.TREBELL_UI_NEXT_DIST=nextDist;
}

export default defineConfig({
  testDir:"./e2e",
  timeout:60_000,
  workers:1,
  expect:{timeout:5_000},
  use:{
    baseURL,
    viewport:{width:1600,height:980},
    trace:"off",
    // Nothing leaves this computer: a request to anywhere else goes to a port where nothing listens.
    proxy:{server:"http://127.0.0.1:9",bypass:"127.0.0.1,localhost"},
  },
  webServer:hostedBaseUrl?undefined:{
    command:"node src/gui-server.mjs --port "+port,
    cwd:repoRoot,
    env:{
      ...process.env,
      TREBELL_GUI_MOCK:"1",
      // The mock server attaches its agent relay, with the mock Native provider, so the page's own agent socket opens and says hello. A
      // run on a server started elsewhere sets it for that server.
      TREBELL_GUI_MOCK_AGENT_RELAY:"1",
      TREBELL_E2E_OFFLINE:"1",
      TREBELL_HOME:homes.trebell,
      TREBELL_UI_NEXT_DIST:nextDist,
      CODEX_HOME:homes["codex-home"],
      USERPROFILE:homes.user,
      HOME:homes.user,
      APPDATA:homes.appdata,
      LOCALAPPDATA:homes.localappdata,
      OPENAI_API_KEY:"",
      ANTHROPIC_API_KEY:"",
      GEMINI_API_KEY:"",
      GOOGLE_API_KEY:"",
      XAI_API_KEY:"",
      META_API_KEY:"",
      HARBOR_TELEMETRY:"0",
    },
    url:baseURL+"/api/health",
    reuseExistingServer:false,
    timeout:30_000,
  },
  reporter:[["line"]],
});
