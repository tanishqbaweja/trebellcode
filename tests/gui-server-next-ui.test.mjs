import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { createServer, request } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { createGuiServer } from "../src/gui-server.mjs";

// The new UI (ui-next) is built into ui-next/dist and served at /next/ by the same server, beside the classic UI at /. Each is served
// from its own folder by the same rules: a hashed file under assets/ is kept for good and the rest revalidates, an address that is no
// file is a route the page draws itself and gets that UI's index.html, and no address reaches a file outside the folder.
const repoRoot=fileURLToPath(new URL("..",import.meta.url));
const CLASSIC_PAGE='<!doctype html><title>Classic UI</title><script type="module" src="/assets/index-Cl4ss1c0.js"></script>';
const NEXT_PAGE='<!doctype html><title>New UI</title><script type="module" src="/next/assets/index-N3wU1x00.js"></script>';
const SECRET="This file is outside both UI folders.";
// A WebAssembly module or a font a UI's build may hold, with its own type: a browser compiles a module as it streams in
// (WebAssembly.instantiateStreaming) only when it is served as application/wasm, and fonts have registered types of their own.
const TYPED_FILES=[
  ["app-1a2b3c4d.wasm","application/wasm",Buffer.from([0x00,0x61,0x73,0x6d,0x01,0x00,0x00,0x00])],
  ["inter-5e6f7a8b.woff2","font/woff2",Buffer.from("wOF2 font fixture")],
  ["inter-5e6f7a8b.woff","font/woff",Buffer.from("wOFF font fixture")],
  ["mono-9c8d7e6f.ttf","font/ttf",Buffer.from([0x00,0x01,0x00,0x00,0x00,0x0a])],
];

async function freePort(){const server=createServer();await new Promise((resolve,reject)=>server.listen(0,"127.0.0.1",resolve).once("error",reject));const port=server.address().port;await new Promise(resolve=>server.close(resolve));return port}
const testEnv=(home,extra={})=>({...process.env,TREBELL_HOME:join(home,"trebell"),TREBELL_HISTORY_DISABLE_CLAUDE:"1",OPENAI_API_KEY:"",ANTHROPIC_API_KEY:"",GEMINI_API_KEY:"",GOOGLE_API_KEY:"",XAI_API_KEY:"",...extra});
// Nothing here may reach the network: a request that tried fails instead of going out.
const noNetwork=async input=>{throw new Error("This test reaches no network: "+String(input?.url||input))};

// One GET of the address exactly as written: Node's client sends it as given, where fetch would resolve '..' and '\' first.
function get(port,path,headers={}){
  return new Promise((resolve,reject)=>{
    const req=request({host:"127.0.0.1",port,path,agent:false,headers},res=>{
      const chunks=[];res.on("data",chunk=>chunks.push(chunk));
      res.once("end",()=>{const body=Buffer.concat(chunks);resolve({status:res.statusCode,headers:res.headers,type:String(res.headers["content-type"]||""),body,text:body.toString("utf8")})});
    });
    req.once("error",reject);req.end();
  });
}
// A home with both UIs built, the new one in ui-next/dist as in the repository, and a file beside the new UI's folder and one at the
// home's top that no address may reach.
async function uiHome(prefix){
  const home=await mkdtemp(join(tmpdir(),prefix)),classic=join(home,"ui","dist"),next=join(home,"ui-next","dist");
  await mkdir(join(classic,"assets"),{recursive:true});await mkdir(join(next,"assets"),{recursive:true});
  await writeFile(join(classic,"index.html"),CLASSIC_PAGE);await writeFile(join(classic,"assets","index-Cl4ss1c0.js"),"console.log('classic')");
  await writeFile(join(next,"index.html"),NEXT_PAGE);await writeFile(join(next,"assets","index-N3wU1x00.js"),"console.log('next')");
  await writeFile(join(next,"trebell-code-icon.svg"),"<svg/>");
  for(const [name,,bytes] of TYPED_FILES){await writeFile(join(next,"assets",name),bytes);await writeFile(join(classic,"assets",name),bytes)}
  await writeFile(join(home,"ui-next","secret.txt"),SECRET);await writeFile(join(home,"secret.txt"),SECRET);
  return {home,classic,next};
}
async function startServer(t,home,uiEnv){
  const [port,appPort]=await Promise.all([freePort(),freePort()]);
  const gui=await createGuiServer({port,appPort,mock:true,fetchFn:noNetwork,env:testEnv(home,uiEnv)});
  t.after(async()=>{await gui.close();await rm(home,{recursive:true,force:true,maxRetries:30,retryDelay:100})});
  return port;
}

