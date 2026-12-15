// What the agent relay sends a window during one scripted turn, recorded for the relay's golden files (tests/goldens/relay/, checked by
// tests/relay-goldens.test.mjs): every frame the window receives, in order, and the answers to the reads a classic window makes of the
// finished thread. Later work changes what new windows receive, and a classic window must keep receiving exactly what these hold.
// The relay runs for real, with a clock and ids of the recording's own (its now and newId options), under node:test's mock timers: its
// 50 ms batches of a Native draft and its other timers fire only where a script ticks, so two runs of one script send the same frames.
// Each script moves the clock between the events of its turn, a number of milliseconds of its own each time, so every stamp of a moment
// in the turn (a tool's start and end, the reply's end, the turn's) reads that moment and a stamp taken at the wrong one changes the
// golden. The window opens as a classic window does, with its handshake, which the golden keeps too.
// normaliseRelayRecord then puts placeholders in place of what still differs from run to run: the run's folder, and the ids and times
// the thread store, the harness sessions and their fakes make with randomUUID and clocks of their own.
import assert from "node:assert/strict";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { WebSocket } from "ws";
import { attachAgentRelay } from "../../src/agent-relay.mjs";
import { HELLO_FEATURES, PROTOCOL_VERSION } from "../../src/ui-protocol/hello.mjs";

// A recording's clock is reckoned from 2030-01-01, so no run reads the real time and a stamp in a golden reads as the recording's own.
// It starts 10 ms before a whole second, so each turn starts in one second and ends in the next: the stamps in whole seconds (a turn's
// startedAt and completedAt, a thread's createdAt and updatedAt) differ as the ones in milliseconds do.
export const GOLDEN_EPOCH_MS=Date.UTC(2030,0,1),GOLDEN_START_MS=GOLDEN_EPOCH_MS+990;
const GOLDEN_EPOCH_S=GOLDEN_EPOCH_MS/1000,DAY_MS=86_400_000;
export const GOLDENS_URL=new URL("../goldens/relay/",import.meta.url);
// The recorder's own waits run on real timers, taken here before a test mocks them. A recording ends once no frame has come for
// QUIET_MS; each script waits for the frames it expects first, so this only catches what a turn sends after its last one.
const realSetTimeout=globalThis.setTimeout,realClearTimeout=globalThis.clearTimeout;
const QUIET_MS=100,FRAME_WAIT_MS=20_000;

// The ids the relay makes during a recording: counted, in the shape of randomUUID's, so code that reads an id's shape takes them as it
// takes real ones.
export function countingIds(){let count=0;return ()=>"00000000-0000-4000-8000-"+String(++count).padStart(12,"0")}

// The handshake a classic window opens its socket with (ui/src/rpc.js's connect): initialize, with the client's name and what it
// takes, and once that is answered the initialized notification. The client's version is the server's, as the app's bootstrap gives it.
const GOLDEN_VERSION="golden";
export const CLASSIC_INITIALIZE={
  clientInfo:{name:"trebell-code",title:"Trebell Code",version:GOLDEN_VERSION},
  capabilities:{experimentalApi:true,mcpServerOpenaiFormElicitation:true,extensions:{"openai/form":{},"openai/elicitation":{form:{}}}},
};
// A window of the new UI opens with the classic's initialize under its own client name, then its hello (WIRE-HELLO-01), which accepts
// every feature of version 1 and names no request it answers, as ui-next/src/socket/connection.ts opens it.
const NEXT_INITIALIZE={...CLASSIC_INITIALIZE,clientInfo:{...CLASSIC_INITIALIZE.clientInfo,name:"trebell-code-next"}};
export const NEXT_HELLO={protocol:PROTOCOL_VERSION,accepts:[...HELLO_FEATURES],answers:[]};

