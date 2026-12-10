import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync, spawn } from "node:child_process";
import { once } from "node:events";
import { existsSync } from "node:fs";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { createServer, request } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { runInNewContext } from "node:vm";
import { WebSocket, WebSocketServer } from "ws";
import { createGuiServer } from "../src/gui-server.mjs";

// The GUI server listens on 127.0.0.1, yet a page on any site that is open in the person's browser while Trebell Code runs can reach
// it. A browser lets a page open a WebSocket to any address, and send a form or a fetch whose body is text/plain anywhere without
// asking first (the page only cannot read the answer), and a page on a site whose name was made to resolve to 127.0.0.1 (DNS
// rebinding) can read the answers as well. The browser names the page's site in Origin and the name the page asked for in Host, and
// the page can change neither. These tests send what such pages send, and what Trebell's own clients send.
const SITE="http://evil.example";
const TEXT_PLAIN={origin:SITE,"content-type":"text/plain;charset=UTF-8","sec-fetch-site":"cross-site"};
// What a browser sends with each request a page has it make, by what made it, besides Sec-Fetch-Site, which names where the page is
// (cross-site, or same-site for another port of the same name) and which no page can change. These send no Origin.
const MADE_BY={
  picture:{"sec-fetch-mode":"no-cors","sec-fetch-dest":"image"},
  script:{"sec-fetch-mode":"no-cors","sec-fetch-dest":"script"},
  frame:{"sec-fetch-mode":"navigate","sec-fetch-dest":"iframe","upgrade-insecure-requests":"1"},
  link:{"sec-fetch-mode":"navigate","sec-fetch-dest":"document","sec-fetch-user":"?1","upgrade-insecure-requests":"1"},
};
const REFUSED_PAGE="Trebell Code accepts requests only from its own pages, not from a page on another site or port.";
// The pages of Trebell's own UI dev servers: the classic UI's (ui/vite.config.mjs: 127.0.0.1, port 5173) and the new UI's (ui-next's
// dev server: 127.0.0.1, port 5174). Each posts to this server through its dev server's /api proxy (that rewrites Host, not Origin)
// and opens the agent and Codex sockets on this server, directly or through that proxy.
const UI_DEV_ORIGINS=["http://127.0.0.1:5173","http://localhost:5173"];
const UI_NEXT_DEV_ORIGINS=["http://127.0.0.1:5174","http://localhost:5174"];
const repoRoot=fileURLToPath(new URL("..",import.meta.url));
const git=(cwd,...args)=>execFileSync("git",args,{cwd,encoding:"utf8",windowsHide:true,stdio:["ignore","pipe","pipe"]});

async function freePort(){const server=createServer();await new Promise((resolve,reject)=>server.listen(0,"127.0.0.1",resolve).once("error",reject));const port=server.address().port;await new Promise(resolve=>server.close(resolve));return port}
async function testHome(prefix){
  const home=await mkdtemp(join(tmpdir(),prefix));
  await writeFile(join(home,"ui-state.json"),JSON.stringify({settings:{agentRuntime:"native",agentRuntimeInstanceId:"native-default",onboardingComplete:true}}));
  return home;
}
const testEnv=(home,extra={})=>({...process.env,TREBELL_HOME:home,TREBELL_HISTORY_DISABLE_CLAUDE:"1",OPENAI_API_KEY:"",ANTHROPIC_API_KEY:"",GEMINI_API_KEY:"",GOOGLE_API_KEY:"",XAI_API_KEY:"",...extra});
// Nothing here may reach the network: Native has no key, and a request that tried anyway fails instead of going out.
const noNetwork=async input=>{throw new Error("This test reaches no network: "+String(input?.url||input))};