test("the new UI is served at /next/ from its own folder, beside the classic UI at /, by the classic's rules",{timeout:60_000},async t=>{
  const {home,classic,next}=await uiHome("trebell-next-ui-");
  const port=await startServer(t,home,{TREBELL_UI_DIST:classic,TREBELL_UI_NEXT_DIST:next});

  await t.test("a hashed asset is kept for good, and /next and /next/ answer the new UI's index.html, which revalidates",async()=>{
    const asset=await get(port,"/next/assets/index-N3wU1x00.js");
    assert.equal(asset.status,200);assert.match(asset.type,/^text\/javascript/);
    assert.equal(asset.headers["cache-control"],"public, max-age=31536000, immutable");assert.equal(asset.text,"console.log('next')");
    for(const path of ["/next","/next/","/next/index.html"]){
      const page=await get(port,path);
      assert.equal(page.status,200,path);assert.match(page.type,/^text\/html/,path);assert.equal(page.text,NEXT_PAGE,path);
      assert.equal(page.headers["cache-control"],"no-cache",path);assert.match(page.headers.etag||"",/^W\/"[0-9a-f]+-[0-9a-f]+"$/,path);
      const again=await get(port,path,{"if-none-match":page.headers.etag});
      assert.equal(again.status,304,path+" revalidates");assert.equal(again.text,"",path+" sends no body");
    }
    // A file outside assets/ has no hash in its name, so it revalidates as index.html does.
    const icon=await get(port,"/next/trebell-code-icon.svg");
    assert.equal(icon.status,200);assert.equal(icon.headers["cache-control"],"no-cache");assert.equal(icon.text,"<svg/>");
  });

  await t.test("an address under /next/ that is no file is a route of the new UI and gets its index.html, never the classic's",async()=>{
    for(const path of ["/next/threads/thread-1","/next/settings/providers?tab=native","/next/assets/","/next/assets/gone-0000aaaa.js"]){
      const page=await get(port,path);
      assert.equal(page.status,200,path);assert.equal(page.text,NEXT_PAGE,path);
      // A missing asset gets the page, which must not be kept as if it were the asset.
      assert.equal(page.headers["cache-control"],"no-cache",path);
    }
  });

  await t.test("the classic UI is still served at / from its own folder, also for an address that only starts with next",async()=>{
    for(const path of ["/","/index.html","/threads/thread-1","/nextstep","/next-steps/1"]){
      const page=await get(port,path);
      assert.equal(page.status,200,path);assert.equal(page.text,CLASSIC_PAGE,path);
    }
    const asset=await get(port,"/assets/index-Cl4ss1c0.js");
    assert.equal(asset.headers["cache-control"],"public, max-age=31536000, immutable");assert.equal(asset.text,"console.log('classic')");
    // The new UI's files are its own: at / its asset is an address the classic has no file for.
    assert.equal((await get(port,"/assets/index-N3wU1x00.js")).text,CLASSIC_PAGE);
  });

  await t.test("fonts and WebAssembly are sent with their own types, from either UI's folder",async()=>{
    for(const [name,type,bytes] of TYPED_FILES)for(const path of ["/next/assets/"+name,"/assets/"+name]){
      const answer=await get(port,path);
      assert.equal(answer.status,200,path);assert.equal(answer.type,type,path);assert.deepEqual(answer.body,bytes,path);
      assert.equal(answer.headers["cache-control"],"public, max-age=31536000, immutable",path);
    }
  });

  await t.test("an address that tries to leave the new UI's folder never reaches a file outside it",async()=>{
    // Raw addresses with '..', encoded or not, with backslashes and with dot names Windows might read otherwise. One the server's URL
    // parser resolves out of /next/ (as a browser would before sending it) is the classic UI's; any other is the new UI's to answer.
    for(const path of ["/next/../secret.txt","/next/../ui-next/secret.txt","/next/..%2fsecret.txt","/next/..%2f..%2fsecret.txt","/next/%2e%2e/secret.txt",
      "/next/%2e%2e%2fsecret.txt","/next/..%5csecret.txt","/next/..\\secret.txt","/next/..\\..\\secret.txt","/next/assets/../../secret.txt",
      "/next/assets/..%2f..%2fsecret.txt","/next//../secret.txt","/next/..../secret.txt","/next/.../secret.txt","/next/..;/secret.txt"]){
      const answer=await get(port,path);
      assert.ok(!answer.text.includes(SECRET),path+" answered a file outside the new UI's folder");
      const parsed=new URL(path,"http://127.0.0.1").pathname;
      if(parsed==="/next"||parsed.startsWith("/next/")){
        assert.ok(answer.status===200?answer.text===NEXT_PAGE:[403,404].includes(answer.status),path+" answered "+answer.status+": "+answer.text.slice(0,80));
      }else assert.equal(answer.text,CLASSIC_PAGE,path);
    }
  });
});

