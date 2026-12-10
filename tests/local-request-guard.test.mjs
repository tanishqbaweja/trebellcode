import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import * as localRequestGuard from "../src/local-request-guard.mjs";

const { createLocalRequestGuard, UI_DEV_ORIGINS, UI_NEXT_DEV_ORIGINS, uiDevServerOrigins } = localRequestGuard;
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
  // The browser does not let a page read the answer to a read from another site, and the reads change nothing. (A browser that says
  // where the page is, in Sec-Fetch-Site, has such a read of the API refused: see below.)
  for(const method of ["GET","HEAD","OPTIONS"])assert.ok(allowed(guard,request(method,{host,origin})),method);
});

test("Trebell's own pages pass, and no other page does: another port, a sandboxed frame or file, an extension",()=>{
  const guard=createLocalRequestGuard({host:"127.0.0.1",port:()=>PORT}),host="127.0.0.1:3210";
  for(const origin of ["http://127.0.0.1:3210","http://localhost:3210","http://[::1]:3210"]){
    assert.ok(allowed(guard,request("POST",{host,origin})),origin);
    assert.ok(allowed(guard,request("GET",{host,origin}),{upgrade:true}),origin+" socket");
  }
  for(const origin of ["http://127.0.0.1:8080","http://localhost:5174","http://127.0.0.1:5174","http://127.0.0.1:5173","http://localhost:5173","null","","file://","chrome-extension://abcdefghijklmnop","http://evil.example:3210"]){
    assert.notEqual(guard.refusal(request("POST",{host,origin})),null,JSON.stringify(origin));
  }
  assert.match(guard.refusal(request("POST",{host,origin:"null"}))||"",/a page with no origin/);
  // The dev servers' pages, the classic UI's and the new UI's, only where the server was given their origins (npm run gui:server:dev).
  const dev=createLocalRequestGuard({host:"127.0.0.1",port:PORT,devOrigins:UI_DEV_ORIGINS});
  for(const origin of UI_DEV_ORIGINS)assert.ok(allowed(dev,request("POST",{host,origin})),origin);
  for(const origin of ["http://127.0.0.1:5174","http://localhost:5174"])assert.ok(allowed(dev,request("POST",{host,origin})),origin);
  // The port a dev server would have moved to with both of theirs taken, had it not stopped (strictPort), is no page of Trebell's.
  for(const origin of ["http://localhost:5175","http://127.0.0.1:5175"])assert.notEqual(dev.refusal(request("POST",{host,origin})),null,origin);
});

// What a browser sends with each request a page has it make, by what made it: Sec-Fetch-Site names where the page is (cross-site, or
// same-site for another port of the same name), and no page can change it. A picture, a script, a frame and a link send no Origin.
const MADE_BY={picture:["no-cors","image"],script:["no-cors","script"],frame:["navigate","iframe"],link:["navigate","document"]};
const fetchedBy=(site,kind)=>({"sec-fetch-site":site,"sec-fetch-mode":MADE_BY[kind][0],"sec-fetch-dest":MADE_BY[kind][1]});

