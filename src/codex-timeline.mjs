import { attachmentName } from "./attachment-line.mjs";
import { codexMessageAsTyped } from "./codex-goal-start.mjs";
import { codexPause } from "./codex-limits.mjs";
import { codexErrorNotice, codexTurnFailure, splitCodexAttachmentText } from "./codex-messages.mjs";
import { createCodexTurnUsage } from "./codex-turn-usage.mjs";
import { LIVE_TOOL_OUTPUT_LIMIT } from "./native-command-output.mjs";
import { SETTLED_ITEM_STATUSES } from "./item-status.mjs";
import { guardianActionSummary } from "./guardian-review.mjs";
import { codexHookLines, codexWarning } from "./codex-notes.mjs";
import { stepChanges } from "./step-changes.mjs";
import { stepCommand } from "./step-command.mjs";
import { shownAddress, stepCall, webSearch } from "./step-meaning.mjs";
import { createContextRoom } from "./thread-compactions.mjs";
import { diffChanges, withTurnChanges } from "./turn-changes.mjs";
import { keptPlanSteps } from "./turn-plan.mjs";

// Codex's own turns, items and notifications in the timeline wire (docs/ui-spec/15-wire.md WIRE-CODEX-01): what the server follows of a
// Codex thread (src/codex-threads.mjs) reaches the new UI in the frames every other harness's turns come in. Nothing here talks to Codex or
// to a window: what Codex said goes in, frames come out.
//
// Codex numbers no piece of text, so the timeline keeps each open item's text and gives every delta the offset it starts at. Codex's items
// keep their own ids.

const list=value=>Array.isArray(value)?value:[];
const text=value=>String(value??"");
const seconds=ms=>Math.floor(ms/1000);

// ---- One item
// A message Codex wrote is a segment of the turn's text. Codex names most of them: what it writes on its way, or the answer. The words of
// one it did not name are settled by what comes after it (phase null: not known yet).
const SEGMENT_PHASE={commentary:"commentary",partial_answer:"commentary",final_answer:"final"};
const segment=(id,words,phase)=>({type:"textSegment",id,phase,text:words,reply:null,superseded:null});

// The person's message as they typed it, with the files that went with it. Codex holds each file as a line under the text, and an image or a
// recording as an item too: each shows once, by the name it was attached under. typed: what Trebell keeps of what was typed (codex-goal-start).
function personMessage(item,typed){
  const parts=list(item.content),words=[],files=new Map();
  const file=(type,path,name=null)=>{const known=files.get(path);if(!known||known.type==="mention"&&type!=="mention")files.set(path,{type,path,name:name||known?.name||attachmentName(path)})};
  for(const part of parts){
    if(part?.type==="text"){
      const split=splitCodexAttachmentText(part.text);
      if(split.text!==""||!split.paths.length)words.push(split.text);
      for(const path of split.paths)file("mention",path);
    }else if((part?.type==="localImage"||part?.type==="localAudio"||part?.type==="mention")&&part.path)file(part.type,text(part.path),part.name?text(part.name):null);
    // An image that came from another app has no file here to show.
    else if(part?.type==="image"||part?.type==="audio")words.push(part.type==="image"?"[Image]":"[Recording]");
  }
  const said=codexMessageAsTyped(words.join("\n"),typed);
  return {type:"userMessage",id:text(item.id),content:[...(said||!files.size?[{type:"text",text:said}]:[]),...files.values()],...(item.clientId?{clientId:text(item.clientId)}:{})};
}

// A message sent into a running turn has an id of its own, made of the window's id for it: it shows before Codex says that it read it, and reads the
// same afterwards.
const steerId=clientId=>"steer-"+text(clientId);
// What can come in a turn before the message that opens it. Any message after the turn's own work was sent into it.
const AHEAD=new Set(["hookPrompt","contextCompaction"]);

// What a tool answered, as the parts a call of a window's tool answers with.
const answerParts=output=>typeof output==="string"?[{type:"inputText",text:output}]:list(output).map(part=>part?.type==="input_text"?{type:"inputText",text:text(part.text)}:part?.type==="input_image"?{type:"inputImage",imageUrl:text(part.image_url)}:part).filter(part=>part?.type);

/** A notice of a turn: what Codex itself tells the person, in its place among the steps (WIRE-SHAPE-02). */
export const noticeItem=(id,title,tone="info",without=null)=>({type:"notice",id,title,tone,...(without?{without}:{})});
// What Trebell keeps of a turn that Codex does not: its notices, and what Codex asked with the person's answer (REQUEST-KEPT-01).
const isKept=item=>item.type==="notice"||item.type==="question";

// A web search of Codex's: a search, a page of it opened, or a look for something in that page.
function webStep(item){
  const {type,url,pattern,query,queries,sources}=item.action??{},page=/^(?:open_?page|find_?in_?page)$/i.test(text(type))?text(url):"";
  if(!page)return webSearch({...item,status:"completed"},text(item.query||query||list(queries)[0]||url||pattern),item.results??sources);
  const does=pattern?{act:"look",text:text(pattern),folder:shownAddress(page),url:page}:{act:"page",what:shownAddress(page),url:page};
  return {type:"dynamicToolCall",id:item.id,namespace:"",tool:"Open page",arguments:{},status:"completed",does};
}

