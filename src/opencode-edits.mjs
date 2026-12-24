// What an edit of OpenCode's did to files, as the relay keeps it with the call (changes), which its step and the classic row show. OpenCode
// says it in the call's metadata once the edit went through: a change a file (a patch's, and OpenCode 2's edits), or the one file's diff
// (OpenCode 1.x's edit). Until then, and when it failed, the call's own input says which files it is for.

const text=value=>typeof value==="string"?value:"";
const record=value=>value!==null&&typeof value==="object"&&!Array.isArray(value)?value:null;
const records=value=>(Array.isArray(value)?value:[]).map(record).filter(Boolean);
const named=(from,...names)=>{for(const name of names){const value=text(from?.[name]).trim();if(value)return value}return ""};

const EDITS=new Set(["edit","write","patch","apply_patch","multiedit"]);
/** Whether a tool of OpenCode's changes files. */
export const isOpenCodeEdit=tool=>EDITS.has(text(tool).toLowerCase());

const KINDS=new Map(Object.entries({add:"add",added:"add",create:"add",created:"add",delete:"delete",deleted:"delete",remove:"delete",move:"move",moved:"move",rename:"move"}));
// One file as the metadata gives it. OpenCode 1.x names what happened type, OpenCode 2 status.
function fileChange(file){
  const path=named(file,"filePath","file","relativePath","path"),movePath=named(file,"movePath","move_path"),diff=text(file.patch)||text(file.diff),{before,after,additions,deletions}=file;
  if(!path)return null;
  const kind=movePath?"move":KINDS.get(text(file.type||file.status).toLowerCase())??(before===""&&after?"add":"update");
  return {
    path,kind,...(movePath?{movePath}:{}),...(diff?{diff}:typeof before==="string"&&typeof after==="string"?{oldText:before,newText:after}:{}),
    ...(Number.isInteger(additions)&&Number.isInteger(deletions)?{added:additions,removed:deletions}:{}),
  };
}

// The files a patch's text names, each with its own lines of it.
const HEAD=/^\*\*\* (Add|Update|Delete) File: (.+)$/,MOVE=/^\*\*\* Move to: (.+)$/,MARK=/^\*\*\* /;
function patchFiles(patch){
  const files=[];
  for(const line of patch.split(/\r?\n/)){
    const head=HEAD.exec(line),move=MOVE.exec(line);
    if(head)files.push({path:head[2].trim(),kind:{Add:"add",Update:"update",Delete:"delete"}[head[1]],lines:[]});
    else if(move&&files.length)Object.assign(files.at(-1),{kind:"move",movePath:move[1].trim()});
    else if(files.length&&!MARK.test(line))files.at(-1).lines.push(line);
  }
  return files.map(({lines,...file})=>({...file,...(lines.some(line=>line.trim())?{diff:lines.join("\n").trimEnd()}:{})}));
}

/** The files an OpenCode edit changes, or null for a call that is none or names no file. metadata: what OpenCode says of it, once it went through. */
export function openCodeChanges(tool,input,metadata=null){
  if(!isOpenCodeEdit(tool))return null;
  const asked=record(input)??{},said=record(metadata)??{},files=records(said.files).map(fileChange).filter(Boolean);
  if(files.length)return files;
  const one=record(said.filediff)&&fileChange(said.filediff),path=named(asked,"filePath","path","file_path")||named(said,"filepath","filePath")||one?.path;
  if(one)return [{...one,path}];
  if(text(said.diff).trim()&&path)return [{path,kind:"update",diff:said.diff}];
  const patch=text(asked.patchText)||text(asked.patch);if(patch)return (files=>files.length?files:null)(patchFiles(patch));
  if(!path)return null;
  const edits=[...records(asked.edits),asked].filter(edit=>typeof edit.oldString==="string"&&typeof edit.newString==="string");
  if(edits.length)return edits.map(edit=>edit.oldString===""&&edits.length===1?{path,kind:"add",newText:edit.newString}:{path,kind:"update",oldText:edit.oldString,newText:edit.newString});
  // A write says whether the file was there. What it replaced is not known, so only a new file's lines are.
  return [said.exists===false&&typeof asked.content==="string"?{path,kind:"add",newText:asked.content}:{path,kind:"update"}];
}