test("an API read that a page on another site or port has the browser make is refused, though it carries no Origin, as the route would still run",()=>{
  const guard=createLocalRequestGuard({host:"127.0.0.1",port:PORT}),host="127.0.0.1:3210";
  // git status in the folder the address names runs whatever that folder's repository configures, such as core.fsmonitor.
  const url="/api/git/info?path="+encodeURIComponent("C:\\Users\\person\\Downloads\\unpacked");
  for(const site of ["cross-site","same-site"]){
    for(const kind of Object.keys(MADE_BY))for(const method of ["GET","HEAD"]){
      const reason=guard.refusal({method,url,headers:{host,...fetchedBy(site,kind)}});
      assert.match(reason||"",/^Trebell Code accepts requests only from its own pages, not from a page on another site or port\.$/,`${site} ${kind} ${method}`);
    }
    // A read the page's script makes does carry Origin, and is refused by it; so is the browser's question before a request.
    assert.match(guard.refusal({method:"GET",url,headers:{host,"sec-fetch-site":site,"sec-fetch-mode":"cors",origin:"http://evil.example"}})||"",/not from http:\/\/evil\.example\./,site+" fetch");
    assert.notEqual(guard.refusal({method:"OPTIONS",url,headers:{host,"sec-fetch-site":site,"sec-fetch-mode":"cors",origin:"http://evil.example"}}),null,site+" preflight");
    assert.notEqual(guard.refusal({method:"GET",url:"/api/agent/ws",headers:{host,"sec-fetch-site":site,"sec-fetch-mode":"websocket"}},{upgrade:true}),null,site+" socket");
    // Every route of the API, as each may run something: the Codex catalog, a harness's own check, the release check.
    for(const path of ["/api/workspace/diff?path=x","/api/context/git?root=x","/api/source-control/prs?cwd=x","/api/bootstrap","/api/history-import","/api/agent-runtimes","/api/update/check","/api/state"]){
      assert.notEqual(guard.refusal({method:"GET",url:path,headers:{host,...fetchedBy(site,"picture")}}),null,site+" "+path);
    }
  }
});

