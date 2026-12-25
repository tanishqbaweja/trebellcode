// Which requests the GUI server answers. It listens on 127.0.0.1, yet a page on any site that is open in the person's browser while
// Trebell Code runs can still reach it: a browser lets a page open a WebSocket to any address, and send a form or a fetch whose body
// is text/plain anywhere without asking first (the page only cannot read the answer), so such a page could drive the agent, a
// terminal or a route that runs a command. A page on a site whose name was made to resolve to 127.0.0.1 (DNS rebinding) can read the
// answers as well. The browser names the page's site in Origin and the name the page asked for in Host, and no page can change
// either. So a request addressed to a name other than this computer's is refused, and so is a socket or a request that can change
// something when it comes from a page that is not Trebell Code's own. A browser names the page on every such socket and request, so
// one without Origin comes from a program (Trebell's own processes, its tests and scripts), and is answered as before. So is an API
// read, unless the browser says a page on another site or port made it (READS below).

// The pages of Trebell's own UI dev servers: the classic UI's (npm run ui:dev; ui/vite.config.mjs: 127.0.0.1, port 5173) and the new
// UI's (ui-next's dev server: 127.0.0.1, port 5174). Each stops rather than take another port. Their pages post to this server through
// their dev server's /api proxy, which rewrites Host but not Origin, and open the agent and Codex sockets on this server, directly or
// through that proxy. 5173 and 5174 are also where most other web projects run their dev servers, whose pages could then use this
// server too, so only a server started beside the dev servers is given them (uiDevServerOrigins): never the one run from the source on
// its own (npm run gui:server, npm run gui), nor the desktop app's, which has no dev server of its own.
const CLASSIC_UI_DEV_ORIGINS=["http://127.0.0.1:5173","http://localhost:5173"];
export const UI_NEXT_DEV_ORIGINS=Object.freeze(["http://127.0.0.1:5174","http://localhost:5174"]);
export const UI_DEV_ORIGINS=Object.freeze([...CLASSIC_UI_DEV_ORIGINS,...UI_NEXT_DEV_ORIGINS]);

// The UI dev servers' page origins for a server started from the source, which takes them as its own only while a dev server is in
// use: the dev workflow says so with TREBELL_UI_DEV_SERVER=1 (npm run gui:server:dev sets it), and the one opt-in covers both UIs'
// dev servers. Spaces around the 1 count for nothing, as cmd's `set NAME=1 && ...` keeps the one before the &&.
export function uiDevServerOrigins(env=process.env){
  return String(env?.TREBELL_UI_DEV_SERVER??"").trim()==="1"?[...UI_DEV_ORIGINS]:[];
}

// A read changes nothing, yet some run a program in the folder their address names: git for /api/git/info and the context's git reads
// (git status runs the command the folder's own core.fsmonitor names), gh for the pull request reads, and the folder's own Pyright or
// TypeScript for the context's diagnostics and language reads; others start the Codex catalog, a harness's check or the release check.
// A page on another site that knows the path of a folder someone else made, such as an unpacked download, could so have that folder's
// own code run, without seeing what it found. A browser sends no Origin with the read for a picture, a script, a frame or a link,
// whichever page asks for it, but it names where that page is in Sec-Fetch-Site, which no page can change: cross-site, same-site
// (another port of the same name), same-origin, or none (an address typed or bookmarked, or one a program opened). So an API request
// from a page on another site or port is refused whatever its method, unless its Origin is one of Trebell's own pages. A request
// without Sec-Fetch-Site comes from a program or an older browser, and its read is answered: every API answer is for Trebell's own
// pages alone (Cross-Origin-Resource-Policy, gui-server.mjs), so such a browser still keeps it from another site's page. An address
// outside the API only shows the app, so a link to it from any site still opens it.
const READS=new Set(["GET","HEAD","OPTIONS"]);
const ANOTHER_PAGE=new Set(["cross-site","same-site"]);
const OWN_NAMES=["127.0.0.1","localhost","[::1]"];

// The host name in a Host header or a listen address, lower-cased, with an IPv6 address in brackets, or null when it holds none.
function hostName(value){
  const text=String(value??"").trim();if(!text)return null;
  try{return new URL("http://"+(text.includes(":")&&!text.startsWith("[")&&text.split(":").length>2?`[${text}]`:text)).hostname||null}catch{return null}
}
export const loopbackName=name=>name==="localhost"||name==="[::1]"||/^127(?:\.\d{1,3}){3}$/.test(String(name||""));
// A header value as a refusal repeats it: printable ASCII only, and not too long to read.
const shown=value=>String(value).replace(/[^\x20-\x7e]/g,"?").slice(0,200);
const firstValue=value=>String(value??"").split(",")[0].trim();
// Whether Sec-Fetch-Site says the request comes from a page on another site or port. A browser sends one value; a list, which only a
// program could send, counts when any value in it does.
const fromAnotherPage=value=>String(value??"").split(",").some(item=>ANOTHER_PAGE.has(item.trim().toLowerCase()));
// Whether the request is for the API, its address read as the server's routes read it (gui-server.mjs). One that cannot be read counts.
function apiAddress(url){try{return new URL(String(url??"/"),"http://127.0.0.1").pathname.startsWith("/api/")}catch{return true}}
const notOwnPage=origin=>`Trebell Code accepts requests only from its own pages, not from ${origin===undefined?"a page on another site or port":origin==="null"?"a page with no origin":shown(origin)}.`;

