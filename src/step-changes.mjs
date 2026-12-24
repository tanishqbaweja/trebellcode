import { changedBlocks, linesWithTerminators } from "./native-replace-text.mjs";

// What a step did to files, as the timeline gives it (docs/ui-spec/15-wire.md WIRE-SHAPE-02): one change a file, with what happened to it,
// its diff and how many lines it added and removed. Every harness says this its own way: a diff (Codex, OpenCode, Trebell Native's exact
// edits), the text before and after (the ACP harnesses), the whole of a new file, or only the input of the call (a Claude Code edit an
// earlier build stored). Nothing here changes a stored item: a classic window goes on reading what its harness sent.

const text=value=>typeof value==="string"?value:"";
const record=value=>value!==null&&typeof value==="object"&&!Array.isArray(value)?value:null;
const records=value=>(Array.isArray(value)?value:[]).map(record).filter(Boolean);
// A call's arguments, which can come as their own JSON text.
const inputOf=value=>{if(typeof value!=="string")return record(value);try{return record(JSON.parse(value))}catch{return null}};
// The first of these fields that holds text, trimmed.
const named=(from,...names)=>{for(const name of names){const value=text(from?.[name]).trim();if(value)return value}return ""};

// ---- What happened to a file
const KIND_WORDS={add:"add added create created new",delete:"delete deleted remove removed",move:"move moved rename renamed"};
const KINDS=new Map(Object.entries(KIND_WORDS).flatMap(([kind,words])=>words.split(" ").map(word=>[word,kind])));
function whatHappened(change){
  const given=change.kind,own=record(given),movePath=named(change,"movePath","move_path")||named(own,"move_path","movePath");
  return {kind:movePath?"move":KINDS.get(String(own?own.type:given??change.type??"").toLowerCase())??"update",movePath};
}

