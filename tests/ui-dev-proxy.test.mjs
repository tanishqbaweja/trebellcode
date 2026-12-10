import test from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { mkdtemp, rm } from "node:fs/promises";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createServer as createViteServer } from "vite";
import { WebSocket, WebSocketServer } from "ws";
import config from "../ui/vite.config.mjs";

// The UI dev server (npm run ui:dev, ui/vite.config.mjs) proxies the page's /api requests to the GUI server (npm run gui:server). Its
// page opens the terminal's socket on its own origin (ui/src/api.js wsUrl), so the proxy carries the server's sockets as well, or the
// terminal never connects in development; the agent's and Codex's sockets are carried too, for a page that opens them so.
const SERVER="http://127.0.0.1:3210";
const SOCKETS=["/api/agent/ws","/api/codex/ws","/api/terminal/ws"];
const DEV_PAGE="http://127.0.0.1:5173";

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

test("the UI dev server carries the agent, Codex and terminal sockets to the server, Host rewritten and Origin kept as for /api",()=>{
  const proxy=config.server?.proxy;
  for(const path of SOCKETS)for(const address of [path,path+"?session=terminal-1&watch=1"]){
    const entry=proxyEntry(proxy,address,{socket:true});
    assert.ok(entry,address+" is carried as a socket");
    assert.equal(new URL(entry.options.target).host,new URL(SERVER).host,address+" goes to the server");
    assert.equal(entry.options.changeOrigin,true,address+": Host is rewritten as for every /api request");
    // The server's request guard tells the dev server's page from another site's by Origin, so it must arrive as the page sent it.
    assert.ok(!entry.options.rewriteWsOrigin,address+": Origin is kept");
  }
});

test("every other request still goes through /api as before, and no other socket is taken from the dev server",()=>{
  const proxy=config.server?.proxy;
  assert.equal(proxy?.["/api"],SERVER);
  for(const address of ["/api/state","/api/terminal/sessions","/api/codex/models?refresh=1"])assert.equal(proxyEntry(proxy,address)?.key,"/api",address);
  // Vite's own socket (hot reload) is the page's address; other /api addresses have no socket.
  for(const address of ["/","/?token=abc","/api/state","/api/terminal/sessions"])assert.equal(proxyEntry(proxy,address,{socket:true}),null,address);
});

test("the UI dev server stops, naming its port, when another program has it, instead of moving to another port, the new UI dev server's or one whose page the server refuses",{timeout:60_000},async t=>{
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

test("through Vite's own proxy, each socket opened on the dev server reaches the server and carries messages both ways",{timeout:60_000},async t=>{
  const home=await mkdtemp(join(tmpdir(),"trebell-ui-dev-proxy-"));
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
  const dev=await createViteServer({configFile:false,root:config.root,cacheDir:join(home,"vite-cache"),envDir:false,logLevel:"silent",clearScreen:false,
    server:{...config.server,port:devPort,strictPort:true,proxy,ws:false,watch:null},optimizeDeps:{noDiscovery:true,include:[]}});
  t.after(async()=>{await dev.close();for(const socket of sockets.clients)socket.terminate();sockets.close();await new Promise(resolve=>standIn.close(resolve));await rm(home,{recursive:true,force:true,maxRetries:30,retryDelay:100})});
  await dev.listen();

  for(const path of SOCKETS){
    const address=path+"?session=terminal-1";
    const ws=new WebSocket(`ws://127.0.0.1:${devPort}${address}`,{origin:DEV_PAGE,handshakeTimeout:10_000});
    const opened=await new Promise(resolve=>{ws.once("open",()=>resolve(true));ws.once("error",error=>resolve(error.message));ws.once("unexpected-response",(req,res)=>resolve("HTTP "+res.statusCode))});
    assert.equal(opened,true,address+" opens through the dev server");
    try{
      const echoed=once(ws,"message");ws.send("ping");
      assert.equal(String((await echoed)[0]),"echo ping",address);
      assert.deepEqual(reached.at(-1),{url:address,host:"127.0.0.1:"+serverPort,origin:DEV_PAGE,socket:true},address);
    }finally{ws.terminate()}
  }
  const health=await fetch(`http://127.0.0.1:${devPort}/api/health`);
  assert.equal(health.status,200);assert.deepEqual(await health.json(),{ok:true});
  assert.deepEqual(reached.at(-1),{url:"/api/health",host:"127.0.0.1:"+serverPort,origin:null});
});
