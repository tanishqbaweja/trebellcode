import { threadMetaCatalogProjection } from "./sqlite-state-collections.mjs";
import { threadSeenParams, threadsListParams } from "./ui-protocol/feed.mjs";

// The thread feed of the agent socket (docs/ui-spec/15-wire.md WIRE-FEED-01 to WIRE-FEED-04): one compact record per stored thread of every
// harness, the relay's own threads of each harness it runs and Codex's threads from the catalog of thread meta records, listed newest
// activity first with trebell/threads/list and pushed whole with trebell/threads/changed whenever a record changes, and the seen mark the
// new UI sends with trebell/thread/seen. The server works out every field and the window draws them (PRIN-THIN-01).

// At most one changed frame every FEED_FRAME_MS; a page holds FEED_PAGE records unless the window asks for another number.
export const FEED_FRAME_MS=100;
export const FEED_PAGE=200;
// The source of the one-shot threads Trebell starts to write Git text (commit and pull request text): never saved and never listed, even
// if a harness ever announced one (ui/src/thread-list-state.js isListedThread).
export const GIT_TEXT_THREAD_SOURCE="trebell-git-text";
// The words of a failed turn that stored no message of its own.
const FAILED_WITHOUT_MESSAGE="The turn failed.";
// What waits on the person, the first of these that waits: the row shows one mark.
export const PENDING_ORDER=Object.freeze(["approval","question","form"]);
const RUNTIMES=["native","codex","claude","opencode","cursor","grok","antigravity","muse"];
const ENDED=Object.freeze({completed:"finished",failed:"failed"});
// A flush that changes more threads than this reads every meta record at once instead of each on its own.
const CATALOG_READ_AT=24;
// How long the catalog of a paged read the window has not finished is kept for its next page, and how many such reads are kept at most.
const READ_KEEP_MS=60_000,READS_KEPT=8;
const NO_META=Object.freeze(threadMetaCatalogProjection({}));

const text=value=>{const line=String(value??"").trim();return line||null};
// A stored time in milliseconds: the stores keep seconds, and a value past 1e11 is already milliseconds (a catalog snapshot written with
// Date.now()). 0 for none.
const msOf=value=>{const number=Number(value);return !Number.isFinite(number)||number<=0?0:number>1e11?Math.round(number):Math.round(number*1000)};
const unreadable=message=>Object.assign(new Error(message),{code:-32602});
const noThread=id=>Object.assign(new Error(`This server has no thread ${id}.`),{code:-32602,rpcData:{reason:"no-thread"}});

// A thread's harness as a catalog entry names it, as the classic's catalog reads it (ui/src/thread-catalog.js threadCatalogRuntime): its
// own, else its snapshot's, else the kind its runtime profile's id begins with.
function catalogRuntime(meta){
  const own=text(meta?.runtime)||text(meta?.threadSnapshot?.runtime);if(own)return own.toLowerCase();
  const profile=String(meta?.runtimeInstanceId||"").trim().toLowerCase();
  return RUNTIMES.find(kind=>profile===kind||profile.startsWith(kind+"-"))||null;
}
const hiddenMeta=meta=>Boolean(meta?.deletedAt||meta?.ephemeral||meta?.catalogHidden);
const gitText=thread=>thread.threadSource===GIT_TEXT_THREAD_SOURCE||thread.providerMeta?.threadSource===GIT_TEXT_THREAD_SOURCE;

/**
 * A thread's section as the feed names it (WIRE-FEED-03), by the classic's rule (ui/src/thread-sidebar-groups.js sidebarThreadGroups): no
 * section is General for a General chat and Active for any other thread, the sections named Pinned, Snoozed and Settled are those, and
 * any other section is named.
 */
export function feedSection(name,projectless){
  const section=text(name);
  if(!section)return {kind:projectless?"general":"active",name:null};
  const fixed={Pinned:"pinned",Snoozed:"snoozed",Settled:"settled"}[section];
  return fixed?{kind:fixed,name:null}:{kind:"named",name:section};
}