// What a Codex turn does with its helpers: gives one a task, writes to one, waits for them, ends one. What each came back with is the answer.
function helperStep(item){
  const {prompt=null,receiverThreadIds,agentsStates}=item,ids=list(receiverThreadIds),call=tool=>stepCall({type:"dynamicToolCall",id:item.id,namespace:"",tool,arguments:prompt?{prompt}:{},status:item.status??"completed",contentItems:null,rawOutput:Object.values(agentsStates??{}).map(state=>text(state?.message).trim()).filter(Boolean).join("\n\n")||null});
  switch(item.tool){
    case "spawnAgent":return call("Spawn agent");
    case "wait":return {...call("Wait for agents"),does:{act:"helpers",count:Math.max(1,ids.length)}};
    case "closeAgent":return {...call("Close agent"),does:{act:"dismiss"}};
    default:{const said=call("Message agent"),what=text(prompt).trim().split("\n")[0].slice(0,200);return what?{...said,does:{act:"tell",what}}:said}
  }
}

// The kinds Codex gives no status: their start and their end say it (start, codexItem).
const UNSTATED=new Set(["webSearch","imageView","imageGeneration","sleep"]);
const CHANGE={
  // Codex waits before it looks again (at a command it started, a run elsewhere).
  sleep:item=>({type:"dynamicToolCall",id:item.id,namespace:"",tool:`Wait ${Math.max(1,Math.round(Number(item.durationMs||0)/1000))} s`,arguments:{},status:"completed"}),
  commandExecution:item=>({...item,command:text(item.command),aggregatedOutput:item.aggregatedOutput??null,exitCode:item.exitCode??null,...stepCommand(item)}),
  fileChange:item=>({...item,changes:stepChanges(item)??[]}),
  mcpToolCall:stepCall,
  dynamicToolCall:item=>stepCall({...item,namespace:item.namespace??"",contentItems:item.contentItems??null}),
  functionCallOutput:item=>stepCall({type:"dynamicToolCall",id:item.id,namespace:item.namespace??"",tool:text(item.name),contentItems:answerParts(item.output),status:"completed"}),
  webSearch:webStep,
  collabAgentToolCall:helperStep,
  imageView:item=>({...item,status:"completed"}),
  // The picture itself stays in Codex's store: the file it saved is what the window shows.
  imageGeneration:item=>({type:"imageGeneration",id:item.id,...(item.savedPath?{path:text(item.savedPath)}:{}),...(item.revisedPrompt?{prompt:text(item.revisedPrompt)}:{}),status:item.failure?"failed":"completed"}),
  hookPrompt:item=>noticeItem(text(item.id),list(item.fragments).map(fragment=>text(fragment?.text)).filter(Boolean).join("\n")||"A hook added to the conversation."),
};

/**
 * A Codex item as the timeline gives it (WIRE-SHAPE-02). phase: how to read a message Codex gave no phase; typed: see personMessage. A kind
 * nothing here knows passes as it is, and the window shows it by its name.
 */
export function codexItem(item,{phase=null,typed=null}={}){
  if(item?.type==="agentMessage")return segment(text(item.id),text(item.text),SEGMENT_PHASE[item.phase]??phase);
  if(item?.type==="userMessage")return personMessage(item,typed);
  // The parts of a thought in the order they read: what Codex sums up, then what the model wrote.
  if(item?.type==="reasoning")return {type:"reasoning",id:text(item.id),summary:[],content:[...list(item.summary),...list(item.content)].map(text)};
  return CHANGE[item?.type]?.(item)??{...item};
}

/** A turn's items. Of the messages Codex gave no phase, the last is the answer of a turn that ended (open: not known yet) and the others are not. */
export function codexItems(items,{ended=true,typed=null}={}){
  const given=list(items),last=given.findLast(item=>item?.type==="agentMessage")?.id;let opens=true;
  return given.filter(item=>item?.id!=null&&item.type).map(item=>{
    const steered=item.type==="userMessage"&&!opens&&item.clientId;if(!AHEAD.has(item.type))opens=false;
    return codexItem(steered?{...item,id:steerId(item.clientId)}:item,{typed,phase:item.id!==last?"commentary":ended?"final":null});
  });
}

// ---- One turn
const TURN_STATUS={inProgress:"inProgress",completed:"completed",failed:"failed",interrupted:"cancelled"};

// Codex words an error as a line of a log. Here it stands alone, so it reads as sentences.
function asSentences(words){
  const said=words.replace(/[.\s]*\s·\s/g,". ");return /^[a-z]+ /.test(said)?said[0].toUpperCase()+said.slice(1):said;
}
/**
 * Why a turn failed, in the classic's words, and whether a used-up allowance did it, with what is known of that (limit); null for one that
 * did not fail. Too many requests in a short time is no used-up allowance, whatever the classic calls it.
 */
export function codexTurnError(turn){
  const failure=codexTurnFailure(turn),pause=codexPause(turn?.error);
  if(failure)return {message:asSentences(pause==="rate"?failure.message:failure.title),...(pause==="plan"?{usageLimit:true,...(turn.error.limit?{limit:turn.error.limit}:{})}:{})};
  // A stopped turn says why only when something other than the person stopped it (a hook, the app-server's end).
  return turn?.status!=="completed"&&turn?.error?.message?{message:text(turn.error.message)}:null;
}

