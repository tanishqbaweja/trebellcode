import { appendFile, open, readFile, stat } from "node:fs/promises";
import { homedir } from "node:os";
import { join } from "node:path";
import { claudeCompactSummary, claudeMessageText } from "./agent-history-import.mjs";

// Claude Code's own record of a thread's conversation (docs/ui-spec/15-wire.md WIRE-CLAUDE-02). The person can go on with the same
// conversation in a terminal, where it has a name in Claude Code's list and may get messages Trebell did not send. Both are read, and the name
// is written, through Claude Code's own SDK.

const parsed=line=>{if(!line.trim())return [];try{return [JSON.parse(line)]}catch{return []}};
// The sessions of another home than this process's, as the SDK takes them from its host (SessionStore): one file of JSON lines for each, in
// the folder of its project, where Claude Code keeps them.
const filesOf=root=>({
  async load({projectKey,sessionId,subpath}){
    if(subpath)return null;
    const text=await readFile(join(root,projectKey,`${sessionId}.jsonl`),"utf8").catch(()=>null);return text===null?null:text.split("\n").flatMap(parsed);
  },
  append:({projectKey,sessionId},entries)=>appendFile(join(root,projectKey,`${sessionId}.jsonl`),entries.map(entry=>JSON.stringify(entry)+"\n").join("")),
});
// The folder of a project, as Claude Code names it. A long path has a longer rule, which only the SDK knows.
const folderOf=dir=>String(dir||"").replace(/[^a-zA-Z0-9]/g,"-");
/**
 * Claude Code's sessions in one home (the CLAUDE_CONFIG_DIR of a profile, "" for Claude Code's usual one), each by its id and the folder it
 * works in. sdk: loads Claude Code's SDK, only once something is asked of it.
 */
export function claudeSessions(sdk,home=""){
  const own=String(home||"")===String(process.env.CLAUDE_CONFIG_DIR||""),root=join((home||join(homedir(),".claude")).normalize("NFC"),"projects"),from=own?{}:{sessionStore:filesOf(root)};
  const fileOf=(sessionId,dir)=>join(root,folderOf(dir),`${sessionId}.jsonl`),ask=async(name,...given)=>(await sdk())[name](...given);
  return {
    /** How many bytes of a session are written, or null where its file is not at the usual place. */
    size:(sessionId,dir)=>stat(fileOf(sessionId,dir)).then(({size})=>size,()=>null),
    /** What was written after a session's first bytes: its messages of the user's side and its names, or null when they do not end a line. */
    async since(sessionId,dir,bytes){
      const file=await open(fileOf(sessionId,dir));
      try{
        const {size}=await file.stat(),rest=Buffer.alloc(Math.max(0,size-bytes+1)),{bytesRead}=await file.read(rest,0,rest.length,bytes-1);
        if(rest[0]!==10)return null;
        return rest.toString("utf8",1,bytesRead).split("\n").filter(line=>/"type":\s*"(?:user|custom-title)"/.test(line)).flatMap(parsed);
      }finally{await file.close()}
    },
    info:(sessionId,dir)=>ask("getSessionInfo",sessionId,{dir,...from}),
    messages:(sessionId,dir)=>ask("getSessionMessages",sessionId,{dir,includeSystemMessages:false,...from}),
    rename:(sessionId,name,dir)=>ask("renameSession",sessionId,name,{dir,...from}),
  };
}