function pullRequest(value){
  if(!value||typeof value!=="object")return null;
  const number=Number(value.identity?.number??value.number),url=text(value.snapshot?.url)||text(value.url);
  if(!Number.isInteger(number)||number<=0||!url)return null;
  // GitHub's states are stored as GitHub gives them (OPEN, MERGED, CLOSED); the feed writes them as the wire contract does.
  return {number,url,state:(text(value.snapshot?.state)||text(value.state)||"unknown").toLowerCase()};
}
/**
 * A thread's pull requests as its row's chip counts them (ui/src/components/ThreadSidebar.jsx): the ones linked to it, else the one its
 * saved branch has, each once.
 */
export function feedPullRequests(meta){
  const linked=Array.isArray(meta?.linkedPullRequests)&&meta.linkedPullRequests.length?meta.linkedPullRequests
    :(Array.isArray(meta?.attachments)?meta.attachments:[]).filter(entry=>entry?.attachmentType==="pull_request").map(entry=>entry.payload);
  const found=(linked.length?linked:[meta?.branchPullRequest]).map(pullRequest).filter(Boolean);
  return found.filter((entry,index)=>found.findIndex(other=>other.url===entry.url)===index);
}

/**
 * The unseen mark of a thread whose last turn ended as end says (WIRE-FEED-03): finished or failed when that turn completed or failed after
 * seenAfterMs (the thread's seen time or the feed's baseline, whichever is later); none for a turn that runs or was stopped, and none
 * before the feed has a baseline. A stored end is in whole seconds (exact false): a turn that ended in the second seenAfterMs falls in is
 * read to the millisecond with exactEnd().
 */
export function feedUnseen(end,seenAfterMs,exactEnd=()=>null){
  const kind=ENDED[end?.status];if(!kind||end.endedAtMs==null||seenAfterMs==null)return null;
  if(end.endedAtMs>seenAfterMs)return kind;
  if(end.exact||end.endedAtMs+999<=seenAfterMs)return null;
  const exact=exactEnd();return exact!=null&&exact>seenAfterMs?kind:null;
}
/** The last turn's failure, until the next turn starts (WIRE-FEED-03): its message, when it ended. */
export const feedLastError=end=>end?.status==="failed"?{message:text(end.error)||FAILED_WITHOUT_MESSAGE,atMs:end.endedAtMs??0}:null;
/**
 * The latest event that calls the person (WIRE-FEED-03, PRIN-ATTENTION-01): the last turn's end, finished or failed, or the latest
 * request that waited on the person (asked: {id, atMs, turnId}), whichever came later. A request asked while a turn ran (turnId) came
 * before that turn's end and before any later turn's; one asked with no turn running is placed by its time.
 */
export function feedAttention(threadId,end,asked){
  const kind=ENDED[end?.status];
  const ended=kind&&end.endedAtMs!=null?{id:`${threadId}:${end.id}:${kind}:1`,kind,atMs:end.endedAtMs}:null;
  const waited=asked?{id:asked.id,kind:"needs-you",atMs:asked.atMs}:null;
  if(!ended||!waited)return ended||waited;
  return asked.turnId||asked.atMs<ended.atMs?ended:waited;
}

// A cursor names the last record of its page and when the page was built (builtAtMs), so that the next page can tell which threads
// moved since.
const CURSOR_PREFIX="feed-v1:";
const cursorOf=(entry,builtAtMs)=>CURSOR_PREFIX+Buffer.from(JSON.stringify([entry.activityAtMs,entry.id,builtAtMs]),"utf8").toString("base64url");
function parseCursor(cursor){
  const raw=String(cursor||"");if(!raw.startsWith(CURSOR_PREFIX))return null;
  try{
    const [activityAtMs,id,builtAtMs]=JSON.parse(Buffer.from(raw.slice(CURSOR_PREFIX.length),"base64url").toString("utf8"));
    return Number.isFinite(activityAtMs)&&typeof id==="string"&&id&&Number.isFinite(builtAtMs)?{activityAtMs,id,builtAtMs}:null;
  }catch{return null}
}
// The feed's order (WIRE-FEED-01): newest activity first, threads with the same time by id, descending, as the new UI's store orders them.
const newestFirst=(left,right)=>right.activityAtMs-left.activityAtMs||(left.id<right.id?1:left.id>right.id?-1:0);
const comesAfter=(entry,cursor)=>entry.activityAtMs<cursor.activityAtMs||(entry.activityAtMs===cursor.activityAtMs&&entry.id<cursor.id);
// A record's own content, without its seq: two records with the same key say the same.
const keyOf=record=>JSON.stringify({...record,seq:0});

