import { diffCounts, stepChanges } from "./step-changes.mjs";

// What a turn did to files, all of it together, as its last row says it (docs/ui-spec/15-wire.md WIRE-CHANGES-01): one entry a file, with
// what became of it in the turn and how many lines were added and removed. A harness that gives the turn's own diff (Codex, OpenCode 1.x)
// is taken at its word, since a command of the turn's can have changed files too. For every other the turn's edits say it, and each entry
// names the steps that made it, whose diffs the window has already.

const text=value=>typeof value==="string"?value:"";
const MOST_FILES=500,MOST_LINES=2_000,MOST_CHARS=128*1024;
// The counts of a turn are those of its files, and are given only where every one of them is known.
function together(files){
  if(!files.length)return null;
  const known=files.every(file=>file.added!==undefined&&file.removed!==undefined),sum=key=>files.reduce((total,file)=>total+file[key],0);
  return {files:files.slice(0,MOST_FILES),...(files.length>MOST_FILES?{more:files.length-MOST_FILES}:{}),...(known?{added:sum("added"),removed:sum("removed")}:{})};
}

// ---- From the turn's edits
// What became of a file that one step changed and a later one changed again. A file made and deleted in one turn was never there.
function joined(before,after){
  if(before==="add")return after==="delete"?null:"add";
  if(before==="delete")return after==="add"?"update":after;
  return after==="update"?before:after;
}
/** What the edits among a turn's items did, one entry a file in the order they were first changed, or null when none went through. */
export function editsChanges(items){
  // files: each entry in its place, null once the turn took the file away again; at: a file's place, by the path it goes under now.
  const files=[],at=new Map();
  for(const item of Array.isArray(items)?items:[]){
    if(item?.status!=="completed"||!["fileChange","dynamicToolCall"].includes(item.type))continue;
    for(const {path,kind,movePath,added,removed} of stepChanges(item)??[]){
      if(!path)continue;
      const place=at.get(path)??files.length,held=files[place]??null,became=held?joined(held.kind,kind):kind;at.delete(path);
      if(!became){files[place]=null;continue}
      const counted=[held??{added:0,removed:0},{added,removed}].every(part=>part.added!==undefined&&part.removed!==undefined),to=movePath??held?.movePath;
      // A file that moved goes on under its new path.
      at.set(movePath??path,place);
      files[place]={path:held?.path??path,kind:to?"move":became,...(to?{movePath:to}:{}),...(counted?{added:(held?.added??0)+added,removed:(held?.removed??0)+removed}:{}),items:[...new Set([...(held?.items??[]),item.id])]};
    }
  }
  return together(files.filter(Boolean));
}

// ---- From the turn's own diff
// A long diff is cut at its end, with the count of the lines left out.
function cutDiff(diff){
  const lines=diff.replace(/\r?\n$/,"").split(/\r?\n/);let kept=lines.slice(0,MOST_LINES),chars=0,at=0;
  while(at<kept.length&&(chars+=kept[at].length+1)<=MOST_CHARS)at++;
  kept=kept.slice(0,at);return {diff:kept.join("\n"),...(lines.length>kept.length?{left:lines.length-kept.length}:{})};
}
const plainPath=value=>{const path=value.replace(/\t.*$/,"").trim();if(!path.startsWith('"'))return path;try{return JSON.parse(path)}catch{return path.slice(1,-1)}};
const inTree=(value,side)=>{const path=plainPath(value);return path==="/dev/null"?null:path.startsWith(side+"/")?path.slice(2):path};
// One file of a unified diff, from its own header.
function fileOfDiff(part){
  const line=pattern=>pattern.exec(part)?.[1],from=line(/^rename from (.+)$/m),to=line(/^rename to (.+)$/m),before=line(/^--- (.+)$/m),after=line(/^\+\+\+ (.+)$/m),named=/^diff --git a\/(.+) b\/(.+)$/m.exec(part);
  const was=from?plainPath(from):before?inTree(before,"a"):named?.[1]??null,is=to?plainPath(to):after?inTree(after,"b"):named?.[2]??null;
  if(!was&&!is)return null;
  const kind=from&&to?"move":/^new file mode /m.test(part)||before&&!was?"add":/^deleted file mode /m.test(part)||after&&!is?"delete":"update",path=kind==="add"?is??was:was??is;
  return {path,kind,...(kind==="move"?{movePath:is}:{}),...cutDiff(part),...diffCounts(part)};
}
const KINDS={added:"add",add:"add",deleted:"delete",delete:"delete"};
/**
 * What a turn's own diff says it did, or null for one that says nothing: a unified diff of all its files (Codex), or a list with a file's
 * name, patch and counts each (OpenCode).
 */
export function diffChanges(diff){
  if(Array.isArray(diff)){
    return together(diff.flatMap(file=>{
      const path=text(file?.file)||text(file?.path);if(!path)return [];
      const patch=text(file.patch)||text(file.diff),counted=Number.isInteger(file.additions)&&Number.isInteger(file.deletions);
      const counts=counted?{added:file.additions,removed:file.deletions}:patch?diffCounts(patch)??{}:{};
      if(!patch&&!(counts.added||counts.removed))return [];
      return [{path,kind:KINDS[file.status]??"update",...(patch?cutDiff(patch):{}),...counts}];
    }));
  }
  const whole=text(diff);if(!whole.trim())return null;
  const parts=/^diff --git /m.test(whole)?whole.split(/^(?=diff --git )/m):whole.split(/^(?=--- .+\r?\n\+\+\+ )/m);
  return together(parts.map(fileOfDiff).filter(Boolean));
}

/** A turn as a window that shows its changes reads it: once it ended, with what it did to files (changes), its own diff's word first. */
export function withTurnChanges(turn){
  if(!turn||turn.status==="inProgress"||turn.changes||!Array.isArray(turn.items))return turn;
  const changes=editsChanges(turn.items);return changes?{...turn,changes}:turn;
}
