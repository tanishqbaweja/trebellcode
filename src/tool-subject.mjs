import { normalizePolicyKind } from "./policy-kinds.mjs";

// What a tool call acts on, read from what its harness sends of it (docs/ui-spec/05-requests.md REQUEST-LEVEL-01, REQUEST-APPROVAL-01):
// the command it would run and in which folder, and the files it would change. An access level's check (src/policy-engine.mjs) and the
// approval card both go by this, so what the person reads is what was judged. Each harness names these in its own words: Cursor and Grok
// Build a command, Antigravity a CommandLine and a TargetFile, Claude Code a file_path, OpenCode the patterns it asks about, and an ACP
// harness can also name a file in the call's locations or as a diff.
const object=value=>value&&typeof value==="object"&&!Array.isArray(value)?value:{};
const list=value=>Array.isArray(value)?value:[];
const words=values=>list(values).filter(value=>typeof value==="string"&&value.trim());
const said=(input,names)=>names.map(name=>input[name]).find(value=>typeof value==="string"&&value.trim())??"";
const COMMANDS=["command","cmd","CommandLine","commandLine","command_line"];
const FOLDERS=["cwd","Cwd","workdir","workingDirectory","working_directory"];
const FILES=["path","filePath","file_path","filepath","targetPath","target_path","TargetFile","target_file","AbsolutePath","absolute_path","notebook_path"];
const CHANGES_FILES=new Set(["edit","delete","move"]);
const changesFiles=kind=>CHANGES_FILES.has(String(kind||"").toLowerCase())||normalizePolicyKind(kind)==="edit";

/** The command a call would run: a shell line, or the program and its arguments as a list, or "" when it names none. */
export function commandOfCall({kind,rawInput}={}){
  const input=object(rawInput),args=list(input.args).map(String),runs=normalizePolicyKind(kind)==="execute";
  for(const name of COMMANDS){
    const command=input[name];
    if(Array.isArray(command)&&command.length)return [...command.map(String),...args];
    if(typeof command==="string"&&command.trim())return args.length?[command,...args]:command;
  }
  if(!runs)return "";
  // OpenCode asks about the commands of a line one by one, and names them as patterns, OpenCode 2 as resources.
  return typeof rawInput==="string"?rawInput:[...words(input.patterns),...words(input.resources)].join("\n");
}
/** The folder a call runs in, as it names it, or "". */
export const folderOfCall=({rawInput}={})=>said(object(rawInput),FOLDERS);
/** The one path a call names in its input, or "". */
export const pathOfInput=rawInput=>said(object(rawInput),FILES);

/** Every file a call would change, by the paths its harness gives, each once. Empty for a call of another kind, and when it names none. */
export function filesOfCall({kind,rawInput,locations,content,changes}={}){
  if(!changesFiles(kind))return [];
  const input=object(rawInput),named=entry=>typeof entry==="string"?[entry]:FILES.map(name=>object(entry)[name]);
  const found=[
    ...list(changes).flatMap(named),...list(content).filter(part=>part?.type==="diff").flatMap(named),...list(locations).flatMap(named),
    ...FILES.map(name=>input[name]),...["paths","files","edits"].flatMap(name=>list(input[name]).flatMap(named)),
    // OpenCode's edit names its files as patterns or resources.
    ...words(input.patterns),...words(input.resources),
  ];
  return [...new Set(found.filter(path=>typeof path==="string"&&path.trim()).map(path=>path.trim()))];
}

/** A command as a line: a shell line as it is, a program's arguments each quoted where a space or a quote would hide where it ends. */
export function commandLine(command){
  if(!Array.isArray(command))return String(command??"");
  return command.map(part=>!part||/[\s"]/.test(part)?JSON.stringify(part):part).join(" ");
}

// What a harness calls the text before and after an edit, the whole new text of a file, and a diff.
const PAIRS=[["old_string","new_string"],["oldString","newString"],["old_str","new_str"],["old_text","new_text"],["oldText","newText"],["TargetContent","ReplacementContent"]];
const WHOLE=["content","contents","CodeContent","file_text","new_source"],DIFFS=["diff","patch","unified_diff"];
const pairIn=part=>{const pair=PAIRS.find(([before,after])=>typeof part[before]==="string"&&typeof part[after]==="string");return pair?[{oldText:part[pair[0]],newText:part[pair[1]]}]:[]};
function changeIn(input){
  const edits=[input,...list(input.edits),...list(input.ReplacementChunks)].flatMap(part=>pairIn(object(part)));
  if(edits.length)return {edits};
  const diff=said(input,DIFFS);if(diff)return {diff};
  const whole=WHOLE.map(name=>input[name]).find(value=>typeof value==="string");
  return whole===undefined?{}:{whole};
}
const KINDS={add:"add",added:"add",create:"add",created:"add",delete:"delete",deleted:"delete",remove:"delete",move:"move",rename:"move"};
/**
 * The files a call would change and how, one entry a file as its harness names it: {path, kind, movePath, edits | diff | whole}. kind is
 * add, update, delete or move; whole: the file's whole new text, when the call says neither what it replaces nor whether it is there.
 */
export function changesOfCall(call={}){
  // A file named twice, by its whole path and from the project, is one file.
  const slashed=path=>path.replace(/\\/g,"/"),all=filesOfCall(call),names=all.filter(name=>!all.some(other=>other!==name&&slashed(other).endsWith("/"+slashed(name))));if(!names.length)return [];
  const input=object(call.rawInput),asked=KINDS[String(call.kind||"").toLowerCase()],found=new Map();
  const put=(path,change)=>{const key=String(path||"").trim();if(key)found.set(key,{path:key,kind:"update",movePath:null,...found.get(key),...change})};
  for(const entry of [...list(call.changes),...list(call.content).filter(part=>part?.type==="diff")]){
    const {oldText,newText,diff}=object(entry),kind=KINDS[String(entry?.kind?.type??entry?.kind??"").toLowerCase()]??(oldText==null&&newText!=null?"add":"update");
    put(entry?.path,{kind,movePath:entry?.movePath??entry?.kind?.move_path??null,...(said({diff},["diff"])?{diff}:newText!=null||oldText!=null?{edits:[{oldText:oldText??"",newText:newText??""}]}:{})});
  }
  for(const part of [...list(input.files),...list(input.edits)].map(object)){const path=said(part,FILES);if(path&&!found.get(path)?.edits)put(path,{...(KINDS[String(part.type||"").toLowerCase()]?{kind:KINDS[String(part.type).toLowerCase()]}:{}),...changeIn(part)})}
  const own=changeIn(input),rest=names.filter(name=>!found.has(name));
  // The input's own text is of its one file; when others are named beside it, whose it is cannot be told.
  if(!found.size&&rest.length===1)put(rest[0],own);else for(const name of rest)put(name,{});
  if(asked)for(const change of found.values())if(change.kind==="update")change.kind=asked;
  return [...found.values()];
}