/**
 * The feed of one agent relay. What it is given:
 * - threads: the relay's thread store (AgentThreadStore): feedThreads(), feedThread(id), lastTurnEnds(ids), turnEndBefore(threadId, turnId)
 *   and turnEndMs(threadId, turnId).
 * - state: Trebell's state (TrebellStateStore): threadMetaCatalogMap(), threadMeta(id) and onThreadMetaChange(listener).
 * - marks: the seen times, the baseline and the progress wakes (ThreadFeedMarks).
 * - run(thread): a relay thread's run, from its feed fields (AgentThreadStore.feedThreads): idle, starting, working or stopping.
 *   startingTitle(threadId): the first message of a send on its way, only used until the thread has a name or preview.
 *   pending(threadId): what of it waits on the person (PENDING_ORDER), or null.
 * - codex: what the GUI server saw of Codex's threads (src/codex-feed-status.mjs): status(id) and subscribe(listener), whose listener is
 *   told each changed thread and, for a deleted one, {deleted: true}; null for none.
 * - watched(): whether an open window takes the feed. send(params): one trebell/threads/changed to each window that does.
 * What it gives: list(params) and seen(params), the answers to trebell/threads/list and trebell/thread/seen; touch(threadId), which the
 * relay calls whenever a thread's record may have changed; asked(threadId, kind, turnId), for a request that waits on the person;
 * wake(threadId, turnId), for a turn that only answered the progress of work still running; forget(threadId), for a deleted thread; close().
 */