// ---- How many lines
const lineCount=value=>value===""?0:linesWithTerminators(value).length;
// Trebell's own diffs shorten a long run of lines to a note of how many it leaves out, and one cut at its end does not say how the rest
// divides.
const MORE_LINES=/^\[Trebell: (\d+) more (added|removed) lines\]$/,DIFF_CUT=/^\[Trebell: diff truncated;/;
const HUNK=/^@@ -\d+(?:,(\d+))? \+\d+(?:,(\d+))? @@/,FILE_HEAD=/^(?:diff --git |Index: |--- |\+\+\+ )/;
/** The lines a diff adds and removes, or null when it does not say. A header is no line of the file, whatever its signs. */
export function diffCounts(diff){
  let added=0,removed=0,before=0,after=0,sized=false,inside=!/^@@/m.test(diff);
  for(const line of text(diff).split(/\r?\n/)){
    if(DIFF_CUT.test(line))return null;
    const hunk=line.startsWith("@@")?HUNK.exec(line):null;
    if(line.startsWith("@@")){sized=hunk!==null;before=Number(hunk?.[1]??1);after=Number(hunk?.[2]??1);inside=true;continue}
    // A hunk that names its size ends there, so the next file's header is never read as lines of this one.
    if(sized&&before<=0&&after<=0)inside=false;
    if(!inside||(!sized&&FILE_HEAD.test(line)))continue;
    const more=MORE_LINES.exec(line),count=more?Number(more[1]):1,sign=more?(more[2]==="added"?"+":"-"):line[0];
    if(sign==="+"){added+=count;after-=count}
    else if(sign==="-"){removed+=count;before-=count}
    else if(sign!=="\\"){before--;after--}
  }
  return {added,removed};
}

// ---- A diff of two texts
const CONTEXT=3,DIFF_LINES=2_000;
// A text a harness's own frame cut (acp-tool-state.mjs) says nothing of the lines past the cut.
const TEXT_CUT="\n[truncated]";
/** The change from one text to another: its diff, where each hunk says the line it starts at, and its counts. */
export function textChange(before,after){
  const cut=before.endsWith(TEXT_CUT)||after.endsWith(TEXT_CUT),a=linesWithTerminators(before),b=linesWithTerminators(after),blocks=changedBlocks(a,b),out=[];
  let added=0,removed=0,shown=0;
  const line=(sign,value)=>out.push(sign+value.replace(/\r?\n$/,""));
  for(const [index,block] of blocks.entries()){
    added+=block.bEnd-block.bStart;removed+=block.aEnd-block.aStart;
    if(out.length>=DIFF_LINES)continue;
    const from=Math.max(shown,block.aStart-CONTEXT),next=blocks[index+1]?.aStart??a.length;
    if(from>shown||(index===0&&from>0))out.push(`@@ line ${from+1} @@`);
    for(const value of a.slice(from,block.aStart))line(" ",value);
    for(const value of a.slice(block.aStart,block.aEnd))line("-",value);
    for(const value of b.slice(block.bStart,block.bEnd))line("+",value);
    shown=Math.min(block.aEnd+CONTEXT,next);
    for(const value of a.slice(block.aEnd,shown))line(" ",value);
  }
  return {diff:out.join("\n"),...(cut?{}:{added,removed})};
}

// ---- Each harness's own way of saying it
const CLAUDE_PATHS=["file_path","notebook_path"];
// A Claude Code edit from its call's input alone: an earlier build kept no more of it. What it answered tells a new file from a replaced one.
function claudeInput(input,answer){
  const path=named(input,...CLAUDE_PATHS);if(!path)return [];
  const pairs=[...records(input.edits),input].filter(edit=>typeof edit.old_string==="string"&&typeof edit.new_string==="string");
  if(pairs.length)return pairs.map(edit=>({path,kind:"update",oldText:edit.old_string,newText:edit.new_string}));
  if(typeof input.new_source==="string")return [{path,kind:"update",diff:""}];
  return typeof input.content==="string"?[/^File created successfully/.test(text(answer))?{path,kind:"add",newText:input.content}:{path,kind:"update"}]:[];
}
// What the relay keeps of one change's text. Its counts are taken before the cut.
const KEPT_CHARS=64*1024;
const keptText=value=>value.length>KEPT_CHARS?value.slice(0,value.lastIndexOf("\n",KEPT_CHARS)+1):value;
/**
 * A Claude Code edit as the relay keeps it with its call (changes): what the call asks for as it starts, and once it went through what
 * Claude Code says it did (structured, the tool's own result), whose patch has the file's own line numbers. shown: a path as the step
 * names it. Null when the call names no file.
 */
export function claudeEditChanges(input,structured=null,shown=path=>path){
  const asked=record(input)??{},did=record(structured),path=named(did,"filePath","notebook_path")||named(asked,...CLAUDE_PATHS);
  if(!path)return null;
  const file=shown(path),patch=records(did?.structuredPatch).filter(hunk=>Array.isArray(hunk.lines));
  if(did?.type==="create"){const whole=text(did.content)||text(asked.content);return [{path:file,kind:"add",newText:keptText(whole),added:lineCount(whole),removed:0}]}
  if(patch.length){
    const diff=patch.map(hunk=>[`@@ -${hunk.oldStart},${hunk.oldLines} +${hunk.newStart},${hunk.newLines} @@`,...hunk.lines].join("\n")).join("\n");
    return [{path:file,kind:"update",diff:keptText(diff),...diffCounts(diff)}];
  }
  if(typeof did?.new_source==="string")return [{path:file,kind:"update",oldText:keptText(text(did.old_source)),newText:keptText(did.new_source)}];
  const changes=claudeInput(asked).map(change=>({...change,path:file}));
  return changes.length?changes:[{path:file,kind:"update"}];
}
// A move the ACP names by its two locations: from where, and to where.
const moved=changes=>changes.length===2&&changes.every(change=>change.kind==="move"&&!change.movePath)?[{...changes[0],movePath:text(changes[1].path)}]:changes;
// Trebell Native's own: an exact edit answers with its diff, a write with whether the file was there. What a write replaced is not kept, so
// its lines are only counted for a new file.
function nativeChange(item){
  const output=record(item.rawOutput),input=inputOf(item.arguments);
  if(item.namespace!=="trebell_workspace"||item.status!=="completed"||!output||output.success===false)return [];
  const path=named(input,"path")||named(output,"path");
  if(item.tool==="replace_text"&&text(output.diff).trim())return [{path,kind:"update",diff:output.diff}];
  if(item.tool==="write_file")return [output.existedBefore===false?{path,kind:"add",newText:text(input?.content)}:{path,kind:"update"}];
  return [];
}

function timelineChange(change){
  const {kind,movePath}=whatHappened(change),path=named(change,"path");
  const whole=kind==="add"||kind==="delete",before=text(change.oldText),after=text(change.newText);
  let diff=text(change.diff),counts=null;
  if(diff.trim()){
    // The whole of a new or deleted file can come as its diff, with no signs.
    const signed=/^(?:@@|diff --git |--- |\+\+\+ )/m.test(diff)||diff.replace(/\r?\n$/,"").split(/\r?\n/).every(line=>!line||line[0]===(kind==="add"?"+":"-"));
    counts=whole&&!signed?kind==="add"?{added:lineCount(diff),removed:0}:{added:0,removed:lineCount(diff)}:diffCounts(diff);
  }else if(kind==="add"&&after){diff=after;counts=after.endsWith(TEXT_CUT)?null:{added:lineCount(after),removed:0}}
  else if(before||after){const made=textChange(before,after);diff=made.diff;counts=made.added===undefined?null:made}
  // A file that only moved has the lines it had.
  else if(kind==="move")counts={added:0,removed:0};
  // A count that came with the change, or that this module made on an earlier pass, stands.
  const added=Number.isInteger(change.added)?change.added:counts?.added,removed=Number.isInteger(change.removed)?change.removed:counts?.removed;
  return {path,kind,...(movePath?{movePath}:{}),...(diff?{diff}:{}),...(added!==undefined&&removed!==undefined?{added,removed}:{})};
}

// Several changes to one file are one change of it.
function perFile(changes){
  const files=new Map();
  for(const change of changes){
    const held=files.get(change.path);
    if(!held||held.kind!=="update"||change.kind!=="update"){files.set(held?Symbol(change.path):change.path,change);continue}
    const {added:_added,removed:_removed,...rest}=held,counted=[held,change].every(one=>one.added!==undefined);
    files.set(change.path,{...rest,diff:[held.diff,change.diff].filter(Boolean).join("\n"),...(counted?{added:held.added+change.added,removed:held.removed+change.removed}:{})});
  }
  return [...files.values()];
}

/** What a step did to files, one change a file, or null for a step that says nothing of the kind. */
export function stepChanges(item){
  let changes;
  if(item.type==="fileChange"){changes=records(item.changes);if(!changes.length)changes=claudeInput(record(item.rawInput)??{},item.rawOutput)}
  else if(item.type==="dynamicToolCall"){changes=records(item.changes);if(!changes.length)changes=nativeChange(item)}
  else return null;
  const read=perFile(moved(changes).map(timelineChange).filter(change=>change.path||change.diff));
  return read.length?read:null;
}
