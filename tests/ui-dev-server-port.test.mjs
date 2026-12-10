import test from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { mkdtemp, rm } from "node:fs/promises";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createServer as createViteServer } from "vite";
import config from "../ui/vite.config.mjs";

// The UI dev server (npm run ui:dev, ui/vite.config.mjs) keeps its port (strictPort): the GUI server takes the dev page as its own only
// at that port (src/local-request-guard.mjs uiDevServerOrigins), so a dev server that moved to the next free port would serve a page
// the server refuses.
test("the UI dev server stops, naming its port, when another program has it, instead of moving to the next port, whose page the server refuses",{timeout:60_000},async t=>{
  const home=await mkdtemp(join(tmpdir(),"trebell-ui-dev-port-"));
  // Another program on the dev server's address, such as another project's dev server.
  const taken=createServer((req,res)=>res.end("another project"));
  taken.listen(0,config.server.host);await once(taken,"listening");
  const port=taken.address().port;
  // The config's own server options on that port. Vite runs with no plugins, file watching, socket of its own or .env files, and its
  // cache in this test's folder.
  const dev=await createViteServer({configFile:false,root:config.root,cacheDir:join(home,"vite-cache"),envDir:false,logLevel:"silent",clearScreen:false,
    server:{...config.server,port,proxy:{},ws:false,watch:null},optimizeDeps:{noDiscovery:true,include:[]}});
  t.after(async()=>{await dev.close();await new Promise(resolve=>taken.close(resolve));await rm(home,{recursive:true,force:true,maxRetries:30,retryDelay:100})});
  await assert.rejects(dev.listen(),{message:`Port ${port} is already in use`});
});