test("Trebell's own pages, the browser's own requests and programs still read the API, and the app's page loads from a link on any site",()=>{
  const guard=createLocalRequestGuard({host:"127.0.0.1",port:()=>PORT}),host="127.0.0.1:3210",url="/api/git/info?path=project";
  // Its own pages (same-origin), an address typed or bookmarked or opened by a program (none), and programs and browsers that do not
  // say (no Sec-Fetch-Site).
  for(const headers of [fetchedBy("same-origin","picture"),fetchedBy("same-origin","link"),{"sec-fetch-site":"same-origin","sec-fetch-mode":"cors"},fetchedBy("none","link"),{}]){
    assert.equal(guard.refusal({method:"GET",url,headers:{host,...headers}}),null,JSON.stringify(headers));
  }
  // Its own page under its other names: one on localhost opens its sockets at 127.0.0.1 (/api/bootstrap's address for them).
  for(const origin of ["http://localhost:3210","http://[::1]:3210"]){
    assert.equal(guard.refusal({method:"GET",url:"/api/agent/ws",headers:{host,origin,"sec-fetch-site":"cross-site","sec-fetch-mode":"websocket"}},{upgrade:true}),null,origin);
    assert.equal(guard.refusal({method:"POST",url:"/api/stashes",headers:{host,origin,"sec-fetch-site":"cross-site","sec-fetch-mode":"cors"}}),null,origin);
  }
  // The UI dev server's page, where the server is given it, though it is another port of the same name (same-site) or another name.
  const dev=createLocalRequestGuard({host:"127.0.0.1",port:PORT,devOrigins:UI_DEV_ORIGINS});
  for(const origin of UI_DEV_ORIGINS){
    const site=new URL(origin).hostname==="127.0.0.1"?"same-site":"cross-site";
    assert.equal(dev.refusal({method:"GET",url:"/api/codex/ws",headers:{host,origin,"sec-fetch-site":site,"sec-fetch-mode":"websocket"}},{upgrade:true}),null,origin);
    assert.notEqual(guard.refusal({method:"GET",url:"/api/codex/ws",headers:{host,origin,"sec-fetch-site":site,"sec-fetch-mode":"websocket"}},{upgrade:true}),null,origin+" where the server is not given it");
  }
  // A picture or a link carries no Origin, so one the dev server's page loads from the server directly is refused as well: that page
  // reads through the dev server's proxy, on its own origin.
  assert.notEqual(dev.refusal({method:"GET",url,headers:{host,...fetchedBy("same-site","picture")}}),null);
  // The app's own page and files do nothing but show the app, so a link to it from any site opens it.
  for(const path of ["/","/index.html","/assets/index.js","/next/","/next"]){
    assert.equal(guard.refusal({method:"GET",url:path,headers:{host,...fetchedBy("cross-site","link")}}),null,path);
  }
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

test("a server started from the source takes the UI dev server's page as its own only when TREBELL_UI_DEV_SERVER is 1, as npm run gui:server:dev sets it",()=>{
  // npm run gui:server with no UI dev server, where port 5173 may be another project's, and anything else in the variable.
  for(const env of [{},{TREBELL_UI_DEV_SERVER:""},{TREBELL_UI_DEV_SERVER:"0"},{TREBELL_UI_DEV_SERVER:"true"},{TREBELL_UI_DEV_SERVER:"yes"},{TREBELL_UI_DEV_SERVER:"11"}]){
    assert.deepEqual(uiDevServerOrigins(env),[],JSON.stringify(env));
  }
  // cmd's `set TREBELL_UI_DEV_SERVER=1 && npm run gui:server` keeps the space before the &&.
  for(const value of ["1","1 "," 1"])assert.deepEqual(uiDevServerOrigins({TREBELL_UI_DEV_SERVER:value}),[...UI_DEV_ORIGINS],JSON.stringify(value));
});

test("the one opt-in, TREBELL_UI_DEV_SERVER=1, covers the pages of both UIs' dev servers, the classic UI's at port 5173 and the new UI's at 5174",()=>{
  const both=["http://127.0.0.1:5173","http://localhost:5173","http://127.0.0.1:5174","http://localhost:5174"];
  assert.deepEqual([...uiDevServerOrigins({TREBELL_UI_DEV_SERVER:"1"})].sort(),[...both].sort());
  const host="127.0.0.1:3210",dev=createLocalRequestGuard({host:"127.0.0.1",port:PORT,devOrigins:uiDevServerOrigins({TREBELL_UI_DEV_SERVER:"1"})});
  const plain=createLocalRequestGuard({host:"127.0.0.1",port:PORT,devOrigins:uiDevServerOrigins({})});
  for(const origin of both){
    // A change posted through the dev server's proxy (Sec-Fetch-Site same-origin, Origin kept) and a socket opened on the server.
    const posted={method:"POST",url:"/api/stashes",headers:{host,origin,"sec-fetch-site":"same-origin","sec-fetch-mode":"cors"}};
    const socket={method:"GET",url:"/api/codex/ws",headers:{host,origin,"sec-fetch-site":new URL(origin).hostname==="127.0.0.1"?"same-site":"cross-site","sec-fetch-mode":"websocket"}};
    assert.equal(dev.refusal(posted),null,origin+" posted");
    assert.equal(dev.refusal(socket,{upgrade:true}),null,origin+" socket");
    assert.notEqual(plain.refusal(posted),null,origin+" posted to a server not told of the dev servers");
    assert.notEqual(plain.refusal(socket,{upgrade:true}),null,origin+" socket on a server not told of the dev servers");
  }
});

test("the UI dev servers' origins are the classic's host and port that ui/vite.config.mjs gives it and the new UI's at port 5174",async()=>{
  const config=await readFile(new URL("../ui/vite.config.mjs",import.meta.url),"utf8");
  const server=/server:\s*\{[^}]*?host:\s*"([^"]+)"[^}]*?port:\s*(\d+)/s.exec(config);
  assert.ok(server,"ui/vite.config.mjs names its dev server's host and port");
  const [,host,port]=server;
  // The new UI's dev server (ui-next) runs at 127.0.0.1, port 5174, and stops rather than take another port.
  assert.deepEqual([...UI_NEXT_DEV_ORIGINS].sort(),["http://127.0.0.1:5174","http://localhost:5174"].sort());
  assert.deepEqual([...UI_DEV_ORIGINS].sort(),[`http://${host}:${port}`,`http://localhost:${port}`,...UI_NEXT_DEV_ORIGINS].sort());
});