/** What Codex keeps nothing of a turn, for a note of it that goes back into codexTurn as extra: its Thinking level, Codex's own diff of it, and what its compactions freed. */
export function codexTurnNotes({changes=null,effort=null,items=[]}={}){
  const rooms=list(items).filter(item=>item.type==="contextCompaction"&&item.context).map(item=>[item.id,item.context]);
  return {...(effort?{effort}:{}),...(changes?{changes}:{}),...(rooms.length?{rooms:Object.fromEntries(rooms)}:{})};
}
/** A stored turn as a page of turns gives it. */
export function codexTurn(turn,{typed=null,extra:{rooms={},...extra}={}}={}){
  const status=TURN_STATUS[turn?.status]??"completed",startedAt=turn?.startedAt??null,items=codexItems(turn?.items,{ended:status!=="inProgress",typed});
  return withTurnChanges({
    id:text(turn?.id),status,startedAt,startedAtMs:startedAt===null?null:startedAt*1000,completedAt:turn?.completedAt??null,durationMs:turn?.durationMs??null,error:codexTurnError(turn),
    ...(turn?.itemsView&&turn.itemsView!=="full"?{itemsView:turn.itemsView}:{}),...extra,items:items.map(item=>rooms[item.id]?{...item,context:rooms[item.id]}:item),
  });
}

/** A Codex thread's status as the timeline gives it: one Codex has not loaded is idle. */
export const codexThreadStatus=status=>status?.type==="active"?{type:"active",...(list(status.activeFlags).length?{activeFlags:status.activeFlags}:{})}:{type:status?.type==="systemError"?"systemError":"idle"};

// What a retry of Codex's own says: why, and how often it has tried.
function retryWords(params){
  const {message,retry}=codexErrorNotice(params);
  return retry&&message!==text(params.error?.message)?`${message.replace(/[.\s]+$/,"")}. Codex tries again, ${retry.attempt} of ${retry.maxAttempts}.`:message;
}

// What Codex says of the model a turn runs on, in a sentence. Its opaque moderation data is never shown.
const plainWords=value=>text(value).replace(/([a-z0-9])([A-Z])/g,"$1 $2").replace(/[_-]+/g," ").trim().toLowerCase();
const MODEL_NOTICES={
  "model/rerouted":({fromModel,toModel,reason})=>fromModel&&toModel?`Codex moved this turn from ${fromModel} to ${toModel}${reason?` (${plainWords(reason)})`:""}.`:"",
  "model/safetyBuffering/updated":({model,showBufferingUi,fasterModel})=>showBufferingUi?`Codex checks${model?` ${model}'s`:" the"} answer for safety before it shows it.${fasterModel?` ${fasterModel} would answer sooner.`:""}`:"The safety check of this answer is done.",
  "model/verification":({verifications})=>list(verifications).length?`Codex checked your account for this model: ${[...new Set(verifications.map(plainWords))].slice(0,6).join(", ")}.`:"",
};

// The warnings each thread's Codex gave, by thread: its app-server starts anew each time the thread is used again, and warns again.
const SAID=new Map(),SAID_THREADS=200;

// ---- A thread that is followed
/**
 * The turns of one thread as Codex streams them. take(message) gives the frames one Codex notification makes, in order. env: what a plan's
 * words are cleaned of secrets with; typed(turnId): what Trebell keeps of what the person typed for that turn's first message.
 */