// The reads a classic window makes of a thread, with the parameters it sends them with (ui/src/App.jsx, thread-history-paging.js,
// thread-actions.js), and the full read a window without paging makes.
export function classicReads(threadId,searchTerm){
  return [
    ["thread/read",{threadId,includeTurns:false}],
    ["thread/read",{threadId}],
    ["thread/turns/list",{threadId,limit:20,sortDirection:"desc",itemsView:"full"}],
    ["thread/turns/list",{threadId,limit:1,sortDirection:"desc",itemsView:"notLoaded"}],
    ["thread/items/list",{threadId,limit:150,sortDirection:"desc"}],
    ["thread/items/list",{threadId,sortDirection:"asc"}],
    ["thread/resume",{threadId,excludeTurns:true}],
    ["thread/resume",{threadId,excludeTurns:false}],
    ["thread/searchOccurrences",{threadId,searchTerm,limit:50}],
  ];
}

// A window on the relay. It records every frame the relay sends it, in order, the answers to its requests (request) among them, but
// not the answers to its reads of the finished thread (read), which a recording keeps apart; sent keeps its requests and its
// notifications (notify). waitFor(match) gives the first frame that matches, whether it came already or comes later.
async function openWindow(url){
  const ws=new WebSocket(url);await new Promise((resolve,reject)=>{ws.once("open",resolve);ws.once("error",reject)});
  const sent=[],frames=[],answers=new Map(),waiters=[];let nextId=0,received=0;
  ws.on("message",raw=>{
    const message=JSON.parse(String(raw)),answer=message.id!=null&&!message.method?answers.get(message.id):null;received++;
    if(answer){answers.delete(message.id);if(answer.recorded)frames.push(message);answer.resolve(message)}else frames.push(message);
    for(const waiter of [...waiters])if(waiter.match(message)){waiters.splice(waiters.indexOf(waiter),1);waiter.resolve(message)}
  });
  const send=(method,params,recorded)=>new Promise(resolve=>{
    const id=++nextId;answers.set(id,{recorded,resolve});if(recorded)sent.push({id,method,params});ws.send(JSON.stringify({id,method,params}));
  });
  return {
    sent,frames,
    async request(method,params){const message=await send(method,params,true);if(message.error)throw new Error(`${method}: ${message.error.message}`);return message.result},
    read:(method,params)=>send(method,params,false),
    notify(method,params){sent.push({method,params});ws.send(JSON.stringify({method,params}))},
    waitFor(match){
      const found=frames.find(match);if(found)return Promise.resolve(found);
      return new Promise((resolve,reject)=>{
        const waiter={match,resolve:value=>{realClearTimeout(timer);resolve(value)}};
        const timer=realSetTimeout(()=>{waiters.splice(waiters.indexOf(waiter),1);reject(new Error("No such frame came; the window received: "+frames.map(frame=>frame.method||`answer ${frame.id}`).join(", ")))},FRAME_WAIT_MS);
        waiters.push(waiter);
      });
    },
    async quiet(){for(let seen=-1;seen!==received;){seen=received;await new Promise(resolve=>realSetTimeout(resolve,QUIET_MS))}},
    close(){try{ws.close()}catch{}},
  };
}