// host: the address the server listens on. port: its port, or a function that answers it once it listens. devOrigins: the UI dev
// servers' page origins, for a server started beside them (uiDevServerOrigins). publicServer: TREBELL_GUI_PUBLIC=1, the server
// reached through a proxy under names it cannot know.
export function createLocalRequestGuard({host="127.0.0.1",port,devOrigins=[],publicServer=false}={}){
  const listening=hostName(host);
  // On a loopback address the server is this computer's alone, and every name a page of Trebell's own asks for is a loopback one. On
  // another address (TREBELL_GUI_HOST) or behind a proxy it is reached under names the person gave it, which it cannot know, so Host
  // is not checked there, as the person chose to serve it beyond this computer.
  const checkHost=!publicServer&&loopbackName(listening);
  const names=[...new Set([...OWN_NAMES,...(loopbackName(listening)?[listening]:[])])];
  const dev=new Set([...devOrigins].map(origin=>{try{return new URL(origin).origin}catch{return null}}).filter(Boolean));
  let ownFor=null,own=new Set();
  const ownOrigins=()=>{
    const value=Number(typeof port==="function"?port():port);
    if(value!==ownFor){ownFor=value;own=new Set(Number.isInteger(value)&&value>0&&value<65536?names.map(name=>new URL(`http://${name}:${value}`).origin):[])}
    return own;
  };
  // Whether a page of this origin is Trebell's own: its pages on this computer at the server's port, the UI dev server's page when
  // given, and the page the request's own address serves (the server under another address or behind a proxy, whose page sends its
  // requests to the name it was loaded from; for a public server that name is the proxy's X-Forwarded-Host).
  function ownPage(origin,req){
    let page;try{page=new URL(origin)}catch{return false}
    if(page.protocol!=="http:"&&page.protocol!=="https:")return false;
    if(ownOrigins().has(page.origin)||dev.has(page.origin))return true;
    const addressed=publicServer&&req.headers?.["x-forwarded-host"]?firstValue(req.headers["x-forwarded-host"]):req.headers?.host;
    if(!addressed)return false;
    try{return new URL(page.protocol+"//"+addressed).host===page.host}catch{return false}
  }
  return {
    // Why the request is refused, as a short sentence for its 403 answer, or null when it is answered. upgrade: a socket's handshake,
    // which is a GET that the page's script opens and uses, so its Origin is checked as a change's is.
    refusal(req,{upgrade=false}={}){
      const headers=req?.headers||{};
      // Every browser sends Host, so a request without one comes from a program.
      if(checkHost&&headers.host!==undefined&&!loopbackName(hostName(headers.host)))return `Trebell Code answers only requests addressed to 127.0.0.1 or localhost, not to ${shown(headers.host)}.`;
      const origin=headers.origin;
      // An API request the browser says a page on another site or port made, a read without Origin among them, is answered only
      // when that page is Trebell's own: its page on another of this computer's names, or a UI dev server's where given.
      if(fromAnotherPage(headers["sec-fetch-site"])&&apiAddress(req?.url)&&(origin===undefined||!ownPage(String(origin),req)))return notOwnPage(origin);
      if(!upgrade&&READS.has(String(req?.method||"").toUpperCase()))return null;
      if(origin===undefined||ownPage(String(origin),req))return null;
      return notOwnPage(origin);
    },
  };
}

// The refusal of a request, in a few plain words that no browser reads as a page.
export function refuseRequest(res,reason){
  const body=Buffer.from(reason);
  res.writeHead(403,{"content-type":"text/plain; charset=utf-8","content-length":String(body.length),"cache-control":"no-store","x-content-type-options":"nosniff"});
  res.end(body);
}

// The refusal of a socket's handshake, written on the connection the server handed over, which is then closed. An error on it (the
// page gone) is the page's affair, not the server's.
export function refuseUpgrade(socket,reason){
  const body=Buffer.from(reason);
  socket.on("error",()=>{});
  socket.once("finish",()=>socket.destroy());
  socket.end(Buffer.concat([Buffer.from(`HTTP/1.1 403 Forbidden\r\nConnection: close\r\nContent-Type: text/plain; charset=utf-8\r\nContent-Length: ${body.length}\r\nCache-Control: no-store\r\nX-Content-Type-Options: nosniff\r\n\r\n`),body]));
}
