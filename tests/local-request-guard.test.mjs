import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createLocalRequestGuard, UI_DEV_ORIGINS } from "../src/local-request-guard.mjs";

const PORT=3210;
const request=(method,headers={})=>({method,headers});
const allowed=(guard,req,options)=>guard.refusal(req,options)===null;

test("a server on a loopback address answers only requests addressed to a loopback name, as DNS rebinding sends another",()=>{
  const guard=createLocalRequestGuard({host:"127.0.0.1",port:PORT});
  for(const host of ["127.0.0.1:3210","localhost:3210","[::1]:3210","LOCALHOST:3210","127.0.0.1","localhost"])assert.ok(allowed(guard,request("GET",{host})),host);
  for(const host of ["evil.example:3210","localhost.evil.example:3210","127.0.0.1.nip.io:3210","localhost.:3210","localhost@evil.example:3210",""]){
    assert.match(guard.refusal(request("GET",{host}))||"",/127\.0\.0\.1 or localhost/,JSON.stringify(host));
  }
  // Every browser names the host it asked for, so a request without Host comes from a program, as Trebell's own do.
  assert.ok(allowed(guard,request("GET",{})));
  // A loopback address of its own is answered under that address too.
  assert.ok(allowed(createLocalRequestGuard({host:"127.0.0.2",port:PORT}),request("GET",{host:"127.0.0.2:3210"})));
});

test("another page's request is refused when it can change something or is a socket, and a read is left to the browser's own rule",()=>{
  const guard=createLocalRequestGuard({host:"127.0.0.1",port:PORT}),origin="http://evil.example",host="127.0.0.1:3210";
  for(const method of ["POST","PUT","PATCH","DELETE"])assert.match(guard.refusal(request(method,{host,origin}))||"",/http:\/\/evil\.example/,method);
  assert.match(guard.refusal(request("GET",{host,origin}),{upgrade:true})||"",/http:\/\/evil\.example/,"a socket upgrade");
  // The browser does not let a page read the answer to a read from another site, and the reads change nothing.
  for(const method of ["GET","HEAD","OPTIONS"])assert.ok(allowed(guard,request(method,{host,origin})),method);
});

test("Trebell's own pages pass, and no other page does: another port, a sandboxed frame or file, an extension",()=>{
  const guard=createLocalRequestGuard({host:"127.0.0.1",port:()=>PORT}),host="127.0.0.1:3210";
  for(const origin of ["http://127.0.0.1:3210","http://localhost:3210","http://[::1]:3210"]){
    assert.ok(allowed(guard,request("POST",{host,origin})),origin);
    assert.ok(allowed(guard,request("GET",{host,origin}),{upgrade:true}),origin+" socket");
  }
  for(const origin of ["http://127.0.0.1:8080","http://localhost:5174","http://127.0.0.1:5173","http://localhost:5173","null","","file://","chrome-extension://abcdefghijklmnop","http://evil.example:3210"]){
    assert.notEqual(guard.refusal(request("POST",{host,origin})),null,JSON.stringify(origin));
  }
  assert.match(guard.refusal(request("POST",{host,origin:"null"}))||"",/a page with no origin/);
  // The dev server's page, only where the server was given its origins (node src/gui-server.mjs).
  const dev=createLocalRequestGuard({host:"127.0.0.1",port:PORT,devOrigins:UI_DEV_ORIGINS});
  for(const origin of UI_DEV_ORIGINS)assert.ok(allowed(dev,request("POST",{host,origin})),origin);
  assert.notEqual(dev.refusal(request("POST",{host,origin:"http://localhost:5174"})),null);
});

test("a server on another address (TREBELL_GUI_HOST) answers any name, and only pages from the name a request is addressed to",()=>{
  const guard=createLocalRequestGuard({host:"0.0.0.0",port:PORT}),host="192.168.1.5:3210";
  assert.ok(allowed(guard,request("GET",{host})));
  assert.ok(allowed(guard,request("POST",{host,origin:"http://192.168.1.5:3210"})));
  assert.ok(allowed(guard,request("GET",{host,origin:"http://192.168.1.5:3210"}),{upgrade:true}));
  assert.ok(allowed(guard,request("POST",{host:"127.0.0.1:3210",origin:"http://localhost:3210"})),"its pages on this computer");
  assert.notEqual(guard.refusal(request("POST",{host,origin:"http://evil.example"})),null);
  assert.notEqual(guard.refusal(request("POST",{host,origin:"http://192.168.1.5:8080"})),null,"another port of the same address");
});

test("a public server (TREBELL_GUI_PUBLIC=1) answers any name and takes the page's host from the proxy's X-Forwarded-Host",()=>{
  const guard=createLocalRequestGuard({host:"127.0.0.1",port:PORT,publicServer:true}),origin="https://trebell.example";
  assert.ok(allowed(guard,request("GET",{host:"trebell.example"})));
  for(const forwarded of ["trebell.example","trebell.example:443","trebell.example, proxy.internal"]){
    assert.ok(allowed(guard,request("POST",{host:"127.0.0.1:3210",origin,"x-forwarded-host":forwarded})),forwarded);
  }
  assert.ok(allowed(guard,request("POST",{host:"trebell.example",origin})),"a proxy that keeps Host");
  assert.notEqual(guard.refusal(request("POST",{host:"127.0.0.1:3210",origin:"https://evil.example","x-forwarded-host":"trebell.example"})),null);
});

test("the UI dev server's origins are the host and port ui/vite.config.mjs gives it",async()=>{
  const config=await readFile(new URL("../ui/vite.config.mjs",import.meta.url),"utf8");
  const server=/server:\s*\{[^}]*?host:\s*"([^"]+)"[^}]*?port:\s*(\d+)/s.exec(config);
  assert.ok(server,"ui/vite.config.mjs names its dev server's host and port");
  const [,host,port]=server;
  assert.deepEqual([...UI_DEV_ORIGINS].sort(),[`http://${host}:${port}`,`http://localhost:${port}`].sort());
});
