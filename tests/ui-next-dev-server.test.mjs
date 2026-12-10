import test from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { mkdtemp, rm } from "node:fs/promises";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createServer as createViteServer } from "vite";
import { WebSocket, WebSocketServer } from "ws";

// The new UI's dev server (npm run ui-next:dev, ui-next/vite.config.ts) serves its page at http://127.0.0.1:5174/next/ and carries
// the page's /api requests and sockets to the GUI server started from the source on port 3210. That server's request guard takes a
// dev page as Trebell's own by its Origin, and only at the dev origins it lists (src/local-request-guard.mjs), so the proxy keeps the
// page's Origin and the port is fixed (strictPort): a dev server that moved to another port when 5174 was taken would serve a page
// the server refuses.
const SERVER="http://127.0.0.1:3210";
const SOCKETS=["/api/agent/ws","/api/codex/ws","/api/terminal/ws"];
const NEXT_DEV_ORIGINS=["http://127.0.0.1:5174","http://localhost:5174"];

const loadConfig=async()=>(await import("../ui-next/vite.config.ts")).default;
// The entry Vite's dev server takes for an address, as its proxy reads the table (vite/dist/node, proxyMiddleware): a key that starts
// with ^ is a regular expression and any other key the start of the address; a socket's handshake goes through the first matching
// entry that carries sockets (ws, or a ws: target) and any other request through the first matching entry. A string entry is its
// target with Host rewritten (changeOrigin).
function proxyEntry(proxy,address,{socket=false}={}){
  for(const [key,value] of Object.entries(proxy||{})){
    if(!(key.startsWith("^")?new RegExp(key).test(address):address.startsWith(key)))continue;
    const options=typeof value==="string"?{target:value,changeOrigin:true}:value;
    if(!socket||options.ws||/^wss?:/.test(String(options.target)))return {key,options};
  }
  return null;
}
async function freePort(){const server=createServer();await new Promise((resolve,reject)=>server.listen(0,"127.0.0.1",resolve).once("error",reject));const port=server.address().port;await new Promise(resolve=>server.close(resolve));return port}

test("the new UI's dev server keeps 127.0.0.1:5174, never another port, and serves the page under /next/",async()=>{
  const config=await loadConfig();
  assert.equal(config.base,"/next/");
  assert.equal(config.server?.host,"127.0.0.1");
  assert.equal(config.server?.port,5174);
  assert.equal(config.server?.strictPort,true,"a taken port stops the dev server instead of moving it");
});

test("the new UI's dev server carries /api and the server's sockets to the GUI server, Host rewritten and Origin kept",async()=>{
  const proxy=(await loadConfig()).server?.proxy;
  for(const address of ["/api/state","/api/bootstrap","/api/settings"]){
    const entry=proxyEntry(proxy,address);
    assert.ok(entry,address+" goes to the server");
    assert.equal(new URL(entry.options.target).host,new URL(SERVER).host,address);
  }
  for(const path of SOCKETS)for(const address of [path,path+"?session=terminal-1"]){
    const entry=proxyEntry(proxy,address,{socket:true});
    assert.ok(entry,address+" is carried as a socket");
    assert.equal(new URL(entry.options.target).host,new URL(SERVER).host,address+" goes to the server");
    assert.equal(entry.options.changeOrigin,true,address+": Host is rewritten");
    // The server's request guard tells the dev server's page from another site's by Origin, so it must arrive as the page sent it.
    assert.ok(!entry.options.rewriteWsOrigin,address+": Origin is kept");
  }
  // The page's own addresses, and Vite's own socket on them, stay with the dev server.
  for(const address of ["/next/","/next/thread/th-1","/next/gallery"]){
    assert.equal(proxyEntry(proxy,address),null,address);
    assert.equal(proxyEntry(proxy,address,{socket:true}),null,address+" socket");
  }
});

test("through Vite's own proxy, each socket opened on the new UI's dev server reaches the server with the page's Origin",{timeout:60_000},async t=>{
  const config=await loadConfig();
  const home=await mkdtemp(join(tmpdir(),"trebell-ui-next-dev-proxy-"));
  const [serverPort,devPort]=await Promise.all([freePort(),freePort()]);
  // A stand-in for the GUI server on a port of its own: it answers every request, takes every socket and echoes what a socket sends,
  // and notes the address, Host and Origin of what reached it.
  const reached=[];
  const standIn=createServer((req,res)=>{reached.push({url:req.url,host:req.headers.host,origin:req.headers.origin??null});res.writeHead(200,{"content-type":"application/json"});res.end('{"ok":true}')});
  const sockets=new WebSocketServer({server:standIn});
  sockets.on("connection",(socket,req)=>{reached.push({url:req.url,host:req.headers.host,origin:req.headers.origin??null,socket:true});socket.on("message",raw=>socket.send("echo "+raw))});
  standIn.listen(serverPort,"127.0.0.1");await once(standIn,"listening");
  // The config's own proxy table, its server port the stand-in's. Vite runs with no plugins, file watching, socket of its own or
  // .env files, and its cache in this test's folder: only its proxy is under test.
  const retarget=value=>typeof value==="string"?value.replace(":3210",":"+serverPort):{...value,target:String(value.target).replace(":3210",":"+serverPort)};
  const proxy=Object.fromEntries(Object.entries(config.server.proxy).map(([key,value])=>[key,retarget(value)]));
  const dev=await createViteServer({configFile:false,root:config.root,base:config.base,cacheDir:join(home,"vite-cache"),envDir:false,logLevel:"silent",clearScreen:false,
    server:{...config.server,port:devPort,strictPort:true,proxy,ws:false,watch:null},optimizeDeps:{noDiscovery:true,include:[]}});
  t.after(async()=>{await dev.close();for(const socket of sockets.clients)socket.terminate();sockets.close();await new Promise(resolve=>standIn.close(resolve));await rm(home,{recursive:true,force:true,maxRetries:30,retryDelay:100})});
  await dev.listen();

  for(const path of SOCKETS){
    const ws=new WebSocket(`ws://127.0.0.1:${devPort}${path}`,{origin:NEXT_DEV_ORIGINS[0],handshakeTimeout:10_000});
    const opened=await new Promise(resolve=>{ws.once("open",()=>resolve(true));ws.once("error",error=>resolve(error.message));ws.once("unexpected-response",(req,res)=>resolve("HTTP "+res.statusCode))});
    assert.equal(opened,true,path+" opens through the dev server");
    try{
      const echoed=once(ws,"message");ws.send("ping");
      assert.equal(String((await echoed)[0]),"echo ping",path);
      assert.deepEqual(reached.at(-1),{url:path,host:"127.0.0.1:"+serverPort,origin:NEXT_DEV_ORIGINS[0],socket:true},path);
    }finally{ws.terminate()}
  }
  const health=await fetch(`http://127.0.0.1:${devPort}/api/health`);
  assert.equal(health.status,200);assert.deepEqual(await health.json(),{ok:true});
  assert.deepEqual(reached.at(-1),{url:"/api/health",host:"127.0.0.1:"+serverPort,origin:null});
});