// ---- The messages a terminal added
const UUID=/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/g;
// Every id of Claude Code's a turn names: its message's, its last reply's, those of messages sent into it, and an import's.
const idsOf=turn=>[turn?.id,turn?.providerMessageId,turn?.providerUserMessageId,...(Array.isArray(turn?.items)?turn.items:[]).map(item=>item?.id)].flatMap(id=>String(id??"").toLowerCase().match(UUID)??[]);
const idOf=message=>String(message?.uuid??"").toLowerCase(),timeOf=message=>Date.parse(message?.timestamp)||0;
const endOf=turn=>Number(turn?.completedAtMs)||(Number(turn?.completedAt)+1)*1000||0;
// What Claude Code itself wrote on the user's side, and its mark for an answer that was stopped.
const CLAUDES_OWN=/^\s*<(?:local-command-(?:stdout|stderr|caveat)|bash-(?:stdout|stderr)|task-notification|system-reminder)\b/,STOPPED=/^\[Request interrupted by user/;
/** What the person typed, of a message as Claude Code keeps it: a command as "/review the parser", a line of its shell mode as "!npm test". */
function typed(text){
  const command=/<command-name>\s*\/?([^<]+?)\s*<\/command-name>/.exec(text),shell=/^\s*<bash-input>([\s\S]*?)<\/bash-input>/.exec(text);
  if(command){const given=/<command-args>([\s\S]*?)<\/command-args>/.exec(text)?.[1].trim();return {text:`/${command[1]}${given?` ${given}`:""}`,command:true}}
  return shell?{text:`!${shell[1].trim()}`,command:true}:{text:CLAUDES_OWN.test(text)||STOPPED.test(text)?"":text,command:false};
}
const MOST_TURNS=100,MOST_CHARS=200_000,OUTSIDE="outside-";
const wordsOf=message=>claudeMessageText(message).slice(0,MOST_CHARS);
// Whether what was written since the last look holds a message the thread does not know.
function saysMore(entries,turns,sent){
  const known=new Set([sent,...(Array.isArray(turns)?turns:[]).flatMap(idsOf)]);
  return entries.some(entry=>entry.type==="user"&&!entry.isSidechain&&!entry.isMeta&&!known.has(idOf(entry))&&typed(wordsOf(entry)).text!=="");
}
const saidWhere=count=>count===1?"This message was sent in Claude Code, outside Trebell Code.":`This message and the ${count===2?"one":count-1} after it were sent in Claude Code, outside Trebell Code.`;
const replyOf=(message,text)=>({type:"agentMessage",id:`assistant-${message.uuid}`,text,phase:null,memoryCitation:null,delivery:null,questions:null});
const noteOf=(message,count)=>({type:"dynamicToolCall",id:`claude-notice:${message.uuid}`,namespace:"agent",tool:saidWhere(count),arguments:{},status:"completed",contentItems:null,success:true,rawOutput:{level:"info"}});
/**
 * What the person and Claude Code said in a thread's conversation outside Trebell Code since the thread's last turn: turns, oldest first, each a
 * message of the person's with the replies to it, and replies, the rest of the thread's newest turn when that was sent outside too. messages: the
 * conversation as Claude Code goes on with it. sent: the id of the message Trebell sent last, which a turn cut off by a restart does not name. A
 * conversation that holds nothing the thread knows says nothing, unless Claude Code compacted it: then it begins anew, and what is later than
 * the thread's last turn is new.
 */
export function addedOutside(messages,turns,sent=null){
  const list=(Array.isArray(messages)?messages:[]).filter(message=>message&&!message.parent_tool_use_id),have=Array.isArray(turns)?turns:[],newest=have.at(-1),nothing={turns:[],replies:[]};
  const known=new Set([sent,...have.flatMap(idsOf)]),its=new Set([sent,...idsOf(newest)]);
  let from=list.findLastIndex(message=>known.has(idOf(message)));
  if(from<0)from=list.findLastIndex(claudeCompactSummary);
  if(!newest||from<0)return nothing;
  // A last turn Claude Code does not name ended before anything was said outside.
  if(!list.some(message=>its.has(idOf(message))))while(from+1<list.length&&timeOf(list[from+1])<=endOf(newest))from++;
  const added=[],replies=[],follows=String(newest.id).startsWith(OUTSIDE);let current=null;
  for(const message of list.slice(from+1)){
    if(message.is_meta===true)continue;const said=wordsOf(message);if(!said)continue;
    if(message.type==="assistant"){
      const reply=replyOf(message,said);
      if(current)Object.assign(current,{items:[...current.items,reply],last:message,replied:true});else if(follows)replies.push(reply);
    }else if(message.type==="user"){
      if(STOPPED.test(said)&&current)current.status="cancelled";
      const {text,command}=typed(said);if(text)added.push(current={message,last:message,command,replied:false,status:"completed",items:[{type:"userMessage",id:`user-${message.uuid}`,clientId:null,content:[{type:"text",text}]}]});
    }
  }
  // A command that Claude Code answered by itself (/model) is no part of the conversation.
  const kept=added.filter(turn=>turn.replied||!turn.command).slice(-MOST_TURNS);
  return {replies,turns:kept.map(({message,last,status,items},index)=>{
    const startedAtMs=timeOf(message),completedAtMs=Math.max(startedAtMs,timeOf(last));
    return {
      id:OUTSIDE+message.uuid,status,startedAtMs,startedAt:Math.floor(startedAtMs/1000),completedAtMs,completedAt:Math.floor(completedAtMs/1000),durationMs:completedAtMs-startedAtMs,error:null,
      providerUserMessageId:message.uuid,providerMessageId:last.uuid,items:index?items:[items[0],noteOf(message,kept.length),...items.slice(1)],
    };
  })};
}

// ---- A thread in step with its record
/**
 * Keeps each Claude Code thread in step with what the person did to its conversation outside Trebell Code. recordOf(thread): the thread's session
 * ({sessions,id,dir}), or null for a thread without one on this computer; metadata(threadId): the thread without its turns; atRest(thread,sending):
 * whether nothing runs in it, and unless sending no message waits to; letGo(threadId): lets the Claude Code that rests between turns go, false
 * while it works; renamed(threadId,name) and added(threadId,turns): tell the open windows.
 *
 * What a thread saw of its record is the server's own note (marks, claude-record-marks.mjs), under the session's id: bytes, how much was read; name,
 * the one the session had, null for none; untold, that the thread's own name still has to go there; and sent, the message Trebell sent last. A
 * thread brought in from Claude Code's history knows the name its session had then.
 */
export function claudeOutside({threads,marks,metadata,recordOf,atRest,letGo,renamed,added,log=()=>{}}){
  const seenOf=thread=>{const seen=thread?marks.of(thread.id):null;return seen?.id===thread?.providerSessionId&&seen?seen:{name:thread?.providerMeta?.historyImport?.name}};
  function keep(thread,patch){
    const now=metadata(thread.id);if(now?.providerSessionId===thread.providerSessionId)marks.keep(thread.id,{...seenOf(now),...patch,id:thread.providerSessionId});
  }
  // One thing at a time for each thread, in the order it was asked.
  const last=new Map();
  function inTurn(threadId,run){
    const next=(last.get(threadId)??Promise.resolve()).then(run).catch(error=>log(`Claude Code's record of thread ${threadId}: ${error?.message||error}`)).finally(()=>{if(last.get(threadId)===next)last.delete(threadId)});
    last.set(threadId,next);return next;
  }
  async function tell(threadId){
    const thread=metadata(threadId),record=recordOf(thread);if(!record||!thread.name)return;
    // Claude Code has nothing to name until the session's first message is written.
    const told=await record.sessions.rename(record.id,thread.name,record.dir).then(()=>true,()=>false);keep(thread,told?{name:thread.name,untold:false}:{untold:true});
  }
  async function take(threadId,sending){
    const thread=metadata(threadId),record=thread&&atRest(thread,sending)?recordOf(thread):null;if(!record)return;
    const {sessions,id,dir}=record,seen=seenOf(thread),size=await sessions.size(id,dir);if(size!==null&&size===seen.bytes)return;
    // Only what was written since the last look is read. The first look, and one with a message the thread does not know, asks for all of it.
    const since=size!==null&&seen.bytes<size?await sessions.since(id,dir,seen.bytes):null;
    const info=since?{customTitle:since.findLast(entry=>entry.type==="custom-title")?.customTitle??seen.name}:await sessions.info(id,dir);if(!info)return;
    const bytes=size??(Number(info.lastModified)||0);if(bytes===seen.bytes)return;
    const theirs=String(info.customTitle??"").trim()||null,ours=metadata(threadId)?.name??null;let untold=seen.untold===true;
    // Another name than the one the session had was given there. The first look cannot tell which of two names came later, so the thread keeps its own.
    if(!untold&&theirs&&theirs!==ours&&theirs!==seen.name&&(seen.name!==undefined||!ours))renamed(threadId,threads.rename(threadId,theirs)?.name??null);
    else if(!theirs&&ours&&seen.name===undefined&&!thread.providerMeta?.historyImport)untold=true;
    if(!since||saysMore(since,threads.peek(threadId)?.turns,seen.sent)){
      const messages=await sessions.messages(id,dir),turns=threads.peek(threadId)?.turns??[],more=addedOutside(messages,turns,seen.sent);
      if(more.turns.length||more.replies.length){
        // Claude Code goes on with the whole conversation once it opens it again. The next look finds what this one leaves.
        if(!atRest(metadata(threadId),sending)||!await letGo(threadId))return;
        const newest=turns.at(-1),longer=more.replies.length?[{...newest,items:[...newest.items,...more.replies],providerMessageId:more.replies.at(-1).id.slice("assistant-".length)}]:[];
        added(threadId,threads.putEndedTurns(threadId,[...longer,...more.turns]));
      }
    }
    keep(thread,{bytes,name:theirs,untold});
  }
  return {
    /** Takes in what was done to a thread outside Trebell Code, when nothing runs in it. sending: its next message waits for this. */
    look:(threadId,{sending=false}={})=>inTurn(threadId,()=>take(threadId,sending)),
    /** The person named the thread: Claude Code's list gets the name too. */
    named:threadId=>inTurn(threadId,()=>tell(threadId)),
    /** A turn of the thread ended: a name its session does not have yet goes there. */
    ended(threadId){const thread=metadata(threadId),seen=seenOf(thread);if(thread?.name&&(seen.untold||seen.name===undefined))void inTurn(threadId,()=>tell(threadId))},
    /** The thread is gone. */
    forget:threadId=>marks.forget(threadId),
    /** Trebell sent a message under this id. */
    sent(threadId,id){const thread=metadata(threadId);if(thread)keep(thread,{sent:id})},
  };
}