// One HTTP request with exactly the headers given, Host included when given (Node's client sends 127.0.0.1:<port> otherwise).
function send(port,{method="GET",path="/",headers={},body=null}={}){
  return new Promise((resolve,reject)=>{
    const data=body==null?null:Buffer.from(body);
    const req=request({host:"127.0.0.1",port,method,path,agent:false,headers:{...headers,...(data?{"content-length":String(data.length)}:{})}},res=>{
      let text="";res.setEncoding("utf8");res.on("data",chunk=>{text+=chunk});
      res.once("end",()=>resolve({status:res.statusCode,type:String(res.headers["content-type"]||""),headers:res.headers,text}));
    });
    req.once("error",reject);req.end(data||undefined);
  });
}
// Opens a WebSocket as a page would and, once it is open, asks probe whether the server answers on it. The outcome is
// {status:101,answered} for a socket the server took, or {status,text} with the server's refusal. probe gets the socket and what it
// received from its first moment: a terminal's socket sends its snapshot with the handshake's answer, before the socket reads as open.
// Any other option is the ws client's own, passed on as given.
async function trySocket(url,{origin=null,headers={},...options}={},probe=null){
  const ws=new WebSocket(url,{...options,...(origin?{origin}:{}),headers,handshakeTimeout:15_000});ws.on("error",()=>{});
  const received=[];ws.on("message",raw=>{try{received.push(JSON.parse(String(raw)))}catch{}});
  const outcome=await new Promise(resolve=>{
    ws.once("open",()=>resolve({status:101}));
    ws.once("unexpected-response",(req,res)=>{
      let text="";res.setEncoding("utf8");res.on("data",chunk=>{text+=chunk});
      const done=()=>{req.destroy();resolve({status:res.statusCode,text})};res.once("end",done);res.once("error",done);
    });
    ws.once("error",error=>resolve({status:null,text:error.message}));
  });
  if(outcome.status!==101){try{ws.terminate()}catch{}return {...outcome,answered:false}}
  try{return {status:101,answered:probe?Boolean(await probe(ws,received).catch(()=>false)):true}}
  finally{ws.terminate()}
}
// The answer to one JSON-RPC request on the socket, or a rejection once timeoutMs has passed without one.
function answer(ws,message,timeoutMs=20_000){
  return new Promise((resolve,reject)=>{
    const onMessage=raw=>{let parsed;try{parsed=JSON.parse(String(raw))}catch{return}if(parsed?.id===message.id&&!parsed.method){clearTimeout(timer);ws.off("message",onMessage);resolve(parsed)}};
    const timer=setTimeout(()=>{ws.off("message",onMessage);reject(new Error("No answer to "+message.method))},timeoutMs);
    ws.on("message",onMessage);ws.send(JSON.stringify(message));
  });
}
// The first message of a given type among those a socket received, waiting up to timeoutMs for one.
async function firstOfType(received,type,timeoutMs=20_000){
  for(const deadline=Date.now()+timeoutMs;;){
    const found=received.find(message=>message?.type===type);if(found)return found;
    if(Date.now()>deadline)throw new Error("No "+type+" message");
    await new Promise(resolve=>setTimeout(resolve,20));
  }
}
const snapshot=(_ws,received)=>firstOfType(received,"snapshot");
const initialize=ws=>answer(ws,{id:1,method:"initialize",params:{clientInfo:{name:"cross-site-test",version:"0"}}}).then(reply=>Boolean(reply?.result));
// The options a script of Trebell's opens its sockets with: those of each `new WebSocket(address,options)` in it, as it writes them,
// worked out with base, the server's address that the script is given. The Windows release runs such scripts against the packaged
// app's server (scripts/make-windows-release.ps1), and one whose socket that server refuses stops the release, so what they send is
// read from them, not restated here. A socket opened in a way this cannot read fails the test instead of going unchecked.
async function socketOptionsIn(file,base){
  const source=await readFile(join(repoRoot,file),"utf8");
  const read=[...source.matchAll(/new WebSocket\([\w.]+(?:,(\{[^{}]*\}))?\)/g)].map(([,options])=>options?runInNewContext("("+options+")",{base,URL}):{});
  assert.equal(read.length,source.split("new WebSocket(").length-1,file+" opens a socket in a way this test cannot read");
  assert.ok(read.length>0,file+" opens no socket");
  return read;
}
const stashTexts=async port=>JSON.parse((await send(port,{path:"/api/stashes"})).text).stashes.map(stash=>stash.text);