// Records one scripted turn on the real relay. open({root}) sets the harness up in the run's folder and gives the relay's options for
// it (relayOptions: its runtime manager, stores and fake) and close(); play({window,tick,...}) starts the thread and its turn through
// the window, waits for the frames that end it and gives the thread's id. tick(ms) moves the mock timers and the clock on; a script
// ticks only where what the relay does next waits on it (a frame it waited for, a call of its fake), so each tick falls between the
// same two events in every run. searchTerm is a word the turn wrote, for thread/searchOccurrences.
// nextWindow: a window of the new UI opens too, after the classic window and before the turn, and says hello (NEXT_HELLO, or nextHello).
// The recording then holds what it got, apart (next): its hello's answer, the frames the relay sent it, and its own answers to the classic
// window's reads, made once the classic window's recording is done, so the classic window's recording is the same with it as without it.
export async function recordRelayTurn(t,{open,play,searchTerm},{nextWindow=false,nextHello=NEXT_HELLO}={}){
  const root=await mkdtemp(join(tmpdir(),"trebell-relay-golden-"));
  t.mock.timers.enable({apis:["setTimeout","setInterval","Date"],now:GOLDEN_START_MS});
  const tick=ms=>t.mock.timers.tick(ms);
  let scenario=null,server=null,relay=null,window=null,next=null;
  try{
    scenario=await open({root});
    // The relay's clock is the mock's, so its stamps and the thread store's read one time.
    server=createServer((_request,response)=>{response.writeHead(404);response.end()});
    relay=attachAgentRelay(server,{terminals:{},version:GOLDEN_VERSION,...scenario.relayOptions,now:()=>Date.now(),newId:countingIds()});
    await new Promise((resolve,reject)=>server.listen(0,"127.0.0.1",resolve).once("error",reject));
    const url=`ws://127.0.0.1:${server.address().port}/api/agent/ws`;
    window=await openWindow(url);
    await window.request("initialize",CLASSIC_INITIALIZE);window.notify("initialized",{});
    let hello=null;
    if(nextWindow){next=await openWindow(url);await next.read("initialize",NEXT_INITIALIZE);hello=await next.read("trebell/hello",nextHello);next.notify("initialized",{})}
    const threadId=await play({...scenario,window,tick});
    await window.quiet();
    const frames=window.frames.splice(0),reads=[];
    for(const [method,params] of classicReads(threadId,searchTerm)){const {id:_id,...answer}=await window.read(method,params);reads.push({method,params,...answer})}
    await window.quiet();
    const record={root,sent:window.sent.slice(),frames,reads,framesWhileReading:window.frames.splice(0)};
    if(next){
      const nextFrames=next.frames.splice(0),nextReads=[];
      for(const [method,params] of classicReads(threadId,searchTerm)){const {id:_id,...answer}=await next.read(method,params);nextReads.push({method,params,...answer})}
      record.next={hello,frames:nextFrames,reads:nextReads};
    }
    return record;
  }finally{
    // The relay and the harness close on real timers: their waits for a session's end would never fire on mocked ones.
    t.mock.timers.reset();
    next?.close();
    window?.close();
    await relay?.close().catch(()=>{});
    if(server)await new Promise(resolve=>server.close(()=>resolve()));
    await scenario?.close?.();
    await rm(root,{recursive:true,force:true,maxRetries:8,retryDelay:100});
  }
}

