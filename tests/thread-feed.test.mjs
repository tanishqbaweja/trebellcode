// The thread feed (docs/ui-spec/15-wire.md WIRE-FEED-01 to WIRE-FEED-04; src/thread-feed.mjs) on the real thread store and state store, in
// a home of the test's own: one record per stored thread of every harness, the relay's of each harness it runs and Codex's from the
// catalog, newest activity first, page by page; each record's fields by the classic's rules; the unseen marks against the seen times and
// the feed's baseline, which are kept apart from the threads' meta records; and the changed frames, whole records with the feed's next
// seq, at most one every 100 ms, sent only when a record says something new. The relay's own part (its windows, its turns and requests)
// is tests/thread-feed-relay.test.mjs's.
import test from "node:test";
import assert from "node:assert/strict";
import { mkdir, mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { AgentThreadStore } from "../src/agent-thread-store.mjs";
import { createCodexFeedStatus } from "../src/codex-feed-status.mjs";
import { FEED_FRAME_MS, createThreadFeed, feedPullRequests, feedSection } from "../src/thread-feed.mjs";
import { ThreadFeedMarks } from "../src/thread-feed-marks.mjs";
import { TrebellStateStore } from "../src/trebell-state.mjs";
import { frameIssues } from "../src/ui-protocol/index.mjs";

// The stored threads' activity, in whole seconds as the store keeps it: an hour before the test runs, so a store write made now (a rename,
// a turn) is later than all of it.
const BASE_S=Math.floor(Date.now()/1000)-3600;
const tick=()=>new Promise(resolve=>setImmediate(resolve));
async function until(check,what,ms=5_000){const end=Date.now()+ms;while(!check()){if(Date.now()>end)throw new Error("Still waiting for "+what);await new Promise(resolve=>setTimeout(resolve,5))}}
const byId=answer=>Object.fromEntries(answer.threads.map(record=>[record.id,record]));

// The feed on a store and a state of a home of its own, with a clock of the test's own (clock.ms), the frames it sends (frames), and the
// relay's part played by the test: each relay thread's run (runs, else working while its turn runs) and what of it waits on the person
// (pendings); watch.on says whether a window takes the feed. json: the state store as it runs without node:sqlite, its meta records in
// ui-state.json. codex(clock): what the server saw of Codex's threads.
async function feedOn(t,{json=false,codex=null}={}){
  const root=await mkdtemp(join(tmpdir(),"trebell-thread-feed-")),repo=join(root,"repo"),home=join(root,"home");await mkdir(repo,{recursive:true});
  const env={...process.env,TREBELL_HOME:home},state=new TrebellStateStore(env);
  if(json){state.collections.close();state.collections=null}
  const threadStore=new AgentThreadStore(env,{keepConnection:true});
  const clock={ms:Date.now()},frames=[],runs=new Map(),pendings=new Map(),watch={on:true},codexThreads=codex?codex(clock):null;
  const feed=createThreadFeed({
    threads:threadStore,state,marks:new ThreadFeedMarks(threadStore.path),codex:codexThreads,now:()=>clock.ms,watched:()=>watch.on,send:params=>frames.push(params),
    run:thread=>runs.get(thread.id)||(thread.status==="active"?"working":"idle"),pending:threadId=>pendings.get(threadId)||null,
  });
  t.after(async()=>{feed.close();threadStore.close();state.close();await rm(root,{recursive:true,force:true,maxRetries:8,retryDelay:100})});
  return {root,repo,home,state,threadStore,feed,clock,frames,runs,pendings,watch,codex:codexThreads};
}
// A thread of a harness the relay runs, as the relay stores one, last active at activeS (seconds).
function relayThread(threadStore,{runtime="native",cwd,name=null,preview=null,activeS=BASE_S,providerMeta={},...patch}){
  const thread=threadStore.create({runtime,cwd,name,preview,providerMeta:{runtimeInstanceId:`${runtime}-default`,environmentId:null,...providerMeta}});
  return threadStore.update(thread.id,{runtimeInstanceId:`${runtime}-default`,...patch,updatedAt:activeS},{touch:false});
}
// A Codex thread as the catalog keeps it: its meta record, with the copy of the thread as Codex listed it (threadSnapshot).
function codexThread(state,id,{name=null,preview=null,cwd,activeS=BASE_S,section=null,...meta}){
  state.updateThreadMeta(id,{runtime:"codex",runtimeInstanceId:"codex-default",cwd,environmentId:null,threadSnapshot:{id,name,preview,cwd,model:"gpt-5.6",updatedAt:activeS,createdAt:activeS,status:{type:"notLoaded"},section,runtime:"codex"},...meta});
  return id;
}
// A turn of the thread that ended as status says at endMs, as the relay's turn end stores one: its start in milliseconds, its duration and
// its end in whole seconds. error: a failed turn's.
function endedTurn(threadStore,threadId,{status="completed",endMs,error=null}){
  const turn=threadStore.addTurn(threadId,{inputText:"Run the parser's tests",startedAtMs:endMs-4000});
  threadStore.finishTurn(threadId,turn.id,{status,error});
  threadStore.updateTurn(threadId,turn.id,{completedAt:Math.floor(endMs/1000),durationMs:4000});
  return turn.id;
}
const secondOf=ms=>Math.floor(ms/1000)*1000;

test("WIRE-FEED-03 a: a thread's section by the classic's rule: no section is General for a General chat and Active otherwise, Pinned, Snoozed and Settled are their own, and any other is named",()=>{
  assert.deepEqual(feedSection(null,true),{kind:"general",name:null});
  assert.deepEqual(feedSection(null,false),{kind:"active",name:null});
  assert.deepEqual(feedSection("  ",false),{kind:"active",name:null});
  assert.deepEqual(feedSection("Pinned",true),{kind:"pinned",name:null});
  assert.deepEqual(feedSection("Snoozed",false),{kind:"snoozed",name:null});
  assert.deepEqual(feedSection("Settled",false),{kind:"settled",name:null});
  assert.deepEqual(feedSection("Release",false),{kind:"named",name:"Release"});
});

test("a thread's pull requests are the ones linked to it, else its branch's, each once, with GitHub's state in the contract's words",()=>{
  const url=number=>`https://github.com/acme/parser/pull/${number}`;
  const linked={number:42,url:url(42),state:"OPEN"},synced={identity:{number:43},url:url(43),state:"OPEN",snapshot:{state:"MERGED",url:url(43)}};
  assert.deepEqual(feedPullRequests({linkedPullRequests:[linked,synced,linked],branchPullRequest:{number:7,url:url(7),state:"CLOSED"}}),
    [{number:42,url:url(42),state:"open"},{number:43,url:url(43),state:"merged"}],"the linked ones, once each, the branch's left out");
  assert.deepEqual(feedPullRequests({attachments:[{attachmentType:"file",payload:{number:5,url:url(5)}},{attachmentType:"pull_request",payload:linked}]}),[{number:42,url:url(42),state:"open"}]);
  assert.deepEqual(feedPullRequests({branchPullRequest:{number:7,url:url(7),state:"CLOSED"}}),[{number:7,url:url(7),state:"closed"}]);
  assert.deepEqual(feedPullRequests({linkedPullRequests:[{number:9,url:url(9)}]}),[{number:9,url:url(9),state:"unknown"}],"one not synced yet");
  assert.deepEqual(feedPullRequests({linkedPullRequests:[{number:0,url:url(0)},{number:9},{url:url(10)}]}),[],"one with no number or no address is no chip");
  assert.deepEqual(feedPullRequests({}),[]);
});

test("WIRE-FEED-01 a, WIRE-FEED-03: the feed lists the stored threads of every harness, the relay's and Codex's, each with its harness, title, project, section, snooze, parent and pull requests, and leaves out archived, deleted and one-shot threads",async t=>{
  const {repo,root,state,threadStore,feed}=await feedOn(t),general=join(root,"general");
  const native=relayThread(threadStore,{cwd:repo,name:"Fix the parser's offsets",activeS:BASE_S+10});
  state.updateThreadMeta(native.id,{runtime:"native",cwd:repo,projectless:false,linkedPullRequests:[{number:42,url:"https://github.com/acme/parser/pull/42",state:"OPEN"}]});
  const claude=relayThread(threadStore,{runtime:"claude",cwd:general,preview:"Plan the move",activeS:BASE_S+9});
  state.updateThreadMeta(claude.id,{runtime:"claude",cwd:general,projectless:true});
  const release=relayThread(threadStore,{runtime:"opencode",cwd:repo,name:"Release notes",section:{id:"Release",name:"Release"},activeS:BASE_S+8});
  const pinned=relayThread(threadStore,{cwd:repo,name:"Pinned work",section:{id:"Pinned",name:"Pinned"},activeS:BASE_S+7});
  const wakes=Date.UTC(2031,0,6,9);
  const snoozed=relayThread(threadStore,{cwd:repo,name:"Later",section:{id:"Snoozed",name:"Snoozed"},activeS:BASE_S+6});state.updateThreadMeta(snoozed.id,{snoozedUntil:wakes});
  const settled=relayThread(threadStore,{cwd:repo,name:"Done",section:{id:"Settled",name:"Settled"},activeS:BASE_S+5});
  // A delegate names its parent on its stored thread; a Codex sub-agent in its meta record.
  const child=relayThread(threadStore,{cwd:repo,name:"Read the tests",parentThreadId:native.id,activeS:BASE_S+4});
  const codex=codexThread(state,"codex-port",{preview:"Port the tests",cwd:repo,activeS:BASE_S+3,branchPullRequest:{number:7,url:"https://github.com/acme/parser/pull/7",state:"MERGED"}});
  const codexChild=codexThread(state,"codex-port-check",{preview:"Check the port",cwd:repo,activeS:BASE_S+2,parentThreadId:codex,section:{id:"sec-9",name:"Release"}});
  // Left out: an archived thread, a one-shot thread that wrote Git text, Codex's ephemeral and deleted threads, and the catalog entry of a
  // harness the relay runs whose thread the relay no longer holds.
  const archived=relayThread(threadStore,{cwd:repo,name:"Old work",archived:true,activeS:BASE_S+1});
  relayThread(threadStore,{cwd:repo,name:"Commit text",providerMeta:{threadSource:"trebell-git-text"},activeS:BASE_S+20});
  codexThread(state,"codex-git-text",{preview:"Write the commit subject",cwd:repo,activeS:BASE_S+21,ephemeral:true,catalogHidden:true});
  codexThread(state,"codex-deleted",{preview:"Gone",cwd:repo,activeS:BASE_S+22,deletedAt:Date.now()});
  state.updateThreadMeta("claude-gone",{runtime:"claude",cwd:repo,threadSnapshot:{id:"claude-gone",preview:"Gone too",cwd:repo,updatedAt:BASE_S+23,runtime:"claude"}});

  const answer=feed.list({}),records=byId(answer);
  assert.deepEqual(frameIssues({id:4,result:answer},{from:"server",method:"trebell/threads/list"}),[]);
  assert.deepEqual(answer.threads.map(record=>record.id),[native.id,claude.id,release.id,pinned.id,snoozed.id,settled.id,child.id,codex,codexChild]);
  assert.deepEqual({nextCursor:answer.nextCursor,seq:answer.seq},{nextCursor:null,seq:0});
  assert.deepEqual(records[native.id],{
    id:native.id,harness:"native",runtimeInstanceId:"native-default",title:"Fix the parser's offsets",project:{path:repo,environmentId:null},
    section:{kind:"active",name:null},snoozedUntil:null,archived:false,parentThreadId:null,run:"idle",pending:null,lastError:null,unseen:null,attention:null,
    activityAtMs:(BASE_S+10)*1000,pullRequests:[{number:42,url:"https://github.com/acme/parser/pull/42",state:"open"}],seq:0,
  });
  const facts=record=>({harness:record.harness,runtimeInstanceId:record.runtimeInstanceId,title:record.title,project:record.project,section:record.section,snoozedUntil:record.snoozedUntil,parentThreadId:record.parentThreadId,activityAtMs:record.activityAtMs,pullRequests:record.pullRequests});
  const project={path:repo,environmentId:null};
  assert.deepEqual(facts(records[claude.id]),{harness:"claude",runtimeInstanceId:"claude-default",title:"Plan the move",project:null,section:{kind:"general",name:null},snoozedUntil:null,parentThreadId:null,activityAtMs:(BASE_S+9)*1000,pullRequests:[]},"a General chat");
  assert.deepEqual(facts(records[release.id]),{harness:"opencode",runtimeInstanceId:"opencode-default",title:"Release notes",project,section:{kind:"named",name:"Release"},snoozedUntil:null,parentThreadId:null,activityAtMs:(BASE_S+8)*1000,pullRequests:[]});
  assert.deepEqual([records[pinned.id].section,records[snoozed.id].section,records[settled.id].section],[{kind:"pinned",name:null},{kind:"snoozed",name:null},{kind:"settled",name:null}]);
  assert.equal(records[snoozed.id].snoozedUntil,wakes,"a snoozed thread names when it wakes (U1-12a's repair)");
  assert.equal(records[child.id].parentThreadId,native.id);
  assert.deepEqual(facts(records[codex]),{harness:"codex",runtimeInstanceId:"codex-default",title:"Port the tests",project,section:{kind:"active",name:null},snoozedUntil:null,parentThreadId:null,activityAtMs:(BASE_S+3)*1000,pullRequests:[{number:7,url:"https://github.com/acme/parser/pull/7",state:"merged"}]});
  assert.deepEqual(facts(records[codexChild]),{harness:"codex",runtimeInstanceId:"codex-default",title:"Check the port",project,section:{kind:"named",name:"Release"},snoozedUntil:null,parentThreadId:codex,activityAtMs:(BASE_S+2)*1000,pullRequests:[]});
  for(const id of [codex,codexChild])assert.deepEqual([records[id].run,records[id].pending,records[id].unseen],["idle",null,null],"a Codex thread the server saw nothing of reads idle");
  // Archived threads are listed only when the window asks for them.
  assert.deepEqual(feed.list({archived:true}).threads.map(record=>[record.id,record.archived]),[[archived.id,true]]);
});

test("WIRE-FEED-01 b: 450 threads read in pages of 200 come in three pages, each thread once, newest activity first and threads of the same time by id, descending",async t=>{
  const {repo,threadStore,feed}=await feedOn(t);
  const made=[];for(let index=0;index<450;index++)made.push({id:relayThread(threadStore,{cwd:repo,name:"Thread "+index,activeS:BASE_S-Math.floor(index/3)}).id,at:BASE_S-Math.floor(index/3)});
  const order=made.sort((left,right)=>right.at-left.at||(left.id<right.id?1:-1)).map(thread=>thread.id);
  const pages=[];let cursor=null;
  do{const page=feed.list({limit:200,...(cursor?{cursor}:{})});pages.push(page);cursor=page.nextCursor}while(cursor);
  assert.deepEqual(pages.map(page=>page.threads.length),[200,200,50]);
  assert.deepEqual(pages.flatMap(page=>page.threads.map(record=>record.id)),order);
  for(const page of pages)assert.deepEqual(frameIssues({id:9,result:page},{from:"server",method:"trebell/threads/list"}),[]);
  assert.equal(feed.list({}).threads.length,200,"a page holds 200 unless the window asks otherwise");
  assert.equal(feed.list({limit:500}).threads.length,450);
  for(const params of [{limit:0},{limit:501},{limit:2.5},{cursor:"page:200"},{cursor:"feed-v1:bm90IGpzb24"}])
    assert.throws(()=>feed.list(params),error=>error.code===-32602,JSON.stringify(params));
});

test("WIRE-FEED-03: a thread whose time was written in milliseconds is listed as one in seconds is, each in its place, and one never updated by when it was made",async t=>{
  const {repo,state,feed}=await feedOn(t);
  const listed=(id,updatedAt,createdAt=updatedAt)=>state.updateThreadMeta(id,{runtime:"codex",runtimeInstanceId:"codex-default",cwd:repo,environmentId:null,
    threadSnapshot:{id,name:id,cwd:repo,updatedAt,createdAt,status:{type:"notLoaded"},section:null,runtime:"codex"}});
  listed("seconds",BASE_S+20);listed("milliseconds",(BASE_S+30)*1000);listed("older-milliseconds",(BASE_S+10)*1000);listed("never-updated",null,BASE_S+15);
  assert.deepEqual(feed.list({}).threads.map(record=>[record.id,record.activityAtMs-BASE_S*1000]),[["milliseconds",30_000],["seconds",20_000],["never-updated",15_000],["older-milliseconds",10_000]]);
});

test("WIRE-FEED-01: an older record that names no harness is Codex's by its copy of the thread or by its profile's id, and one with another harness's profile is not",async t=>{
  const {repo,state,feed}=await feedOn(t);
  const older=(id,updatedAt,{runtime,...meta}={})=>state.updateThreadMeta(id,{cwd:repo,...meta,threadSnapshot:{id,preview:id,cwd:repo,updatedAt,...(runtime?{runtime}:{})}});
  older("by-profile",BASE_S+30,{runtimeInstanceId:"codex-profile-2"});older("by-copy",BASE_S+20,{runtime:"codex"});older("claude-old",BASE_S+10,{runtimeInstanceId:"claude-default"});
  assert.deepEqual(feed.list({}).threads.map(({id,harness,project})=>[id,harness,project.path]),[["by-profile","codex",repo],["by-copy","codex",repo]]);
});

test("WIRE-FEED-01 d: a thread that moves from a page the window has not read to one it has read, by a turn's end or by a write the feed is not told of, comes in a changed frame, and the pages and frames hold every thread once",async t=>{
  const {repo,threadStore,feed,frames}=await feedOn(t);
  const made=[];for(let index=0;index<450;index++)made.push(relayThread(threadStore,{cwd:repo,name:"Thread "+index,activeS:BASE_S-index}).id);
  // The window reads the first page. Then a thread of the second page has a turn end, which the relay tells the feed of, and a thread of
  // the third page has its settings written, which moves its activity as thread/settings/update does and tells the feed nothing.
  const pages=[feed.list({limit:200})],ended=made[300],moved=made[420];
  endedTurn(threadStore,ended,{endMs:Date.now()});feed.touch(ended);
  threadStore.update(moved,{settings:{collaborationMode:{mode:"plan"}}});
  for(let cursor=pages[0].nextCursor;cursor;cursor=pages.at(-1).nextCursor)pages.push(feed.list({limit:200,cursor}));
  const paged=pages.flatMap(page=>page.threads.map(record=>record.id));
  assert.deepEqual(pages.map(page=>page.threads.length),[200,200,48]);
  assert.equal(new Set(paged).size,paged.length,"each thread once in the pages");
  assert.deepEqual([paged.includes(ended),paged.includes(moved)],[false,false],"both moved ahead of the pages the window had read");
  await until(()=>[ended,moved].every(id=>frames.some(frame=>frame.threads.some(record=>record.id===id))),"the changed frames of both");
  assert.deepEqual([...new Set(frames.flatMap(frame=>frame.threads.map(record=>record.id)))].sort(),[ended,moved].sort(),"no other thread is sent");
  // The window keeps each thread once, the record with the highest seq, and so holds every thread.
  const held=new Map();
  for(const record of [...pages.flatMap(page=>page.threads),...frames.flatMap(frame=>frame.threads)])if((held.get(record.id)?.seq??-1)<=record.seq)held.set(record.id,record);
  assert.deepEqual([...held.keys()].sort(),[...made].sort());
  assert.ok(held.get(moved).activityAtMs>=Math.floor(threadStore.get(moved).updatedAt)*1000,"the moved thread's record names its new activity");
  assert.deepEqual([held.get(ended).run,held.get(ended).attention?.kind],["idle","finished"]);
  for(const frame of frames)assert.deepEqual(frameIssues({method:"trebell/threads/changed",params:frame},{from:"server"}),[],JSON.stringify(frame));
});

test("WIRE-FEED-01 c, SIDEBAR-LIST-01 b: a pin, a snooze and a seen mark leave a thread where it is in the feed's order, and a rename takes it to the top",async t=>{
  const {repo,state,threadStore,feed}=await feedOn(t);
  const [a,b]=["A","B","C"].map((name,index)=>relayThread(threadStore,{cwd:repo,name,activeS:BASE_S+index}));
  const order=()=>feed.list({}).threads.map(record=>record.title);
  assert.deepEqual(order(),["C","B","A"]);
  // B is pinned as the relay moves a thread between sections, its last-update time kept, then snoozed in its meta record, then seen.
  threadStore.update(b.id,{section:{id:"Pinned",name:"Pinned"}},{touch:false});state.updateThreadMeta(b.id,{sectionName:"Pinned",snoozedUntil:Date.now()+86_400_000});
  assert.deepEqual(feed.seen({threadId:b.id}),{ok:true});
  assert.deepEqual(order(),["C","B","A"]);
  assert.deepEqual(byId(feed.list({}))[b.id].section,{kind:"pinned",name:null});
  // A rename moves the thread's last-update time, as its turns do.
  threadStore.rename(a.id,"A, renamed");
  assert.deepEqual(order(),["A, renamed","C","B"]);
});

test("WIRE-FEED-03 b, d, f: a turn that ended before the feed's baseline leaves no unseen mark, one that completes or fails after it leaves one until its thread is seen, a stopped turn leaves none, and a failed turn's message stays until the next turn starts",async t=>{
  const {repo,threadStore,feed,clock}=await feedOn(t),start=clock.ms;
  const [done,failed,later,laterFailed,stopped,again]=["Done","Failed","Later","Later failed","Stopped","Again"].map((name,index)=>relayThread(threadStore,{cwd:repo,name,activeS:BASE_S+index}));
  const doneTurn=endedTurn(threadStore,done.id,{endMs:start-60_000});
  endedTurn(threadStore,failed.id,{status:"failed",endMs:start-50_000,error:{message:"The provider refused the request."}});
  endedTurn(threadStore,again.id,{status:"failed",endMs:start-40_000,error:{message:"Rate limited."}});
  // The first list sets the baseline: what ended before it was there before the person first opened the new UI.
  const first=byId(feed.list({}));
  for(const id of [done.id,failed.id,again.id])assert.equal(first[id].unseen,null,"no mark for a turn that ended before the baseline");
  assert.deepEqual(first[failed.id].lastError,{message:"The provider refused the request.",atMs:secondOf(start-50_000)});
  assert.deepEqual(first[done.id].attention,{id:`${done.id}:${doneTurn}:finished:1`,kind:"finished",atMs:secondOf(start-60_000)});
  assert.equal(new ThreadFeedMarks(threadStore.path).baseline(),start,"the baseline is stored");

  clock.ms+=10_000;
  const laterTurn=endedTurn(threadStore,later.id,{endMs:start+5_000});
  const laterFailedTurn=endedTurn(threadStore,laterFailed.id,{status:"failed",endMs:start+6_000,error:{message:"The provider refused the request."}});
  endedTurn(threadStore,stopped.id,{status:"cancelled",endMs:start+7_000});
  threadStore.addTurn(again.id,{inputText:"Try again"});
  const second=byId(feed.list({}));
  assert.deepEqual(new ThreadFeedMarks(threadStore.path).baseline(),start,"and never moves");
  assert.deepEqual([second[later.id].unseen,second[later.id].lastError,second[later.id].attention],["finished",null,{id:`${later.id}:${laterTurn}:finished:1`,kind:"finished",atMs:secondOf(start+5_000)}]);
  assert.deepEqual([second[laterFailed.id].unseen,second[laterFailed.id].lastError,second[laterFailed.id].attention],["failed",{message:"The provider refused the request.",atMs:secondOf(start+6_000)},{id:`${laterFailed.id}:${laterFailedTurn}:failed:1`,kind:"failed",atMs:secondOf(start+6_000)}]);
  assert.deepEqual([second[stopped.id].unseen,second[stopped.id].lastError,second[stopped.id].attention],[null,null,null],"the person ended a stopped turn");
  assert.deepEqual([second[again.id].run,second[again.id].lastError,second[again.id].unseen],["working",null,null],"the next turn started");
  // Seen: the thread's mark goes, and only its own.
  feed.seen({threadId:later.id});
  const third=byId(feed.list({}));
  assert.equal(third[later.id].unseen,null);
  assert.equal(third[laterFailed.id].unseen,"failed");
  assert.equal(new ThreadFeedMarks(threadStore.path).seenAt(later.id),clock.ms,"the seen time is stored");
});

test("WIRE-FEED-03: a turn that ended in the second its thread was seen in is read to the millisecond",async t=>{
  const {repo,threadStore,feed,clock}=await feedOn(t),whole=Math.floor(Date.now()/1000)*1000;
  clock.ms=whole;feed.list({});
  const [after,before]=["After","Before"].map((name,index)=>relayThread(threadStore,{cwd:repo,name,activeS:BASE_S+index}));
  clock.ms=whole+20_400;feed.seen({threadId:after.id});feed.seen({threadId:before.id});
  endedTurn(threadStore,after.id,{endMs:whole+20_700});endedTurn(threadStore,before.id,{endMs:whole+20_200});
  const records=byId(feed.list({}));
  assert.equal(records[after.id].unseen,"finished","300 ms after the seen mark");
  assert.equal(records[before.id].unseen,null,"200 ms before it");
});

test("WIRE-FEED-02: a changed record comes whole in the next frame with the feed's new seq, records that change together come in one frame, a frame comes at most every 100 ms, a record that says the same comes in none, and a thread that leaves the feed is named in removed",async t=>{
  const {repo,state,threadStore,feed,clock,frames,watch}=await feedOn(t);
  const [a,b]=["A","B"].map((name,index)=>relayThread(threadStore,{cwd:repo,name,activeS:BASE_S+index}));
  feed.list({});
  const check=frame=>assert.deepEqual(frameIssues({method:"trebell/threads/changed",params:frame},{from:"server"}),[],JSON.stringify(frame));
  // A's turn starts (the relay touches its record with turn/started) and B is snoozed (its meta record's write touches its record).
  clock.ms+=FEED_FRAME_MS;
  threadStore.addTurn(a.id,{inputText:"Fix the offsets"});feed.touch(a.id);state.updateThreadMeta(b.id,{snoozedUntil:Date.UTC(2031,0,6,9)});
  await tick();
  assert.equal(frames.length,1);check(frames[0]);
  assert.deepEqual({seq:frames[0].seq,removed:frames[0].removed,threads:frames[0].threads.map(record=>[record.id,record.run,record.snoozedUntil,record.seq])},
    {seq:1,removed:[],threads:[[a.id,"working",null,1],[b.id,"idle",Date.UTC(2031,0,6,9),1]]});
  // Nothing new: no frame.
  clock.ms+=FEED_FRAME_MS;feed.touch(a.id);feed.touch(b.id);await tick();
  assert.equal(frames.length,1);
  // Within 100 ms of a frame the next one waits, and what changes meanwhile comes in it.
  clock.ms+=FEED_FRAME_MS;threadStore.rename(b.id,"B, renamed");feed.touch(b.id);await tick();
  assert.equal(frames.length,2);const sentAt=Date.now();
  threadStore.rename(a.id,"A, renamed");feed.touch(a.id);await tick();
  assert.equal(frames.length,2,"not within 100 ms of the frame before");
  state.updateThreadMeta(b.id,{snoozedUntil:null});
  await until(()=>frames.length===3,"the frame after the wait");
  assert.ok(Date.now()-sentAt>=FEED_FRAME_MS-10,"it waited "+(Date.now()-sentAt)+" ms");
  check(frames[2]);
  assert.deepEqual(frames[2].threads.map(record=>[record.id,record.title,record.snoozedUntil,record.seq]),[[a.id,"A, renamed",null,3],[b.id,"B, renamed",null,3]]);
  // An archived thread leaves the feed, and one brought back comes again whole.
  clock.ms+=FEED_FRAME_MS;threadStore.update(a.id,{archived:true},{touch:false});feed.touch(a.id);await tick();
  assert.deepEqual(frames.at(-1),{seq:4,threads:[],removed:[a.id]});
  clock.ms+=FEED_FRAME_MS;threadStore.update(a.id,{archived:false},{touch:false});feed.touch(a.id);await tick();
  assert.deepEqual([frames.at(-1).seq,frames.at(-1).threads.map(record=>record.id),frames.at(-1).removed],[5,[a.id],[]]);
  // A deleted thread leaves the feed and keeps no seen mark.
  clock.ms+=FEED_FRAME_MS;feed.seen({threadId:b.id});await tick();
  clock.ms+=FEED_FRAME_MS;threadStore.delete(b.id);state.removeThreadMeta(b.id);await tick();
  assert.deepEqual(frames.at(-1).removed,[b.id]);
  assert.equal(new ThreadFeedMarks(threadStore.path).seenAt(b.id),null);
  // A thread no window was given that leaves the feed is in no frame.
  const unlisted=relayThread(threadStore,{cwd:repo,name:"Unlisted"}),count=frames.length;
  clock.ms+=FEED_FRAME_MS;threadStore.update(unlisted.id,{archived:true},{touch:false});feed.touch(unlisted.id);await tick();
  assert.equal(frames.length,count);
  // With no window taking the feed nothing is sent; the next window's change of the record comes whole, though it says what was sent.
  watch.on=false;clock.ms+=FEED_FRAME_MS;threadStore.addTurn(a.id,{inputText:"Run the tests"});feed.touch(a.id);await tick();
  assert.equal(frames.length,count);
  watch.on=true;clock.ms+=FEED_FRAME_MS;feed.touch(a.id);await tick();
  assert.deepEqual(frames.at(-1).threads.map(record=>[record.id,record.run]),[[a.id,"working"]]);
  for(const frame of frames)check(frame);
});

test("PRIN-ATTENTION-01, WIRE-FEED-03: each request that waits on the person is an event with an id of its own, the end of the turn that asked is a later one, and one asked with no turn running is placed by its time",async t=>{
  const {repo,threadStore,feed,clock,pendings}=await feedOn(t);
  const thread=relayThread(threadStore,{cwd:repo,name:"Write the notes"});feed.list({});
  const turn=threadStore.addTurn(thread.id,{inputText:"Write the notes"});
  const attention=()=>byId(feed.list({}))[thread.id].attention;
  pendings.set(thread.id,"approval");feed.asked(thread.id,"approval",turn.id);
  assert.deepEqual(byId(feed.list({}))[thread.id].pending,"approval");
  assert.deepEqual(attention(),{id:`${thread.id}:${turn.id}:approval:1`,kind:"needs-you",atMs:clock.ms});
  // Answered: nothing waits, and the event stays the latest one; the next approval is a new event, and so is a question.
  pendings.delete(thread.id);clock.ms+=1000;
  assert.deepEqual([byId(feed.list({}))[thread.id].pending,attention().id],[null,`${thread.id}:${turn.id}:approval:1`]);
  feed.asked(thread.id,"approval",turn.id);assert.equal(attention().id,`${thread.id}:${turn.id}:approval:2`);
  feed.asked(thread.id,"question",turn.id);assert.equal(attention().id,`${thread.id}:${turn.id}:question:1`);
  // The turn's end comes after every request it asked.
  threadStore.finishTurn(thread.id,turn.id,{status:"completed"});
  assert.deepEqual([attention().id,attention().kind],[`${thread.id}:${turn.id}:finished:1`,"finished"]);
  // A request asked after the turn ended, with no turn running, is the latest event.
  clock.ms=Date.now()+5000;feed.asked(thread.id,"approval",null);
  assert.deepEqual(attention(),{id:`${thread.id}:none:approval:1`,kind:"needs-you",atMs:clock.ms});
});

test("WIRE-FEED-03: a Codex thread's run, what of it waits on the person and how its last turn went come from what the server saw on the Codex socket, and one it saw nothing of reads idle",async t=>{
  const running=new Set(),waits=new Map();
  const {repo,state,feed,clock,frames,codex}=await feedOn(t,{codex:clock=>createCodexFeedStatus({running:id=>running.has(id),waits:id=>waits.get(id)||[],now:()=>clock.ms})});
  const port=codexThread(state,"codex-port",{preview:"Port the tests",cwd:repo,activeS:BASE_S+1}),quiet=codexThread(state,"codex-quiet",{preview:"Nothing yet",cwd:repo});
  // The meta records' writes touched both threads: that frame goes first.
  feed.list({});await tick();
  const record=id=>byId(feed.list({}))[id],live=id=>{const {run,pending,unseen,lastError,attention}=record(id);return {run,pending,unseen,lastError,attention}};
  // Codex starts a turn, then asks for an approval, which two windows' connections both pass on: one event.
  clock.ms+=FEED_FRAME_MS;running.add(port);codex.started(port,"turn-1");await tick();
  assert.deepEqual(frames.at(-1).threads.map(item=>[item.id,item.run]),[[port,"working"]]);
  waits.set(port,["item/commandExecution/requestApproval"]);codex.asked(port,"request-1","item/commandExecution/requestApproval","turn-1");codex.asked(port,"request-1","item/commandExecution/requestApproval","turn-1");
  assert.deepEqual(live(port),{run:"working",pending:"approval",unseen:null,lastError:null,attention:{id:`${port}:turn-1:approval:1`,kind:"needs-you",atMs:clock.ms}});
  // The turn fails while the thread is not shown.
  waits.delete(port);running.delete(port);clock.ms+=FEED_FRAME_MS;codex.changed(port);codex.ended(port,{id:"turn-1",status:"failed",error:{message:"Codex lost its connection."}});
  assert.deepEqual(live(port),{run:"idle",pending:null,unseen:"failed",lastError:{message:"Codex lost its connection.",atMs:clock.ms},attention:{id:`${port}:turn-1:failed:1`,kind:"failed",atMs:clock.ms}});
  // The next turn starts: the failure was the last turn's.
  running.add(port);codex.started(port,"turn-2");
  assert.deepEqual([record(port).run,record(port).lastError,record(port).unseen],["working",null,null]);
  assert.deepEqual(live(quiet),{run:"idle",pending:null,unseen:null,lastError:null,attention:null});
});

for(const json of [false,true])test(`WIRE-FEED-04 d: a seen mark leaves every thread's meta record and the catalog's order as they were, and the feed's order too, with the ${json?"JSON":"SQLite"} store`,async t=>{
  const {repo,home,state,threadStore,feed,clock}=await feedOn(t,{json});
  const [a,b,c]=["A","B","C"].map((name,index)=>relayThread(threadStore,{cwd:repo,name,activeS:BASE_S+index}));
  // The meta records are written C, B, then A last, so A heads the catalog's order.
  for(const thread of [c,b,a])state.updateThreadMeta(thread.id,{runtime:"native",cwd:repo,projectless:false,sectionName:"Active"});
  feed.list({});clock.ms+=10_000;endedTurn(threadStore,c.id,{endMs:clock.ms-1000});
  // What a classic window reads of the meta records: /api/state's catalog (gui-server.mjs) and every page of /api/thread-meta?view=catalog.
  const pages=()=>{const out=[];let cursor=null;do{const page=state.threadMetaCatalogPage({limit:1,cursor});out.push(page);cursor=page.nextCursor}while(cursor&&out.length<10);return out};
  const reads=async()=>JSON.stringify({state:state.snapshot({includeCollections:false,threadMetaView:"catalog",threadMetaLimit:250}),pages:pages(),meta:state.threadMeta(c.id),file:json?await readFile(join(home,"ui-state.json"),"utf8"):null});
  const before=await reads(),order=feed.list({}).threads.map(record=>record.id);
  assert.deepEqual(Object.keys(JSON.parse(before).state.threadMeta),[a.id,b.id,c.id],"A's record was written last");
  assert.equal(byId(feed.list({}))[c.id].unseen,"finished");
  clock.ms+=10_000;feed.seen({threadId:c.id});
  assert.equal(await reads(),before);
  assert.deepEqual(feed.list({}).threads.map(record=>record.id),order);
  assert.equal(byId(feed.list({}))[c.id].unseen,null);
});

test("WIRE-FEED-01: a paged read reads the catalog for its first page alone, and a meta record written between its pages is read again",async t=>{
  const {repo,state,threadStore,feed}=await feedOn(t);
  for(let index=0;index<450;index++)relayThread(threadStore,{cwd:repo,name:"Thread "+index,activeS:BASE_S-index});
  // Two Codex threads from the catalog, last in the order.
  const late=codexThread(state,"codex-late",{preview:"Port the tests",cwd:repo,activeS:BASE_S-1000}),gone=codexThread(state,"codex-gone",{preview:"Gone soon",cwd:repo,activeS:BASE_S-1001});
  const readCatalog=state.threadMetaCatalogMap.bind(state);let reads=0;state.threadMetaCatalogMap=()=>{reads+=1;return readCatalog()};
  const pages=[feed.list({limit:200})];
  // Between the pages one Codex thread is renamed and snoozed, which leaves its activity where it was, and the other is deleted.
  const wakes=Date.UTC(2031,0,6,9);
  state.updateThreadMeta(late,{snoozedUntil:wakes,threadSnapshot:{...state.threadMeta(late).threadSnapshot,name:"Port the parser's tests"}});
  state.removeThreadMeta(gone);
  for(let cursor=pages[0].nextCursor;cursor;cursor=pages.at(-1).nextCursor)pages.push(feed.list({limit:200,cursor}));
  assert.equal(reads,1,"one catalog read for the three pages");
  assert.deepEqual(pages.map(page=>page.threads.length),[200,200,51]);
  const records=byId({threads:pages.flatMap(page=>page.threads)});
  assert.deepEqual([records[late].title,records[late].snoozedUntil,records[late].activityAtMs],["Port the parser's tests",wakes,(BASE_S-1000)*1000]);
  assert.equal(records[gone],undefined,"the deleted thread is in no later page");
  // The next read is a read of its own.
  feed.list({limit:200});
  assert.equal(reads,2);
});

test("WIRE-FEED-04: a thread deleted while no window takes the feed keeps no seen mark, a Codex thread Codex deletes and a thread the relay deletes",async t=>{
  const {repo,state,threadStore,feed,watch,codex}=await feedOn(t,{codex:clock=>createCodexFeedStatus({now:()=>clock.ms})});
  const port=codexThread(state,"codex-port",{preview:"Port the tests",cwd:repo}),own=relayThread(threadStore,{cwd:repo,name:"Old work"});
  feed.list({});feed.seen({threadId:port});feed.seen({threadId:own.id});
  const marked=id=>new ThreadFeedMarks(threadStore.path).seenAt(id)!==null;
  assert.deepEqual([marked(port),marked(own.id)],[true,true]);
  watch.on=false;
  // Codex's thread/deleted, as the GUI server passes it on (codexFeed.forget), then its meta record goes.
  codex.forget(port);state.removeThreadMeta(port);
  assert.equal(marked(port),false);
  // The relay's thread/deleted.
  threadStore.delete(own.id);feed.forget(own.id);
  assert.equal(marked(own.id),false);
});

test("WIRE-FEED-03, PRIN-ATTENTION-01: turns that only answered the progress of work still running leave the record's unseen mark, error and event as the turn before them left them, after a restart too, and the next turn that is not one is an end of its own",async t=>{
  const {repo,state,threadStore,feed,clock}=await feedOn(t),start=clock.ms;
  const thread=relayThread(threadStore,{cwd:repo,name:"Watch the build"});
  feed.list({});
  const shownBy=from=>{const {run,unseen,lastError,attention}=byId(from.list({}))[thread.id];return {run,unseen,lastError,attention:attention?.id??null}};
  const shown=()=>shownBy(feed);
  const wake=endMs=>{const turnId=endedTurn(threadStore,thread.id,{endMs});feed.wake(thread.id,turnId);return turnId};
  const own=endedTurn(threadStore,thread.id,{endMs:start+5_000});
  const finished={run:"idle",unseen:"finished",lastError:null,attention:`${thread.id}:${own}:finished:1`};
  assert.deepEqual(shown(),finished);
  // Two lines of a Monitor, one after the other, each a turn of its own: neither is a finish.
  wake(start+6_000);wake(start+7_000);
  assert.deepEqual(shown(),finished);
  // Seen, then another line: no mark, and still the person's turn's event.
  clock.ms=start+8_000;feed.seen({threadId:thread.id});
  wake(start+9_000);
  assert.deepEqual(shown(),{...finished,unseen:null});
  // After a restart, the feed made again on the same home shows the same.
  const again=createThreadFeed({threads:threadStore,state,marks:new ThreadFeedMarks(threadStore.path),now:()=>clock.ms,watched:()=>false});
  t.after(()=>again.close());
  assert.deepEqual(shownBy(again),{...finished,unseen:null});
  // The person's next turn fails, and a line comes after it: the failure stays the thread's last error, unseen mark and event.
  const failed=endedTurn(threadStore,thread.id,{status:"failed",endMs:start+12_000,error:{message:"The provider refused the request."}});
  wake(start+13_000);
  assert.deepEqual(shown(),{run:"idle",unseen:"failed",lastError:{message:"The provider refused the request.",atMs:secondOf(start+12_000)},attention:`${thread.id}:${failed}:failed:1`});
  // The turn that reports the work's end is none: its end is the latest event.
  const report=endedTurn(threadStore,thread.id,{endMs:start+15_000});
  assert.deepEqual(shown(),{run:"idle",unseen:"finished",lastError:null,attention:`${thread.id}:${report}:finished:1`});
});

test("USAGE-TURNS-01: the feed names a thread by its ID, an archived one and Codex's too, with nothing for one without a name and null for one that is gone",async t=>{
  const {feed,threadStore,state,repo}=await feedOn(t),named=relayThread(threadStore,{cwd:repo,name:"Fix the parser"}),bare=relayThread(threadStore,{cwd:repo,archived:true});
  assert.deepEqual([named.id,bare.id,codexThread(state,"cx-1",{cwd:repo,preview:"Tidy the changelog"}),"never"].map(id=>feed.title(id)),["Fix the parser","","Tidy the changelog",null]);
  threadStore.delete(named.id);assert.equal(feed.title(named.id),null);
});