export function createCodexTimeline({threadId,now=()=>Date.now(),env=process.env,typed=()=>null}={}){
  // The turn that runs, else the last one that ended here: a late word on it still finds it.
  let turn=null;
  const usage=createCodexTurnUsage(),room=createContextRoom();
  // Notices that came while no turn ran wait for the next one, and so does what its start will not say (expect).
  let waiting=[],expected={},warnings=0;
  // The MCP servers that are starting, as Codex says. Until a turn has done anything, they are what it can be waiting for.
  const servers=new Set();
  // Codex tells of the message that started a turn just after the turn's start. A window gets the two as one, as from every harness, so its
  // own message never stands beside a turn that does not have it yet. Until then the start is not said.
  let unsaid=false;
  const frame=(method,params)=>({method,params:{threadId,...params}});
  const inTurn=(method,params)=>frame(method,{turnId:turn.id,...params});

  const wireItem=entry=>entry.open&&entry.startedAtMs?{...entry.item,startedAtMs:entry.startedAtMs}:entry.item;
  // What the turn did to files is said once it ended: by Codex's own diff of it, which counts what a command changed too, else by its edits.
  const wireTurn=()=>withTurnChanges({
    id:turn.id,status:turn.status,startedAt:seconds(turn.startedAtMs),startedAtMs:turn.startedAtMs,completedAt:turn.completedAtMs?seconds(turn.completedAtMs):null,durationMs:turn.durationMs,
    error:turn.error,model:turn.model,...(turn.modelLabel?{modelLabel:turn.modelLabel}:{}),...(turn.effort?{effort:turn.effort}:{}),permissionProfile:turn.permissionProfile,...(turn.plan?{plan:turn.plan}:{}),...(turn.retries.length?{retries:turn.retries}:{}),...(turn.changes&&turn.status!=="inProgress"?{changes:turn.changes}:{}),...(turn.wentOn?{wentOn:true}:{}),items:[...turn.entries.values()].map(wireItem),
  });
  function begin(id,{startedAt=null,startedAtMs=null,model=null,modelLabel=null,effort=null,permissionProfile=null,seen=true}={}){
    const at=now(),said=startedAtMs??(startedAt?startedAt*1000:null);
    // Codex says when in whole seconds. One that started just now started now.
    turn={id:text(id),status:"inProgress",startedAtMs:said!==null&&Math.abs(at-said)>2000?said:at,completedAtMs:null,durationMs:null,error:null,lastError:null,model,modelLabel,effort,permissionProfile,plan:null,retries:[],changes:null,phase:null,entries:new Map(),whole:seen,unnamed:null,held:null,wentOn:false};
    expected={};unsaid=false;
  }
  // The turn's start with the items it has by now, then the notices that waited for it. Nothing once it was said.
  function opened(){
    if(!unsaid)return [];
    unsaid=false;const early=waiting;waiting=[];
    return [frame("turn/started",{turn:wireTurn()}),phase(atWork()),...early.flatMap(item=>notice(item.id,item.title,item.tone,item.without))];
  }
  const phase=value=>{turn.phase=value;return inTurn("trebell/turn/phase",{phase:value})};
  const atWork=()=>({kind:"working",startedAtMs:turn.startedAtMs,...(servers.size?{servers:[...servers]}:{})});
  function serverStart(name,starting){
    if(!name||servers.has(name)===starting)return [];
    if(starting)servers.add(name);else servers.delete(name);
    return turn?.status==="inProgress"&&!unsaid&&!turn.held&&!worked()?[phase(atWork())]:[];
  }
  /** Whether the running turn did anything besides taking its message. */
  const worked=()=>Boolean(turn&&[...turn.entries.values()].some(entry=>!["userMessage","notice"].includes(entry.item.type)));
  // The turn goes on with another model, picked by the person or by Codex: the line of the turn says so at once.
  function another(model,modelLabel){
    turn.model=text(model);turn.modelLabel=modelLabel;const said=phase(turn.phase??{kind:"working",startedAtMs:turn.startedAtMs});
    return [{...said,params:{...said.params,model:turn.model,modelLabel}}];
  }
  const running=id=>turn!==null&&turn.status==="inProgress"&&turn.id===text(id);
  // A request Codex sends again by itself (WIRE-RETRY-01): one wait, whatever it says of it, until Codex goes on with the turn or it ends.
  const waits=()=>turn.retries.at(-1)?.state==="running"?turn.retries.at(-1):null;
  const kept=retry=>{turn.retries=[...turn.retries.filter(entry=>entry.id!==retry.id),retry].slice(-50);return [inTurn("trebell/turn/retry",{retry})]};
  const settleRetry=state=>{const retry=waits();return retry?kept({...retry,state,updatedAtMs:Math.max(now(),retry.updatedAtMs+1)}):[]};
  const onward=()=>settleRetry("recovered");

  // A message with no phase of its own stays open until what follows it says what it was.
  function name(kind){
    const entry=turn.unnamed;if(!entry)return [];
    turn.unnamed=null;if(entry.item.phase===kind)return [];
    entry.open=false;entry.item={...entry.item,phase:kind};
    return [inTurn("item/completed",{item:entry.item,completedAtMs:entry.completedAtMs})];
  }
  function start(item,startedAtMs=null){
    // Codex's clock runs beside the server's: no step begins before its turn does.
    const at=Math.max(startedAtMs??now(),turn.startedAtMs),wire=codexItem(item,{typed:()=>typed(turn.id)}),entry={item:wire,open:true,startedAtMs:at,completedAtMs:null,parts:[],phase:wire.phase??null};
    const frames=item.type==="userMessage"?[]:name("commentary");
    turn.entries.set(wire.id,entry);
    // What streams starts empty, and what it already held comes as its first piece.
    const first=[];
    if(wire.type==="textSegment"||wire.type==="plan"){entry.item={...wire,text:"",...(wire.type==="textSegment"?{phase:null}:{})};if(wire.text)first.push(...grow(entry,"text",wire.text))}
    else if(wire.type==="reasoning"){entry.item={...wire,content:[]};wire.content.forEach((part,index)=>first.push(...thought(entry,index<list(item.summary).length?`s${index}`:`c${index-list(item.summary).length}`,part)))}
    else if(wire.type==="commandExecution"&&wire.aggregatedOutput===null)entry.item={...wire,aggregatedOutput:""};
    else if(wire.type==="contextCompaction"||UNSTATED.has(item.type))entry.item={...wire,status:"inProgress"};
    if(wire.type==="contextCompaction")room.begin({id:wire.id});
    return [...frames,inTurn("item/started",{item:first.length?{...entry.item,...(wire.type==="reasoning"?{content:[]}:{text:""})}:entry.item,startedAtMs:at}),...first];
  }
  // A piece of text at the end of what the item holds.
  function grow(entry,field,delta){
    if(!delta)return [];
    const held=text(entry.item[field]),offset=held.length;entry.item={...entry.item,[field]:held+delta};
    return [inTurn("item/agentMessage/delta",{itemId:entry.item.id,offset,delta})];
  }
  // A piece of a thought. Codex counts its own summaries and the model's raw words apart, and the window has one row of parts.
  function thought(entry,part,delta){
    if(!entry.parts.includes(part))entry.parts.push(part);
    const contentIndex=entry.parts.indexOf(part),content=[...entry.item.content];while(content.length<=contentIndex)content.push("");
    const offset=content[contentIndex].length;content[contentIndex]+=delta;entry.item={...entry.item,content};
    return delta?[inTurn("item/reasoning/textDelta",{itemId:entry.item.id,contentIndex,offset,delta})]:[];
  }
  // The open item a delta is for. One whose start was never seen (the thread was joined in the middle of it) begins here: its earlier words
  // come with its end.
  function streamed(itemId,type){
    const id=text(itemId),held=turn.entries.get(id);
    if(held)return {entry:held,frames:[]};
    const frames=start({type,id,...(type==="agentMessage"?{text:"… "}:type==="plan"?{text:"… "}:type==="reasoning"?{content:[]}:{command:"",status:"inProgress"})});
    return {entry:turn.entries.get(id),frames};
  }
  function complete(item,completedAtMs=null){
    const at=completedAtMs??now(),id=text(item.id),held=turn.entries.get(id),streamed=text(held?.item.text),frames=held?[]:item.type==="userMessage"?[]:name("commentary");
    let wire=codexItem(item,{typed:()=>typed(turn.id)});
    if(wire.type==="contextCompaction"){const context=room.end({},{id});wire={...wire,status:"completed",...(context?{context}:{})}}
    // The parts keep the places they streamed in.
    if(wire.type==="reasoning"&&held?.parts.length){
      const given=new Map([...list(item.summary).map((part,index)=>[`s${index}`,text(part)]),...list(item.content).map((part,index)=>[`c${index}`,text(part)])]);
      const order=[...held.parts.filter(part=>given.has(part)),...[...given.keys()].filter(part=>!held.parts.includes(part))];wire={...wire,content:order.map(part=>given.get(part))};
    }
    const entry=held??{startedAtMs:at,parts:[]};entry.item=wire;entry.phase=wire.phase??null;entry.completedAtMs=at;turn.entries.set(id,entry);
    if(wire.type==="textSegment"&&wire.phase===null){
      turn.unnamed=entry;
      // Its last words show now. What kind of text it was comes with what follows, so it stays open.
      if(wire.text.startsWith(streamed)){
        entry.open=true;const rest=wire.text.slice(streamed.length);
        return [...frames,...(held?[]:[inTurn("item/started",{item:{...wire,text:""},startedAtMs:at})]),...(rest?[inTurn("item/agentMessage/delta",{itemId:id,offset:streamed.length,delta:rest})]:[])];
      }
      // The words that streamed were not all of it (its start was missed): the whole text replaces them at once.
      entry.item={...wire,phase:"commentary"};
    }
    entry.open=false;
    return [...frames,inTurn("item/completed",{item:entry.item,completedAtMs:at})];
  }
  // Codex told of a message: the one that opens the turn, or one it read into it, which can stand there waiting already.
  const opens=()=>![...turn.entries.values()].some(({item})=>item.type!=="notice"&&item.type!=="contextCompaction");
  const asSent=item=>item?.type==="userMessage"&&item.clientId&&!turn.entries.has(text(item.id))&&!opens()?{...item,id:steerId(item.clientId)}:item;
  /** A message a window sent into the running turn, which Codex has and tells of once it reads it: after the step that runs, however long that takes. */
  function sentIn({clientId,input}){
    if(turn?.status!=="inProgress"||!clientId||turn.entries.has(steerId(clientId)))return [];
    const at=now(),first=opened(),item={...personMessage({id:steerId(clientId),clientId,content:input},null),waits:true};
    turn.entries.set(item.id,{item,open:false,startedAtMs:at,completedAtMs:at,parts:[]});return [...first,inTurn("item/completed",{item,completedAtMs:at})];
  }
  // A turn that ends before Codex read such a message never will: the person gets it back.
  function neverRead(){
    return [...turn.entries.values()].filter(entry=>entry.item.waits).map(entry=>{
      const {waits:_,...item}=entry.item,notSent=`Not sent: Codex had not read this message when the turn ${turn.status==="cancelled"?"was stopped":"ended"}.`;
      entry.item={...item,notSent};return inTurn("item/notSent",{itemId:item.id,notSent});
    });
  }
  function notice(id,words,tone="info",without=null){
    if(!words)return [];
    const item=noticeItem(id,words,tone,without);
    if(!turn||turn.status!=="inProgress"||unsaid){waiting=[...waiting.filter(held=>held.id!==id),item].slice(-20);return []}
    const held=turn.entries.get(id),at=now();
    turn.entries.set(id,{item,open:false,startedAtMs:held?.startedAtMs??at,completedAtMs:at,parts:[]});
    return [inTurn("item/completed",{item,completedAtMs:at})];
  }
  // Whether this turn, or the one that comes, says these words already.
  const told=words=>[...waiting,...(turn?.status==="inProgress"?[...turn.entries.values()].map(entry=>entry.item):[])].some(item=>item.type==="notice"&&item.title===words);
  // What holds for the whole thread is said once in it, for as long as Trebell runs.
  function once(words,tone){
    const said=SAID.get(threadId)??new Set();if(!words||said.has(words))return [];
    said.add(words);SAID.delete(threadId);SAID.set(threadId,said);if(SAID.size>SAID_THREADS)SAID.delete(SAID.keys().next().value);
    return notice(`warning-${now()}-${++warnings}`,words,tone);
  }
  /** Puts a question Codex asked into the turn that runs, or how it stands now, in its place. */
  function keep(item){
    if(turn?.status!=="inProgress")return [];
    const held=turn.entries.get(item.id),at=now(),waits=item.state==="waiting";
    turn.entries.set(item.id,{item,open:waits,startedAtMs:held?.startedAtMs??at,completedAtMs:waits?null:at,parts:[]});
    return [...opened(),waits?inTurn("item/started",{item,startedAtMs:held?.startedAtMs??at}):inTurn("item/completed",{item,completedAtMs:at})];
  }
  // The item a notice came after, but for others that Trebell keeps, or null when it came first: where a later read puts it back.
  function before(noticeId){
    let last=null;
    for(const [id,entry] of turn.entries){if(id===text(noticeId))break;if(!isKept(entry.item))last=id}
    return last;
  }
  // Codex ended the turn for want of room, and it is to go on by itself: it runs on for the windows, waiting, until it does (letGo).
  function hold(given,{message,retryAtMs}){
    const at=now(),frames=[...opened(),...name("commentary")];turn.held=given;
    // Nothing of it works meanwhile: what the failure cut off reads stopped.
    for(const entry of turn.entries.values())if(entry.open){
      entry.open=false;entry.completedAtMs=at;if(typeof entry.item.status==="string"&&!SETTLED_ITEM_STATUSES.has(entry.item.status))entry.item={...entry.item,status:"stopped"};
      frames.push(inTurn("item/completed",{item:entry.item,completedAtMs:at}));
    }
    const held=waits();
    return [...frames,...kept(held?{...held,message,retryAtMs,updatedAtMs:Math.max(at,held.updatedAtMs+1)}:{id:`retry-${turn.retries.length+1}`,message,state:"running",afterItemId:[...turn.entries.keys()].at(-1)??null,startedAtMs:at,updatedAtMs:at,retryAtMs})];
  }
  /** Ends the turn that waits: Codex goes on in a turn after it ("wentOn"), the person stopped it ("stopped"), or it failed as Codex said ("failed"). */
  function letGo(how){
    const given=turn?.held;if(!given)return [];
    turn.held=null;turn.wentOn=how==="wentOn";if(turn.wentOn)return end({...given,status:"completed",error:null});
    // Codex has said that the thread rests, which was kept back while the turn waited.
    return [...end(how==="failed"?given:{...given,status:"interrupted",error:null}),frame("thread/status/changed",{status:{type:"idle"}})];
  }
  function end(given){
    const at=now(),frames=[...opened(),...name("final"),...settleRetry(given?.status==="completed"?"recovered":"stopped")];
    turn.status=TURN_STATUS[given?.status]??"completed";if(turn.status==="inProgress")turn.status="completed";
    turn.completedAtMs=at;turn.durationMs=given?.durationMs??Math.max(0,at-turn.startedAtMs);turn.phase=null;
    turn.error=codexTurnError(given?.status==="failed"&&!given.error&&turn.lastError?{...given,error:turn.lastError}:given);
    // Codex ends its steps before its turn. One a Stop or a failure cut off reads stopped, as with every harness.
    for(const entry of turn.entries.values()){
      if(entry.open&&typeof entry.item.status==="string"&&!SETTLED_ITEM_STATUSES.has(entry.item.status)){
        const {awaitingApproval:_,...item}=entry.item;entry.item={...item,status:turn.status==="completed"?"completed":"stopped"};
      }
      // Words cut off in the middle are the last the person got: they stay in view, unless Codex called them a step on its way.
      if(entry.open&&entry.item.type==="textSegment")entry.item={...entry.item,phase:entry.phase??"final"};
      entry.open=false;
    }
    return [...frames,...neverRead(),frame("turn/completed",{turn:wireTurn()})];
  }

  const DELTAS={
    "item/agentMessage/delta":["agentMessage",(entry,params)=>grow(entry,"text",text(params.delta))],
    "item/plan/delta":["plan",(entry,params)=>grow(entry,"text",text(params.delta))],
    "item/reasoning/summaryTextDelta":["reasoning",(entry,params)=>thought(entry,`s${Number(params.summaryIndex)||0}`,text(params.delta))],
    "item/reasoning/textDelta":["reasoning",(entry,params)=>thought(entry,`c${Number(params.contentIndex)||0}`,text(params.delta))],
    "item/commandExecution/outputDelta":["commandExecution",(entry,params)=>{
      // The window keeps as much of a running command's output as of any harness's. All Codex kept of it comes with the command's end.
      const held=text(entry.item.aggregatedOutput),delta=text(params.delta).slice(0,Math.max(0,LIVE_TOOL_OUTPUT_LIMIT-held.length));if(!delta)return [];
      entry.item={...entry.item,aggregatedOutput:held+delta};
      return [inTurn("item/commandExecution/outputDelta",{itemId:entry.item.id,offset:held.length,delta})];
    }],
  };
  // How full the context is after a compaction of this turn, once Codex says it.
  function freed(read){
    const entry=read&&turn?turn.entries.get(read.place.id):null;if(!entry)return [];
    entry.item={...entry.item,context:read.context};return [inTurn("item/completed",{item:entry.item,completedAtMs:entry.completedAtMs??now()})];
  }
  function progress(itemId,change){
    const entry=turn.entries.get(text(itemId));if(!entry?.open)return [];
    entry.item={...entry.item,...change};return [inTurn("item/tool/progress",{item:entry.item})];
  }

  function take({method,params={}}={}){
    const turnId=params.turnId??params.turn?.id;
    if(method==="turn/started"&&params.turn?.id){
      if(running(turnId))return [];
      const over=letGo("wentOn"),{message=false,...fields}=expected;begin(turnId,{startedAt:params.turn.startedAt,...fields});unsaid=true;
      return message?over:[...over,...opened()];
    }
    if(method==="thread/status/changed")return turn?.held&&params.status?.type==="idle"?[]:[frame("thread/status/changed",{status:codexThreadStatus(params.status)})];
    if(method==="mcpServer/startupStatus/updated")return [...serverStart(text(params.name),params.status==="starting"),...(params.trebellThreadNotice?notice(`mcp-start-${text(params.name)}`,text(params.trebellThreadNotice),"warning"):[])];
    // What Codex's own reviewer let through needs no word: the step itself shows. A refusal, or no answer in time, is why a step is missing.
    if(method==="item/autoApprovalReview/completed"){
      const {status,rationale}=params.review||{},step=guardianActionSummary(params.action||{});
      return status==="denied"?notice(`review-${text(params.reviewId)}`,`Codex's reviewer refused: ${step}.${text(rationale)?` ${text(rationale)}`:""}`,"warning")
        :status==="timedOut"?notice(`review-${text(params.reviewId)}`,`Codex's reviewer gave no answer in time, so this did not run: ${step}.`,"warning"):[];
    }
    if(method==="autoApprovalReview/strictReviewRequired")return notice(`strict-review-${text(params.turnId)}`,"Codex checks this turn's steps more closely, so some of them take longer.");
    // Codex says these again with each start of its app-server, and a hook with each step it runs for.
    if(method==="warning"||method==="guardianWarning"||method==="configWarning"||method==="deprecationNotice")return once(codexWarning(params,env),"warning");
    if(method==="hook/completed"){const said=codexHookLines(params.run,env);return said&&!told(said.words)?notice(`hook-${text(params.run.id)}`,said.words,said.tone):[]}
    if(method==="thread/tokenUsage/updated"&&params.tokenUsage){
      const last=params.tokenUsage.last,total=usage.update({threadId,turnId,tokenUsage:params.tokenUsage,running:running(turnId)})??last,counts=value=>({totalTokens:0,inputTokens:0,cachedInputTokens:0,cacheWriteInputTokens:0,outputTokens:0,reasoningOutputTokens:0,...value});
      const tokenUsage={total:counts(total),last:counts(last),modelContextWindow:params.tokenUsage.modelContextWindow||null,cost:null};
      return [frame("thread/tokenUsage/updated",{turnId:turnId??null,tokenUsage}),...freed(room.read(tokenUsage))];
    }
    // The rest is about the turn that runs. A word on another, or one that comes once it ended, changes nothing: its end gave it whole.
    if(!running(turnId)||turn.held)return [];
    if(unsaid){
      if(params.item?.type!=="userMessage")return [...opened(),...take({method,params})];
      // The start holds the message, so its own start has nothing to add.
      if(method==="item/started"){start(params.item,params.startedAtMs);return opened()}
      const frames=complete(params.item,params.completedAtMs);return [...opened(),...frames];
    }
    switch(method){
      case "turn/completed":return end(params.turn);
      case "item/started":{const item=asSent(params.item);return item?.id!=null&&!turn.entries.has(text(item.id))?[...onward(),...start(item,params.startedAtMs)]:[]}
      case "item/completed":return params.item?.id!=null?[...onward(),...complete(asSent(params.item),params.completedAtMs)]:[];
      case "turn/diff/updated":turn.changes=diffChanges(params.diff);return [];
      case "item/fileChange/patchUpdated":return progress(params.itemId,{changes:codexItem({type:"fileChange",changes:params.changes}).changes});
      case "item/mcpToolCall/progress":return progress(params.itemId,{progress:text(params.message)});
      case "turn/plan/updated":{
        const steps=keptPlanSteps(params.plan,env),at=now();if(!turn.plan&&!steps.length)return [];
        turn.plan={id:null,steps,afterItemId:turn.plan?turn.plan.afterItemId:[...turn.entries.keys()].at(-1)??null,startedAtMs:turn.plan?.startedAtMs??at,updatedAtMs:at};
        return [...onward(),inTurn("trebell/turn/plan",{plan:turn.plan})];
      }
      case "error":{
        turn.lastError=params.error??null;if(params.willRetry!==true||params.stopUnanswered)return [];
        // Codex does not say when it tries again, only how often it has.
        const at=now(),held=waits(),message=retryWords(params);
        return kept(held?{...held,message,updatedAtMs:Math.max(at,held.updatedAtMs+1)}:{id:`retry-${turn.retries.length+1}`,message,state:"running",afterItemId:[...turn.entries.keys()].at(-1)??null,startedAtMs:at,updatedAtMs:at,retryAtMs:null});
      }
      case "model/rerouted":case "model/safetyBuffering/updated":case "model/verification":{
        const moved=method==="model/rerouted"&&params.toModel?another(params.toModel,null):[];
        return [...moved,...notice(`${method.split("/")[1]}-${turn.id}`,MODEL_NOTICES[method](params))];
      }
    }
    const delta=DELTAS[method];if(!delta)return [];
    const {entry,frames}=streamed(params.itemId,delta[0]);if(!entry.open)return frames;
    return [...onward(),...frames,...delta[1](entry,params)];
  }

  return {
    take,
    /** The rest of the running turn goes on with another model, as the person picked. */
    goOnWith(model,modelLabel=null){return turn?[...opened(),...another(model,modelLabel),...notice(`model-${now()}-${++warnings}`,`From here on Codex works with ${modelLabel||model}.`)]:[]},
    /** What the next turn/started does not say: the model, its name, the Thinking level and the access level the turn was asked to run with. message: one starts it. */
    expect(fields){expected=fields},
    /** Joins a turn that already runs, with the items a page gave of it (Codex names neither it nor its open items on its own). */
    join(stored,fields={}){
      begin(stored.id,{startedAt:stored.startedAt,seen:false,...fields});
      for(const item of codexItems(stored.items,{ended:false,typed:()=>typed(turn.id)})){
        const open=item.type==="textSegment"?item.phase===null:typeof item.status==="string"&&!SETTLED_ITEM_STATUSES.has(item.status);
        const entry={item:item.type==="commandExecution"&&open?{...item,aggregatedOutput:item.aggregatedOutput??""}:item,open,startedAtMs:open?turn.startedAtMs:null,completedAtMs:null,parts:item.type==="reasoning"?item.content.map((_,index)=>`s${index}`):[],phase:item.phase??null};
        turn.entries.set(item.id,entry);if(open&&item.type==="textSegment")turn.unnamed=entry;
      }
      turn.phase=atWork();
    },
    /** The items a page gives of a joined turn as it ends: what ran before it was joined is in them. */
    fill(items){
      if(!turn||turn.whole)return;
      turn.whole=true;turn.unnamed=null;if(!items.length)return;
      const held=turn.entries,given=new Map(codexItems(items,{typed:()=>typed(turn.id)}).map(item=>[item.id,{item,open:false,startedAtMs:null,completedAtMs:null,parts:[]}]));
      const said=[...held.values()].filter(entry=>isKept(entry.item)).map(({item})=>({...item,after:before(item.id)}));
      turn.entries=new Map(withNotices([...given.values()].map(entry=>entry.item),said).map(item=>[item.id,given.get(item.id)??held.get(item.id)]));
    },
    /** Whether the turn that runs was seen from its start: only then does its end give every item. */
    whole:()=>turn?.whole!==false,
    running:()=>turn?.status==="inProgress"?turn.id:null,
    lastTurn:()=>turn?{id:turn.id,status:turn.status}:null,
    /** The turn that runs with its items so far (WIRE-RESUME-01), or null. */
    live:()=>turn?.status==="inProgress"?{...wireTurn(),phase:turn.phase??{kind:"working",startedAtMs:turn.startedAtMs}}:null,
    /** One item as it stands (WIRE-READ-01), or null for one this timeline does not hold. */
    read(id,itemId){const entry=turn?.id===text(id)?turn.entries.get(text(itemId)):null;return entry?{item:wireItem(entry),open:entry.open===true,turnStatus:turn.status}:null},
    /** The card of a step waits for the person, or no longer does. An app's request names no step: it is about the app's call that is open. */
    awaits({itemId=null,server=null},waiting){
      if(turn?.status!=="inProgress")return [];
      const entry=turn.entries.get(text(itemId))??(server?[...turn.entries.values()].findLast(held=>held.open&&held.item.type==="mcpToolCall"&&held.item.server===server):null);
      return entry?.open&&Boolean(entry.item.awaitingApproval)!==waiting?progress(entry.item.id,{awaitingApproval:waiting}):[];
    },
    /** A Stop was sent, or Codex left it unanswered (WIRE-PHASE-02). */
    stop(kind){return turn?.status==="inProgress"?[...opened(),phase({kind,startedAtMs:now()})]:[]},
    /** Ends the turn that runs without Codex's word: its app-server went. */
    cutOff(message){return turn?.status!=="inProgress"?[]:turn.held?letGo("failed"):end({id:turn.id,status:"failed",error:{message}})},
    hold,letGo,
    /** The turn that waits to go on by itself, or null. */
    held:()=>turn?.held?{id:turn.id,model:turn.model,modelLabel:turn.modelLabel,permissionProfile:turn.permissionProfile}:null,
    worked,
    notice,keep,before,sentIn,
    /** An item of the turn that runs, or ran last, or null. */
    itemOf:id=>turn?.entries.get(text(id))?.item??null,
  };
}

/**
 * A stored turn's items with the notices kept of it, each where it came: after the item it names (after), under the turn's message when it
 * came before any other (null), or last when that was not kept.
 */
export function withNotices(items,notices){
  const known=new Set(items.map(item=>item.id)),placed=new Map();
  for(const {after,...notice} of list(notices)){
    if(known.has(notice.id))continue;
    const place=after===null||known.has(after)?after:undefined;placed.set(place,[...(placed.get(place)??[]),notice]);
  }
  if(!placed.size)return items;
  const [first,...rest]=items,opens=first?.type==="userMessage"?[first]:[],follow=item=>placed.get(item.id)??[];
  return [...opens,...(placed.get(null)??[]),...opens.flatMap(follow),...(opens.length?rest:items).flatMap(item=>[item,...follow(item)]),...(placed.get(undefined)??[])];
}
