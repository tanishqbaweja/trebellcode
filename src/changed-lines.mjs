import { changedBlocks, linesWithTerminators } from "./native-replace-text.mjs";
import { namesSecret } from "./routine-command.mjs";
import { plainText } from "./shown-text.mjs";

// The lines a change adds and removes, for the card that asks about it (docs/ui-spec/05-requests.md REQUEST-APPROVAL-01): each line behind its
// sign (+ added, - removed, a space for one around them), and "@@ line 12 @@" where a part begins further down the file.
const AROUND=2,LINE_CHARS=600,FILES=200,LINES=240,FILE_LINES=80;
const HEADER=/^(?:diff --git |index |new file mode |deleted file mode |old mode |new mode |similarity index |rename (?:from|to) |--- |\+\+\+ |Index: |={20,}$)/,HUNK=/^@@ -\d+(?:,\d+)? \+(\d+)(?:,\d+)? @@/;
const bare=line=>String(line).replace(/\r?\n$/,"");
const shown=line=>{const text=plainText(line);return text.length>LINE_CHARS?`${text.slice(0,LINE_CHARS)} [${(text.length-LINE_CHARS).toLocaleString("en-US")} more characters]`:text};

// The parts of a change from the text before to the text after.
function fromTexts(before,after){
  const a=linesWithTerminators(before),b=linesWithTerminators(after),rows=[],groups=[];
  for(const block of changedBlocks(a,b)){const last=groups.at(-1);if(last&&block.aStart-last.at(-1).aEnd<=2*AROUND)last.push(block);else groups.push([block])}
  for(const group of groups){
    const start=Math.max(0,group[0].aStart-AROUND),end=Math.min(a.length,group.at(-1).aEnd+AROUND);
    if(start>0||rows.length)rows.push(`@@ line ${start+1} @@`);
    let at=start;
    const same=until=>{for(;at<until;at+=1)rows.push(" "+bare(a[at]))};
    for(const block of group){
      same(block.aStart);
      for(const line of a.slice(block.aStart,block.aEnd))rows.push("-"+bare(line));
      for(const line of b.slice(block.bStart,block.bEnd))rows.push("+"+bare(line));
      at=block.aEnd;
    }
    same(end);
  }
  return rows;
}
// A diff as its harness sent it. The whole text of a file made or deleted can stand in for its diff (Codex's): each line is then one added
// or removed.
function fromDiff(diff,kind){
  const lines=linesWithTerminators(diff.replace(/\r\n/g,"\n")).map(bare),sign=kind==="add"?"+":kind==="delete"?"-":"";
  if(sign&&!lines.some(line=>HUNK.test(line))&&!lines.every(line=>!line||line.startsWith(sign)))return lines.map(line=>sign+line);
  const body=lines.filter(line=>!HEADER.test(line)&&!line.startsWith("\\ No newline"));
  return body.flatMap((line,at)=>{const hunk=HUNK.exec(line);return !hunk?[line||" "]:at===0&&hunk[1]==="1"?[]:[`@@ line ${hunk[1]} @@`]});
}
function linesOf({kind,edits,diff,whole},most){
  const pairs=edits?.length?edits:typeof whole==="string"?[{newText:whole}]:null;
  if(!diff&&!pairs)return null;
  const rows=diff?fromDiff(diff,kind):pairs.flatMap((edit,at)=>[...(at?["@@"]:[]),...fromTexts(String(edit?.oldText??""),String(edit?.newText??""))]);
  const count=sign=>rows.filter(row=>row.startsWith(sign)).length,added=count("+"),removed=count("-");if(!added&&!removed)return null;
  const lines=rows.slice(0,Math.max(0,most)).map(shown);return {added,removed,lines,more:rows.length-lines.length};
}

/**
 * The files of a request, ready to draw: {path, kind, movePath} and, where the request says what changes, {added, removed, lines, more}. A
 * file that can hold passwords or keys names itself alone (secret). kind: add, update, delete, move, or write for a file given its whole
 * text when nothing says whether it is there. The first 200 files, 240 lines in all and 80 of a file; more: how many it leaves out. changes:
 * {path, kind, movePath} with edits ([{oldText,newText}]), a diff or the whole new text; one that has its lines already keeps them.
 */
export function shownChanges(changes){
  let left=LINES;
  return (Array.isArray(changes)?changes:[]).slice(0,FILES).map(change=>{
    const {path,movePath=null}=change,file={path,kind:typeof change.whole==="string"?"write":change.kind||"update",movePath};
    if(Array.isArray(change.lines)||change.secret)return change;
    if(namesSecret(path)||movePath&&namesSecret(movePath))return {...file,secret:true};
    const lines=linesOf(change,Math.min(left,FILE_LINES));if(!lines)return file;
    left-=lines.lines.length;return {...file,...lines};
  });
}