test("until the new UI is built, /next/ answers 404 with a short plain page, never the classic UI's index.html",{timeout:60_000},async t=>{
  const notBuilt=async(port,label)=>{
    for(const path of ["/next","/next/","/next/index.html","/next/threads/thread-1","/next/assets/index-N3wU1x00.js"]){
      const answer=await get(port,path);
      assert.equal(answer.status,404,label+" "+path);assert.match(answer.type,/^text\/plain/,label+" "+path);
      assert.match(answer.text,/new UI is not built/i,label+" "+path);assert.ok(answer.text.length<200,label+" "+path+" is short");
      assert.notEqual(answer.text,CLASSIC_PAGE,label+" "+path);
    }
    // The classic UI is served as before.
    assert.equal((await get(port,"/")).text,CLASSIC_PAGE,label);assert.equal((await get(port,"/threads/thread-1")).text,CLASSIC_PAGE,label);
  };

  await t.test("a folder that is not there",async t=>{
    const {home,classic}=await uiHome("trebell-next-ui-missing-");
    await notBuilt(await startServer(t,home,{TREBELL_UI_DIST:classic,TREBELL_UI_NEXT_DIST:join(home,"ui-next","not-built")}),"missing folder");
  });

  await t.test("a folder with no index.html, as an unfinished build leaves it",async t=>{
    const {home,classic}=await uiHome("trebell-next-ui-empty-");
    const empty=join(home,"ui-next","empty");await mkdir(empty,{recursive:true});
    await notBuilt(await startServer(t,home,{TREBELL_UI_DIST:classic,TREBELL_UI_NEXT_DIST:empty}),"empty folder");
  });

  await t.test("with no TREBELL_UI_NEXT_DIST the folder is ui-next/dist in the package",async t=>{
    const {home,classic}=await uiHome("trebell-next-ui-default-");
    const port=await startServer(t,home,{TREBELL_UI_DIST:classic,TREBELL_UI_NEXT_DIST:""});
    const built=join(repoRoot,"ui-next","dist","index.html");
    if(existsSync(built)){
      const page=await get(port,"/next/");
      assert.equal(page.status,200);assert.equal(page.text,readFileSync(built,"utf8"));
    }else await notBuilt(port,"default folder");
  });
});