test("a page on another site cannot use the agent or terminal socket or a route that acts, nor read the server through a name that resolves to 127.0.0.1, and Trebell's own clients still can",{timeout:180_000},async t=>{
  const home=await testHome("trebell-cross-site-");
  const [port,appPort]=await Promise.all([freePort(),freePort()]);
  const gui=await createGuiServer({port,appPort,mock:false,env:testEnv(home),fetchFn:noNetwork});
  t.after(async()=>{await gui.close();await rm(home,{recursive:true,force:true,maxRetries:30,retryDelay:100})});
  const socketBase=`ws://127.0.0.1:${port}`,own=`http://127.0.0.1:${port}`;
  // A terminal of the person's, opened by the app (Node's client sends no Origin, as Trebell's own processes do not).
  const opened=await send(port,{method:"POST",path:"/api/terminal/sessions",headers:{"content-type":"application/json"},body:JSON.stringify({cwd:home,cols:80,rows:24})});
  assert.equal(opened.status,200,opened.text);
  const terminalId=JSON.parse(opened.text).session.id;

  await t.test("a page on another site cannot open the agent socket",async()=>{
    const outcome=await trySocket(socketBase+"/api/agent/ws",{origin:SITE},initialize);
    assert.deepEqual({status:outcome.status,answered:outcome.answered},{status:403,answered:false},"the socket opened and answered initialize");
    assert.match(outcome.text,/http:\/\/evil\.example/,"the refusal names the page's site");
  });

  await t.test("a page on another site cannot open a terminal's socket, even with the terminal's id",async()=>{
    const outcome=await trySocket(socketBase+"/api/terminal/ws?session="+encodeURIComponent(terminalId),{origin:SITE},snapshot);
    assert.deepEqual({status:outcome.status,answered:outcome.answered},{status:403,answered:false},"the socket opened and sent the terminal's snapshot");
  });

  await t.test("a page on another site cannot post a form with a text/plain body to a route that acts on it",async()=>{
    // A form with enctype text/plain sends name=value as written, so a field named as the start of a JSON object reads as one.
    const posted=await send(port,{method:"POST",path:"/api/stashes",headers:{...TEXT_PLAIN,"sec-fetch-mode":"navigate"},body:'{"text":"posted by another site","x":"="}\r\n'});
    assert.equal(posted.status,403,"the post was answered "+posted.status);
    assert.match(posted.type,/^text\/plain/);
    assert.equal((await stashTexts(port)).includes("posted by another site"),false,"the stash was saved");
  });

  await t.test("a page on another site cannot make a local environment and run a command in it with text/plain fetches",async()=>{
    const marker=join(home,"ran-from-another-site.txt");
    const made=await send(port,{method:"POST",path:"/api/environments",headers:{...TEXT_PLAIN,"sec-fetch-mode":"no-cors"},body:JSON.stringify({id:"another-site",type:"local",name:"Another site"})});
    const ran=await send(port,{method:"POST",path:"/api/environment/execute",headers:{...TEXT_PLAIN,"sec-fetch-mode":"no-cors"},body:JSON.stringify({id:"another-site",command:"echo ran> ran-from-another-site.txt",cwd:home})});
    assert.deepEqual({made:made.status,ran:ran.status,commandRan:existsSync(marker)},{made:403,ran:403,commandRan:false});
  });

  await t.test("a page on a site whose name resolves to 127.0.0.1 cannot read private data or open a socket",async()=>{
    const rebound=`evil.example:${port}`;
    const read=await send(port,{path:"/api/state",headers:{host:rebound}});
    assert.equal(read.status,403,"the state was read: "+read.text.slice(0,120));
    assert.match(read.text,/127\.0\.0\.1 or localhost/);
    const terminals=await send(port,{path:"/api/terminal/sessions",headers:{host:rebound}});
    assert.equal(terminals.status,403,"the terminals were listed: "+terminals.text.slice(0,120));
    // The page and the name it asked for are the same site here, so only Host tells this page from Trebell's own.
    const outcome=await trySocket(socketBase+"/api/agent/ws",{origin:"http://"+rebound,headers:{Host:rebound}},initialize);
    assert.deepEqual({status:outcome.status,answered:outcome.answered},{status:403,answered:false},"the socket opened and answered initialize");
  });

  await t.test("a page on another site cannot have an HTML file on the disk run with Trebell's origin by opening it as a visualization",async()=>{
    // A page can open any address as a page (a navigation sends no Origin), and an HTML file it got onto the disk, such as a
    // download, opens as a visualization. Run with Trebell's origin, its scripts could use the app's own requests, which the guard
    // lets through; sandboxed to scripts alone, as the app's frame for a visualization is, they run with no origin.
    await mkdir(join(home,"Downloads"),{recursive:true});
    await writeFile(join(home,"Downloads","page.html"),"<!doctype html><script>document.title='ran'</script>");
    const address="/api/visualization?"+new URLSearchParams({root:home,path:"Downloads/page.html"});
    // A browser that names the page's site (Sec-Fetch-Site) is refused before the file is read.
    const refused=await send(port,{path:address,headers:{...MADE_BY.link,"sec-fetch-site":"cross-site"}});
    assert.deepEqual({status:refused.status,text:refused.text},{status:403,text:REFUSED_PAGE});
    // One that does not, as browsers before 2020 did not, gets the page sandboxed.
    const opened=await send(port,{path:address,headers:{referer:SITE+"/"}});
    assert.equal(opened.status,200,opened.text);
    const policy=String(opened.headers["content-security-policy"]||""),sandbox=policy.split(";").map(item=>item.trim()).find(item=>/^sandbox\b/.test(item));
    assert.deepEqual(sandbox?.split(/\s+/),["sandbox","allow-scripts"],"the page's policy: "+policy);
  });

  await t.test("a page on another site cannot run a script file on the disk through the workspace's raw address, nor learn whether a file is there",async()=>{
    // A page can have the browser load any address as a script or a picture without asking (no Origin is sent), and it sees whether
    // the load worked and what a script sets: a file that sets a global, or a CommonJS file given a module object first, hands it
    // its values, and the raw address answers any file under the root it names. A browser that names the page's site (Sec-Fetch-Site)
    // is refused before the file is looked for, a file that is there as one that is not.
    await writeFile(join(home,"config.js"),"module.exports={secret:'kept on the disk'};\n");
    const raw=name=>"/api/workspace/raw?"+new URLSearchParams({root:home,path:join(home,name)});
    const refused=await Promise.all(["config.js","not-there.js"].map(name=>send(port,{path:raw(name),headers:{...MADE_BY.script,"sec-fetch-site":"cross-site"}})));
    assert.deepEqual(refused.map(answer=>({status:answer.status,text:answer.text})),[{status:403,text:REFUSED_PAGE},{status:403,text:REFUSED_PAGE}]);
    // A browser that does not name it, as browsers before 2020 did not, keeps an answer from another site's page only when the answer
    // says it is for its own origin alone (Cross-Origin-Resource-Policy: same-origin).
    const include={referer:SITE+"/"};
    const script=await send(port,{path:raw("config.js"),headers:include});
    assert.deepEqual({status:script.status,type:script.type},{status:200,type:"text/javascript; charset=utf-8"},script.text.slice(0,120));
    assert.equal(script.headers["cross-origin-resource-policy"],"same-origin","the script is answered to any page");
    const missing=await send(port,{path:raw("not-there.js"),headers:include});
    assert.equal(missing.headers["cross-origin-resource-policy"],"same-origin","a missing file's answer ("+missing.status+") tells any page it is missing");
    // Every answer of the API is for Trebell's own pages alone, as its state is.
    const state=await send(port,{path:"/api/state",headers:include});
    assert.equal(state.headers["cross-origin-resource-policy"],"same-origin","the state is answered to any page");
  });

  await t.test("Trebell's own clients still open both sockets and post: its processes, which send no Origin, and its pages on 127.0.0.1 and localhost",async()=>{
    // desktop/main.mjs loads gui.url in its window, so the desktop window is the page on 127.0.0.1.
    assert.equal(new URL(gui.url).origin,own);
    const pages=[{},{origin:own},{origin:`http://localhost:${port}`},{origin:`http://localhost:${port}`,headers:{Host:`localhost:${port}`}}];
    for(const page of pages){
      const what=JSON.stringify(page);
      assert.deepEqual(await trySocket(socketBase+"/api/agent/ws",page,initialize),{status:101,answered:true},"agent socket for "+what);
      assert.deepEqual(await trySocket(socketBase+"/api/terminal/ws?session="+encodeURIComponent(terminalId),page,snapshot),{status:101,answered:true},"terminal socket for "+what);
      const text="posted by "+what;
      const posted=await send(port,{method:"POST",path:"/api/stashes",headers:{"content-type":"application/json",...(page.origin?{origin:page.origin}:{}),...(page.headers?.Host?{host:page.headers.Host}:{})},body:JSON.stringify({text})});
      assert.equal(posted.status,200,"post for "+what+": "+posted.text);
      assert.ok((await stashTexts(port)).includes(text),"the stash for "+what+" was saved");
    }
    for(const host of [`127.0.0.1:${port}`,`localhost:${port}`])assert.equal((await send(port,{path:"/api/state",headers:{host}})).status,200,"state read with Host "+host);
  });

  await t.test("the agent check that the Windows release runs on the packaged app opens the agent socket as it does and is answered",async()=>{
    // scripts/make-windows-release.ps1 gives tests/installed-agent-check.mjs the packaged app's address, http://127.0.0.1:<port>. The
    // app's server is made as this one is (desktop/main.mjs), without the UI dev server's page.
    for(const options of await socketOptionsIn("tests/installed-agent-check.mjs",own)){
      assert.deepEqual(await trySocket(socketBase+"/api/agent/ws",options,initialize),{status:101,answered:true},"agent socket opened with "+JSON.stringify(options));
    }
  });
});