export function createThreadFeed({threads,state,marks,run=()=>"idle",startingTitle=()=>null,pending=()=>null,codex=null,watched=()=>true,send=()=>{},now=()=>Date.now(),log=()=>{}}){
  // seq: the feed's position, one step per changed frame. sent: each thread's record as the windows were last sent it ({key, seq}): a
  // record that says the same is not sent again. known: the threads a window was given, by a list or a frame, so one that leaves the feed
  // (archived or deleted) is named in removed. asks: each thread's latest request that waited on the person, and askCounts how many of
  // each kind a turn asked, which number their events.
  let seq=0,closed=false,timer=null,immediate=null,lastFrameAt=-Infinity;
  const dirty=new Set(),sent=new Map(),known=new Set(),asks=new Map(),askCounts=new Map();
  // The catalog of each paged read under way (WIRE-FEED-01), by the cursor its last page gave ({map, stale, atMs}): every meta record's
  // catalog fields, read for the read's first page and kept for the pages after it, so a read of thousands of threads reads and parses the
  // catalog once and not once a page. Each meta record written meanwhile (stale) is read again before the next page.
  const reads=new Map();
  function metaChanged(threadId){
    for(const read of reads.values())read.stale.add(String(threadId));
    touch(threadId);
  }
  const stops=[
    state?.onThreadMetaChange?.(metaChanged),
    codex?.subscribe?.((threadId,change)=>change?.deleted?forget(threadId):touch(threadId)),
  ].filter(Boolean);

  const metaOf=id=>threadMetaCatalogProjection(state?.threadMeta?.(id)||{});
  // The time a thread's turn must have ended after to leave an unseen mark: its seen time, or the baseline for a thread the new UI never
  // showed; null before the feed has a baseline, when no turn leaves one.
  function seenAfter(id){
    const baseline=marks.baseline();if(baseline==null)return null;
    const seenAt=marks.seenAt(id);return seenAt==null?baseline:Math.max(seenAt,baseline);
  }
  function relayEntry(thread,meta){
    if(hiddenMeta(meta)||thread.ephemeral||gitText(thread))return null;
    return {id:thread.id,thread,meta,archived:thread.archived===true,activityAtMs:msOf(thread.updatedAt)};
  }
  // A Codex thread the relay does not hold, from its catalog entry: its last activity is the catalog's copy of the listed thread's, never
  // the meta record's own updatedAt, which every write to the record moves.
  function codexEntry(id,meta){
    if(catalogRuntime(meta)!=="codex"||hiddenMeta(meta))return null;
    const snapshot=meta.threadSnapshot||{};
    return {id,thread:null,meta,archived:Boolean(meta.archived),activityAtMs:msOf(snapshot.updatedAt)||msOf(snapshot.createdAt)||msOf(meta.createdAt)};
  }
  function entryOf(id,catalog=null){
    const meta=catalog?catalog[id]||NO_META:metaOf(id),thread=threads.feedThread(id);
    return thread?relayEntry(thread,meta):codexEntry(id,meta);
  }
  function allEntries(catalog){
    const entries=[],held=new Set();
    for(const thread of threads.feedThreads()){held.add(thread.id);const entry=relayEntry(thread,catalog[thread.id]||NO_META);if(entry)entries.push(entry)}
    for(const [id,meta] of Object.entries(catalog)){if(held.has(id))continue;const entry=codexEntry(id,meta);if(entry)entries.push(entry)}
    return entries;
  }
  const exists=id=>Boolean(threads.feedThread(id))||Boolean(codexEntry(id,metaOf(id)));
  // How each named relay thread's last turn ended as its record shows it: a thread whose last turns only answered the progress of work
  // still running (wake) shows the end of the turn before them, as it did before they ran.
  function shownEnds(ids){
    const ends=threads.lastTurnEnds(ids);
    for(const [id,end] of [...ends]){
      const wake=marks.wakeOf(id);if(!wake||wake.turnId!==end.id)continue;
      const before=threads.turnEndBefore(id,wake.firstTurnId);
      if(before)ends.set(id,before);else ends.delete(id);
    }
    return ends;
  }
  // The catalog a page of a read is listed from: the one kept for the page's cursor, its meta records written since read again, or a fresh
  // read of every meta record for a read's first page and for a cursor whose read is no longer kept. A read the window left unfinished
  // goes after READ_KEEP_MS.
  function catalogFor(cursor,atMs){
    for(const [key,read] of reads)if(atMs-read.atMs>READ_KEEP_MS)reads.delete(key);
    const kept=cursor==null?null:reads.get(cursor);
    if(!kept)return {map:state?.threadMetaCatalogMap?.()||{},stale:new Set()};
    reads.delete(cursor);
    for(const id of kept.stale){
      const meta=state?.threadMeta?.(id);
      if(meta&&Object.keys(meta).length)kept.map[id]=threadMetaCatalogProjection(meta);else delete kept.map[id];
    }
    kept.stale.clear();return kept;
  }

  // What a thread is called: its name, else what it began with.
  const titleOf=({id,thread,meta})=>text((thread??meta.threadSnapshot)?.name)||text((thread??meta.threadSnapshot)?.preview)||text(startingTitle(id));
  // A thread's record (WIRE-FEED-03). end: how the relay's thread's last turn ended, as its record shows it (shownEnds).
  function recordOf(entry,end){
    const {id,thread,meta}=entry,after=seenAfter(id);
    if(thread){
      const projectless=meta.projectless===true||thread.providerMeta.projectless===true,cwd=text(thread.cwd);
      const running=run(thread);
      // The window may receive Stop before the thread opens. Name only an actual running turn, never a pending send.
      const activeTurnId=thread.runtime==="native"&&running==="working"&&end?.status==="inProgress"?text(end.id):null;
      return {
        id,harness:text(thread.runtime)||"external",
        runtimeInstanceId:text(thread.runtimeInstanceId)||text(thread.providerMeta.runtimeInstanceId)||text(meta.runtimeInstanceId),
        title:titleOf(entry),
        project:!projectless&&cwd?{path:cwd,environmentId:text(thread.providerMeta.environmentId)||text(meta.environmentId)}:null,
        section:feedSection(thread.section?.name||thread.section?.id,projectless),
        snoozedUntil:meta.snoozedUntil||null,archived:thread.archived===true,
        parentThreadId:text(thread.parentThreadId)||text(meta.parentThreadId)||text(meta.delegation?.parentThreadId),
        run:running,...(activeTurnId?{activeTurnId}:{}),pending:pending(id),
        lastError:feedLastError(end),unseen:feedUnseen(end,after,()=>threads.turnEndMs(id,end.id)),attention:feedAttention(id,end,asks.get(id)||null),
        activityAtMs:entry.activityAtMs,pullRequests:feedPullRequests(meta),seq:sent.get(id)?.seq??0,
      };
    }
    // A Codex thread: what the catalog's copy of the listed thread says, and its status as the GUI server saw Codex report it.
    const snapshot=meta.threadSnapshot||{},status=codex?.status?.(id)||null,ended=status?.end||null;
    const projectless=meta.projectless===true,cwd=text(meta.cwd)||text(snapshot.cwd);
    const sectionName=text(snapshot.section?.name)||text(snapshot.section?.id)||(text(meta.sectionName)==="Active"?null:text(meta.sectionName));
    return {
      id,harness:"codex",runtimeInstanceId:text(meta.runtimeInstanceId),title:titleOf(entry),
      project:!projectless&&cwd?{path:cwd,environmentId:text(meta.environmentId)}:null,
      section:feedSection(sectionName,projectless),snoozedUntil:meta.snoozedUntil||null,archived:Boolean(meta.archived),
      parentThreadId:text(meta.parentThreadId)||text(meta.delegation?.parentThreadId),
      run:status?.run||"idle",...(status?.activeTurnId?{activeTurnId:status.activeTurnId}:{}),pending:status?.pending||null,
      lastError:feedLastError(ended),unseen:feedUnseen(ended,after),attention:feedAttention(id,ended,status?.asked||null),
      activityAtMs:entry.activityAtMs,pullRequests:feedPullRequests(meta),seq:sent.get(id)?.seq??0,
    };
  }

  /** trebell/threads/list (WIRE-FEED-01): one page of the feed, from the cursor on, with the feed's position. */
  function list(params){
    const asked=threadsListParams.safeParse(params??{});
    if(!asked.success)throw unreadable("The list's params could not be read: "+asked.error.issues.map(issue=>`${issue.path.join(".")||"params"} ${issue.message}`).join("; "));
    const {limit=FEED_PAGE,archived=false,cursor=null}=asked.data,after=cursor==null?null:parseCursor(cursor);
    if(cursor!=null&&!after)throw unreadable("The feed's cursor could not be read: send the first page's request again.");
    // The first answer on a Trebell home sets the baseline: every turn that ended before it counts as seen.
    marks.keepBaseline(now());
    // The stores stamp a thread's activity with the real time (AgentThreadStore), so the page's time is the real time too, whatever clock
    // the feed is given.
    const builtAtMs=Date.now(),catalog=catalogFor(cursor,builtAtMs);
    const entries=allEntries(catalog.map).filter(entry=>entry.archived===archived).sort(newestFirst);
    const start=after?entries.findIndex(entry=>comesAfter(entry,after)):0,page=start<0?[]:entries.slice(start,start+limit);
    // A thread whose activity moved it from a page the window had not read to one it has read is in neither: it comes in a changed frame
    // (WIRE-FEED-01), also when what moved it tells the feed nothing, as a write of the thread's settings or of its reply so far. Every
    // thread ahead of the cursor with activity in or after the second the page before was built is sent again if its record changed.
    // Archived threads are in no changed frame, so a read of them has nothing to send.
    if(after&&!archived){
      const since=Math.floor(after.builtAtMs/1000)*1000;
      for(const entry of start<0?entries:entries.slice(0,start))if(entry.activityAtMs>=since)touch(entry.id);
    }
    const ends=shownEnds(page.filter(entry=>entry.thread).map(entry=>entry.id));
    const records=page.map(entry=>recordOf(entry,ends.get(entry.id)||null));
    for(const record of records)known.add(record.id);
    const nextCursor=start>=0&&start+limit<entries.length?cursorOf(page.at(-1),builtAtMs):null;
    // The catalog waits for the read's next page; the oldest read kept goes first.
    if(nextCursor){reads.set(nextCursor,{map:catalog.map,stale:catalog.stale,atMs:builtAtMs});while(reads.size>READS_KEPT)reads.delete(reads.keys().next().value)}
    return {threads:records,nextCursor,seq};
  }
  /**
   * trebell/thread/seen (WIRE-FEED-04): the time the server takes it is the thread's seen time, kept with the feed's own marks and never in
   * the thread's meta record, and the record goes to every window that takes the feed.
   */
  function seen(params){
    const asked=threadSeenParams.safeParse(params??{});if(!asked.success)throw unreadable("A seen mark names the thread it marks (threadId).");
    const id=asked.data.threadId;if(!exists(id))throw noThread(id);
    marks.markSeen(id,now());touch(id);return {ok:true};
  }

  function schedule(){
    if(closed||timer||immediate)return;
    const wait=Math.min(FEED_FRAME_MS,lastFrameAt+FEED_FRAME_MS-now());
    if(wait>0){timer=setTimeout(flush,wait);timer.unref?.()}else{immediate=setImmediate(flush);immediate.unref?.()}
  }
  /** A thread whose record may have changed: its record is worked out again and, when it says something new, sent within FEED_FRAME_MS. */
  function touch(threadId){
    const id=String(threadId??"");if(!id||closed)return;
    // With no window taking the feed nothing is worked out; the record is sent whole to the next window once it changes again.
    if(!watched()){sent.delete(id);return}
    dirty.add(id);schedule();
  }
  // The changed records, in one frame: a thread that left the feed (archived, deleted, hidden) is named in removed to the windows given it.
  function flush(){
    timer=null;immediate=null;
    if(closed||!dirty.size)return;
    const ids=[...dirty];dirty.clear();
    if(!watched()){for(const id of ids)sent.delete(id);return}
    const catalog=ids.length>CATALOG_READ_AT?state?.threadMetaCatalogMap?.()||{}:null,changed=[],removed=[];
    let ends=new Map();try{ends=shownEnds(ids)}catch(error){log("The thread feed could not read the threads' last turns: "+(error?.message||String(error)))}
    for(const id of ids){
      let record=null;
      try{const entry=entryOf(id,catalog);record=entry&&!entry.archived?recordOf(entry,ends.get(id)||null):null}
      catch(error){log(`The thread feed could not read the thread ${id}: `+(error?.message||String(error)));sent.delete(id);continue}
      if(!record){
        sent.delete(id);if(known.delete(id))removed.push(id);
        if(!exists(id))marks.forget(id);
        continue;
      }
      const key=keyOf(record);if(sent.get(id)?.key===key)continue;
      changed.push([record,key]);
    }
    if(!changed.length&&!removed.length)return;
    seq+=1;
    for(const [record,key] of changed){record.seq=seq;sent.set(record.id,{key,seq});known.add(record.id)}
    lastFrameAt=now();
    send({seq,threads:changed.map(([record])=>record),removed});
  }
  function asked(threadId,kind,turnId=null){
    const id=String(threadId??"");if(!id||!PENDING_ORDER.includes(kind))return;
    const key=`${id}:${turnId||"none"}:${kind}`,count=(askCounts.get(key)||0)+1;
    askCounts.delete(key);askCounts.set(key,count);if(askCounts.size>2000)askCounts.delete(askCounts.keys().next().value);
    asks.set(id,{id:`${key}:${count}`,atMs:now(),turnId:turnId?String(turnId):null});
    touch(id);
  }
  /**
   * A turn the harness ran only to answer the progress of work still running (a Claude Code Monitor wakes Claude for each line it reads,
   * progressWake) ended nothing the window announces, as the classic sends no finished alert for it: the thread's record keeps the unseen
   * mark, the last error and the event of the turn before it. Wakes one after another are one run, and the record shows the end of the turn
   * before the run's first; the run is kept with the feed's marks, so a restart shows the record the same.
   */
  function wake(threadId,turnId){
    const id=String(threadId??""),turn=String(turnId??"");if(!id||!turn||closed)return;
    let before=null;
    try{before=threads.turnEndBefore(id,turn)}catch(error){log(`The thread feed could not read the turn before ${turn} of ${id}: `+(error?.message||String(error)))}
    const held=marks.wakeOf(id);
    marks.keepWake(id,turn,held&&before&&held.turnId===before.id?held.firstTurnId:turn);
    touch(id);
  }
  /** A deleted thread: its seen mark and its wakes go now, whether or not a window takes the feed, and its record leaves the feed. */
  function forget(threadId){
    const id=String(threadId??"");if(!id)return;
    marks.forget(id);touch(id);
  }
  return {
    list,seen,touch,asked,wake,forget,
    /** What a thread is called, an archived one or a helper's too: "" for one without a name, or null for one that is gone. */
    title(threadId){const id=String(threadId??""),thread=threads.feedThread(id),meta=metaOf(id);return thread||catalogRuntime(meta)==="codex"?titleOf({id,thread,meta})??"":null},
    close(){closed=true;clearTimeout(timer);clearImmediate(immediate);timer=null;immediate=null;dirty.clear();reads.clear();for(const stop of stops)try{stop()}catch{}},
  };
}