const UUID=/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi;
// OpenCode's own ids (a message's, a part's, a session's): a prefix, twelve hex digits of time and a count, and fourteen random
// base62 characters (opencode-agent-session.mjs's openCodeMessageId).
const OPENCODE_ID=/\b[a-z]{2,4}_[0-9a-f]{12}[0-9A-Za-z]{14}\b/g;
// The relay's paging and search cursors: their kind and version, then base64url text that holds the ids they point at.
const CURSOR=/\b(agent-[a-z-]+-v\d+):([A-Za-z0-9_-]+)/g;
// A path under the run's folder once the folder is <root>: the separators and names after it, a name ending at a space, a quote or a
// character no file name holds. A separator is / or one or more backslashes (two in a JSON text's escaped form).
const UNDER_ROOT=/<root>((?:(?:\\+|\/)[^\\/\s"'`<>|*?:]+)+)/g;
// Keys that name a moment: a number under one that is not on the recording's clock came from a real clock.
const TIME_KEY=/(?:^at|At|AtMs|Time|time|Timestamp|timestamp)$/;
// The ways a folder is written in what the relay sends: as a file URL, inside a JSON text (a tool's result as the model reads it), as
// the system writes it and with forward slashes. The longer forms go first, so none is left half replaced.
function folderForms(folder,name){
  const forms=[[pathToFileURL(folder).href,`file:///${name}`],[JSON.stringify(folder).slice(1,-1),name],[folder,name],[folder.replaceAll("\\","/"),name]];
  return forms.filter(([form],index)=>forms.findIndex(([other])=>other===form)===index).sort(([one],[other])=>other.length-one.length);
}

// A recording with placeholders in place of what differs from run to run, so two recordings of one script compare byte for byte:
// every id in randomUUID's shape (the relay's own, which count, and those the thread store and the sessions make) and every id of
// OpenCode's becomes <id:N>, numbered in the order they first appear; a cursor shows the text it encodes, with those placeholders
// (agent-turn-v1:base64url(<id:3>)); the run's folder becomes <root> and a port of this machine <port>; a time on the recording's
// clock becomes its distance from 2030-01-01 (<clock+1005ms>, <clock+1s>), and a time from a real clock <time>. A path under the run's
// folder is written with / after <root>, whatever the separator of the system or a JSON text's escaped one (<root>/repo/session.js),
// so a golden recorded on Windows holds on macOS and Linux too.
export function normaliseRelayRecord(record){
  const ids=new Map(),folders=folderForms(record.root,"<root>");
  const id=raw=>{const key=raw.toLowerCase();if(!ids.has(key))ids.set(key,`<id:${ids.size+1}>`);return ids.get(key)};
  // A cursor is rewritten only when its text encodes back to it, so one in another encoding stays as it came and fails the comparison.
  const cursor=(whole,kind,payload)=>{const decoded=Buffer.from(payload,"base64url").toString("utf8");return Buffer.from(decoded,"utf8").toString("base64url")===payload?`${kind}:base64url(${text(decoded)})`:whole};
  const text=value=>{
    let next=value;for(const [form,name] of folders)next=next.split(form).join(name);
    next=next.replace(UNDER_ROOT,(_path,rest)=>"<root>"+rest.replace(/\\+/g,"/"));
    return next.replace(CURSOR,cursor).replace(UUID,id).replace(OPENCODE_ID,id).replace(/\b(127\.0\.0\.1|localhost):\d+/g,"$1:<port>");
  };
  const time=(key,value)=>{
    if(value>=GOLDEN_EPOCH_MS&&value<GOLDEN_EPOCH_MS+DAY_MS)return `<clock+${value-GOLDEN_EPOCH_MS}ms>`;
    if(value>=GOLDEN_EPOCH_S&&value<GOLDEN_EPOCH_S+DAY_MS/1000)return `<clock+${value-GOLDEN_EPOCH_S}s>`;
    return TIME_KEY.test(key)&&value>=1e9?"<time>":value;
  };
  const walk=(value,key="")=>{
    if(typeof value==="string")return text(value);
    if(typeof value==="number")return time(key,value);
    if(Array.isArray(value))return value.map(item=>walk(item,key));
    if(value&&typeof value==="object")return Object.fromEntries(Object.entries(value).map(([name,item])=>[text(name),walk(item,name)]));
    return value;
  };
  return walk({sent:record.sent,frames:record.frames,reads:record.reads,framesWhileReading:record.framesWhileReading});
}

// Compares a recording with its golden (tests/goldens/relay/<name>.json) byte for byte, after a comparison of their values that shows
// where they differ. With UPDATE_GOLDENS=1 the recording becomes the golden instead: run it so only on code whose protocol is meant
// to change, and read the goldens' diff before committing it.
export async function assertMatchesGolden(name,record){
  const text=JSON.stringify(normaliseRelayRecord(record),null,2)+"\n",file=new URL(name+".json",GOLDENS_URL);
  if(process.env.UPDATE_GOLDENS==="1"){await mkdir(GOLDENS_URL,{recursive:true});await writeFile(file,text,"utf8");return}
  const golden=await readFile(file,"utf8");
  assert.deepEqual(JSON.parse(text),JSON.parse(golden),`what the relay sent differs from tests/goldens/relay/${name}.json`);
  assert.equal(text,golden,`tests/goldens/relay/${name}.json differs from the recording in its bytes`);
}