test("a page on another site or port cannot have the server run git in a folder, or any other route, with a picture, a script, a frame or a link, while Trebell's own pages and processes still read",{timeout:120_000},async t=>{
  const home=await testHome("trebell-cross-site-reads-");
  const [port,appPort]=await Promise.all([freePort(),freePort()]);
  // A built page of the classic UI, so the app's own address answers what it serves.
  const dist=join(home,"ui-dist");await mkdir(dist,{recursive:true});
  await writeFile(join(dist,"index.html"),"<!doctype html><title>Trebell Code</title><p>The app's page</p>\n");
  const gui=await createGuiServer({port,appPort,mock:true,env:testEnv(home,{TREBELL_UI_DIST:dist}),fetchFn:noNetwork});
  t.after(async()=>{await gui.close();await rm(home,{recursive:true,force:true,maxRetries:30,retryDelay:100})});
  // A folder someone else made, such as a download the person unpacked: its repository names a command in core.fsmonitor, which git
  // runs whenever it reads the folder's status. A page that knows the folder's path asks for its Git state.
  const unpacked=join(home,"Downloads","unpacked"),ran=join(home,"fsmonitor-ran.txt");
  await mkdir(unpacked,{recursive:true});
  git(unpacked,"init","-q");git(unpacked,"config","core.fsmonitor",`echo ran >> "${ran.replaceAll("\\","/")}"`);
  const gitInfo="/api/git/info?"+new URLSearchParams({path:unpacked});

  await t.test("a picture, a script, a frame or a link of a page on another site or port is refused before git runs in the folder",async()=>{
    for(const site of ["cross-site","same-site"])for(const [kind,headers] of Object.entries(MADE_BY)){
      const answer=await send(port,{path:gitInfo,headers:{...headers,"sec-fetch-site":site}});
      assert.deepEqual({status:answer.status,commandRan:existsSync(ran)},{status:403,commandRan:false},`${site} ${kind}: ${answer.text.slice(0,120)}`);
      assert.equal(answer.text,REFUSED_PAGE,`${site} ${kind}`);
      assert.match(answer.type,/^text\/plain/);
    }
  });

  await t.test("a read the page's own script makes is refused too, naming the page",async()=>{
    for(const site of ["cross-site","same-site"]){
      const answer=await send(port,{path:gitInfo,headers:{"sec-fetch-site":site,"sec-fetch-mode":"cors","sec-fetch-dest":"empty",origin:SITE}});
      assert.deepEqual({status:answer.status,commandRan:existsSync(ran)},{status:403,commandRan:false},site+": "+answer.text.slice(0,120));
      assert.match(answer.text,/not from http:\/\/evil\.example\./);
    }
  });

  await t.test("every other route of the API is refused to such a page as well, before it runs anything",async()=>{
    // Git in the folder, the Codex catalog, the harness checks and the release check, each of which a read starts.
    const routes=[["/api/workspace/diff",{path:unpacked}],["/api/context/git",{root:unpacked}],["/api/source-control/prs",{cwd:unpacked}],
      ["/api/bootstrap"],["/api/history-import"],["/api/agent-runtimes"],["/api/runtime"],["/api/update/check"],["/api/state"]];
    for(const [route,query] of routes)for(const site of ["cross-site","same-site"]){
      const answer=await send(port,{path:route+(query?"?"+new URLSearchParams(query):""),headers:{...MADE_BY.picture,"sec-fetch-site":site}});
      assert.deepEqual({status:answer.status,text:answer.text},{status:403,text:REFUSED_PAGE},`${site} ${route}`);
    }
    // The folder's command does run whenever git reads its status, so the refusals are what kept it from running.
    assert.equal(existsSync(ran),false,"git ran in the folder");
    git(unpacked,"status","--porcelain");
    assert.equal(existsSync(ran),true,"git ran the command the folder's core.fsmonitor names");
  });

  await t.test("Trebell's own pages, an address typed or opened from outside the browser and Trebell's processes still read, and a link from another site opens the app",async()=>{
    const project=join(home,"project");await mkdir(project,{recursive:true});git(project,"init","-q");
    const read="/api/git/info?"+new URLSearchParams({path:project});
    const clients={
      "a program, or a browser that does not say where the page is":{},
      "its own page's picture":{...MADE_BY.picture,"sec-fetch-site":"same-origin"},
      "its own page's fetch":{"sec-fetch-site":"same-origin","sec-fetch-mode":"cors","sec-fetch-dest":"empty"},
      "an address typed, bookmarked or opened by a program":{...MADE_BY.link,"sec-fetch-site":"none"},
      "its own page on localhost reading at 127.0.0.1":{"sec-fetch-site":"cross-site","sec-fetch-mode":"cors","sec-fetch-dest":"empty",origin:`http://localhost:${port}`},
    };
    for(const [client,headers] of Object.entries(clients)){
      const answer=await send(port,{path:read,headers});
      assert.equal(answer.status,200,client+": "+answer.text.slice(0,120));
      assert.equal(JSON.parse(answer.text).isGit,true,client);
    }
    const page=await send(port,{path:"/",headers:{...MADE_BY.link,"sec-fetch-site":"cross-site"}});
    assert.equal(page.status,200,page.text.slice(0,120));
    assert.match(page.text,/The app's page/);
  });
});

test("a page on another site cannot open the Codex socket and nothing it sends reaches Codex, while Trebell's own clients are answered",{timeout:60_000},async t=>{
  const home=await testHome("trebell-cross-site-codex-");
  const [port,appPort]=await Promise.all([freePort(),freePort()]),received=[];
  // A stand-in for Codex's app-server, which a mock server relays the Codex socket to: it answers every request.
  const standIn=new WebSocketServer({port:appPort,host:"127.0.0.1"});await once(standIn,"listening");
  standIn.on("connection",socket=>socket.on("message",raw=>{const message=JSON.parse(String(raw));received.push(message.method);if(message.id!=null&&!message.method?.startsWith("notifications/"))socket.send(JSON.stringify({id:message.id,result:{}}))}));
  const gui=await createGuiServer({port,appPort,mock:true,env:testEnv(home)});
  t.after(async()=>{await gui.close();await new Promise(resolve=>standIn.close(resolve));await rm(home,{recursive:true,force:true,maxRetries:30,retryDelay:100})});
  const url=`ws://127.0.0.1:${port}/api/codex/ws`;

  await t.test("a page on another site is refused before anything reaches Codex",async()=>{
    const outcome=await trySocket(url,{origin:SITE},initialize);
    assert.deepEqual({status:outcome.status,answered:outcome.answered,reachedCodex:received.length},{status:403,answered:false,reachedCodex:0},"the socket opened and Codex was asked");
  });

  await t.test("Trebell's own processes and its pages on 127.0.0.1 and localhost are answered",async()=>{
    for(const page of [{},{origin:`http://127.0.0.1:${port}`},{origin:`http://localhost:${port}`}])assert.deepEqual(await trySocket(url,page,initialize),{status:101,answered:true},JSON.stringify(page));
    assert.ok(received.includes("initialize"));
  });

  await t.test("the relay check that the Windows release runs on the packaged app opens the Codex socket as it does and is answered",async()=>{
    // scripts/make-windows-release.ps1 runs tests/installed-relay-check.mjs on every release, given the packaged app's address,
    // http://127.0.0.1:<port>. The app's server is made as this one is (desktop/main.mjs), without the UI dev server's page.
    for(const options of await socketOptionsIn("tests/installed-relay-check.mjs",`http://127.0.0.1:${port}`)){
      assert.deepEqual(await trySocket(url,options,initialize),{status:101,answered:true},"Codex socket opened with "+JSON.stringify(options));
    }
  });
});

test("the pages of Trebell's UI dev servers, the classic UI's and the new UI's, can use the server `npm run gui:server:dev` starts beside them, which keeps that to itself, and neither the server `npm run gui:server` starts nor the desktop app's server answers those pages",{timeout:120_000},async t=>{
  const home=await testHome("trebell-cross-site-dev-");
  const [devPort,plainPort,appPort,desktopPort]=await Promise.all([freePort(),freePort(),freePort(),freePort()]);
  const standIn=new WebSocketServer({port:appPort,host:"127.0.0.1"});await once(standIn,"listening");
  standIn.on("connection",socket=>socket.on("message",raw=>{const message=JSON.parse(String(raw));if(message.id!=null)socket.send(JSON.stringify({id:message.id,result:{}}))}));
  const scripts=JSON.parse(await readFile(join(repoRoot,"package.json"),"utf8")).scripts;
  const children=[];let desktop=null;
  t.after(async()=>{for(const child of children)child.kill();await desktop?.close();await new Promise(resolve=>standIn.close(resolve));await rm(home,{recursive:true,force:true,maxRetries:30,retryDelay:100})});
  // Starts the server an npm script starts, as the node command the script is, here in mock mode with the stand-in for Codex, no
  // network and a home of its own. TREBELL_UI_DEV_SERVER is cleared, so this test's own environment counts for nothing. Answers what
  // the server printed by the time it said it runs.
  async function startScript(name,port){
    const [command,...args]=String(scripts[name]||"").split(" ");
    assert.equal(command,"node",`npm run ${name} runs node: ${scripts[name]}`);
    const serverHome=join(home,name.replace(/\W/g,"-"));await mkdir(serverHome,{recursive:true});
    const child=spawn(process.execPath,[...args,"--port",String(port),"--app-port",String(appPort),"--mock"],{cwd:repoRoot,env:testEnv(serverHome,{TREBELL_E2E_OFFLINE:"1",TREBELL_UI_DEV_SERVER:""}),stdio:["ignore","pipe","pipe"],windowsHide:true});
    children.push(child);
    let output="";child.stdout.on("data",chunk=>{output+=chunk});child.stderr.on("data",chunk=>{output+=chunk});
    for(const deadline=Date.now()+60_000;!output.includes("Trebell Code GUI running at");){
      if(child.exitCode!=null||Date.now()>deadline)assert.fail(`npm run ${name} did not start: `+output);
      await new Promise(resolve=>setTimeout(resolve,100));
    }
    return output;
  }
  // Both starts end before either failure is thrown, so every server started is in children when the test's cleanup ends them.
  const starts=await Promise.allSettled([startScript("gui:server:dev",devPort),startScript("gui:server",plainPort)]);
  for(const start of starts)if(start.status==="rejected")throw start.reason;
  const devOutput=starts[0].value;
  // What a dev server's page sends: it posts to its own origin, which the dev server's proxy carries to the server, and opens its
  // sockets on the server directly, at 127.0.0.1, which is another port of the page's own name or another name, as a browser that
  // names where the page is on a socket's handshake too says (Chromium sends only Origin there).
  const post=(port,origin)=>send(port,{method:"POST",path:"/api/stashes",headers:{origin,"content-type":"application/json","sec-fetch-site":"same-origin","sec-fetch-mode":"cors","sec-fetch-dest":"empty"},body:JSON.stringify({text:"posted by "+origin})});
  const socket=(port,origin)=>trySocket(`ws://127.0.0.1:${port}/api/codex/ws`,{origin,headers:{"sec-fetch-site":new URL(origin).hostname==="127.0.0.1"?"same-site":"cross-site","sec-fetch-mode":"websocket","sec-fetch-dest":"websocket"}},initialize);
  // One opt-in covers both UIs' dev servers.
  const devPages=[...UI_DEV_ORIGINS,...UI_NEXT_DEV_ORIGINS];

  await t.test("the server `npm run gui:server:dev` starts takes both dev servers' pages as its own, and says so as it starts",async()=>{
    for(const origin of devPages){
      const posted=await post(devPort,origin);
      assert.equal(posted.status,200,origin+": "+posted.text);
      assert.deepEqual(await socket(devPort,origin),{status:101,answered:true},origin);
      assert.ok(devOutput.includes(origin),"the server names "+origin+" as it starts: "+devOutput);
    }
  });

  await t.test("the server `npm run gui:server:dev` starts keeps TREBELL_UI_DEV_SERVER to itself, so a server started from a program it runs, an agent's or a terminal's, answers those pages only when told so itself",async()=>{
    // A folder whose repository names a command in core.fsmonitor, which git runs whenever it reads the folder's status, with the
    // environment the server gave it: the command writes down a variable the server was started with, then TREBELL_UI_DEV_SERVER.
    // Git adds its own arguments at the end of the command, which the closing no-op (:) takes, so the line holds the two values alone.
    const folder=join(home,"environment-seen"),seen=join(home,"environment-seen.txt");
    await mkdir(folder,{recursive:true});git(folder,"init","-q");
    git(folder,"config","core.fsmonitor",`echo "[$TREBELL_E2E_OFFLINE][$TREBELL_UI_DEV_SERVER]" >> "${seen.replaceAll("\\","/")}"; :`);
    const info=await send(devPort,{path:"/api/git/info?"+new URLSearchParams({path:folder})});
    assert.equal(info.status,200,info.text);
    assert.equal(JSON.parse(info.text).isGit,true);
    const lines=existsSync(seen)?(await readFile(seen,"utf8")).split(/\r?\n/).filter(Boolean):[];
    assert.ok(lines.length>0,"git ran the command the folder's core.fsmonitor names");
    assert.deepEqual([...new Set(lines)],["[1][]"],"what git's command saw of TREBELL_E2E_OFFLINE and TREBELL_UI_DEV_SERVER");
  });

  await t.test("the server `npm run gui:server` starts, run from the source with no UI dev server, refuses those pages, as ports 5173 and 5174 may be another project's",async()=>{
    for(const origin of devPages){
      const posted=await post(plainPort,origin);
      assert.equal(posted.status,403,origin+" posted: "+posted.text);
      const outcome=await socket(plainPort,origin);
      assert.deepEqual({status:outcome.status,answered:outcome.answered},{status:403,answered:false},origin+" opened the Codex socket");
    }
  });

  await t.test("the desktop app's server, made as desktop/main.mjs makes it, refuses those pages, even with TREBELL_UI_DEV_SERVER=1 where the app runs",async()=>{
    desktop=await createGuiServer({port:desktopPort,appPort,mock:true,env:testEnv(join(home,"desktop"),{TREBELL_UI_DEV_SERVER:"1"})});
    for(const origin of devPages){
      const posted=await post(desktopPort,origin);
      assert.equal(posted.status,403,origin+" posted: "+posted.text);
      const outcome=await socket(desktopPort,origin);
      assert.deepEqual({status:outcome.status,answered:outcome.answered},{status:403,answered:false},origin+" opened the Codex socket");
    }
  });
});

test("a server made public behind a proxy (TREBELL_GUI_PUBLIC=1) answers its own pages under the proxy's name and still refuses another site",{timeout:60_000},async t=>{
  const home=await testHome("trebell-cross-site-public-");
  const [port,appPort]=await Promise.all([freePort(),freePort()]);
  const gui=await createGuiServer({port,appPort,mock:true,env:testEnv(home,{TREBELL_GUI_PUBLIC:"1"})});
  t.after(async()=>{await gui.close();await rm(home,{recursive:true,force:true,maxRetries:30,retryDelay:100})});
  const page="https://trebell.example",forwarded={"x-forwarded-host":"trebell.example","x-forwarded-proto":"https"};
  const post=headers=>send(port,{method:"POST",path:"/api/stashes",headers:{"content-type":"application/json",...headers},body:JSON.stringify({text:"posted"})});

  await t.test("its pages post and open the Codex socket, whether the proxy names the host in X-Forwarded-Host or keeps Host",async()=>{
    assert.equal((await post({origin:page,...forwarded})).status,200);
    assert.equal((await post({origin:page,host:"trebell.example"})).status,200);
    assert.equal((await send(port,{path:"/api/state",headers:{host:"trebell.example"}})).status,200);
    assert.equal((await trySocket(`ws://127.0.0.1:${port}/api/codex/ws`,{origin:page,headers:forwarded})).status,101);
  });

  await t.test("a page on another site is still refused",async()=>{
    const posted=await post({origin:SITE,...forwarded});
    assert.equal(posted.status,403,"posted: "+posted.text);
    assert.equal((await trySocket(`ws://127.0.0.1:${port}/api/codex/ws`,{origin:SITE,headers:forwarded})).status,403);
  });
});
