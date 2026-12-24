// What a read showed, as the file it read (docs/ui-spec/03-conversation.md CONV-STEP-02): its path, its text without the numbers and marks
// a harness puts around it for the model, and the number of its first line.

const text=value=>typeof value==="string"?value:"";
const record=value=>value!==null&&typeof value==="object"&&!Array.isArray(value)?value:null;
const parsed=value=>{if(typeof value!=="string")return record(value);try{return record(JSON.parse(value))}catch{return null}};
const firstOf=(from,names)=>{for(const name of names){const value=text(from?.[name]).trim();if(value)return value}return ""};
const firstNumber=(from,names)=>{for(const name of names){const value=Number(from?.[name]);if(Number.isInteger(value)&&value>0)return value}return null};

const PATHS=["path","file_path","filePath","target_file","AbsolutePath"],STARTS=["startLine","offset","start_line","StartLine","line"];
const NATIVE=new Set(["trebell_workspace/read_file","trebell_repo/read_source"]);
// The file a call read, or "" for a call that is no read of one. A session titles a read "Read <file>".
function fileOf(item){
  const args=parsed(item.arguments),own=item.namespace==="agent"||item.namespace==="";
  if(!NATIVE.has(`${item.namespace}/${item.tool}`)&&!(own&&(item.does?.act==="read"||/^Read(?: |$)/.test(text(item.tool)))))return "";
  return firstOf(args,PATHS)||text(item.locations?.[0]?.path).trim();
}

// A numbered line, as Claude Code ("12<tab>…", earlier "    12→…"), OpenCode ("12: …", earlier "00012| …") and Muse Code give a file.
const NUMBERED=/^ *0*(\d+)(\t|→|: ?|\| ?)(.*)$/;
const FOR_THE_MODEL=/<system-reminder>[\s\S]*?<\/system-reminder>/g,FILE_END=/^\((?:End of file|File has more lines|Output truncated)[^\n]*\)$/gm;
// The numbered lines of an answer, from their first number on. A line or two can stand before them, and what follows them is a note.
function numberedLines(answer){
  const lines=answer.split(/\r?\n/),kept=[];let at=lines.findIndex(line=>NUMBERED.test(line));if(at<0||at>2)return null;
  const [,first,mark]=NUMBERED.exec(lines[at]),from=Number(first);
  for(let match;at<lines.length&&(match=NUMBERED.exec(lines[at]))&&Number(match[1])===from+kept.length&&match[2].trim()===mark.trim();at++)kept.push(match[3]);
  // A file that ends with a line break has no line after it.
  if(kept.length>1&&kept.at(-1)==="")kept.pop();
  const note=lines.slice(at).join("\n").replace(FOR_THE_MODEL,"").replace(FILE_END,"").trim();
  return {text:kept.join("\n"),from,...(note?{note}:{})};
}

/**
 * The file a finished read showed: path, text and from, the number of its first line where it is known, with what its harness said beside
 * it (note). Null for any other call, for a read that answered with no text (a picture), and for a folder. answer: what the call answered,
 * as text.
 */
export function readFile(item,answer){
  if(item.type!=="dynamicToolCall"||item.status!=="completed")return null;
  const path=fileOf(item);if(!path)return null;
  const said=numberedLines(answer);if(said)return {path,...said};
  // The file's own text comes as an object's content (Trebell Native, Cursor) or as the answer's. What names no kind of file may be a folder.
  const raw=record(item.rawOutput),content=typeof raw?.content==="string"?raw.content:answer;
  if(!content.trim()||!/\.[A-Za-z0-9]+$/.test(path))return null;
  const from=firstNumber(raw,["startLine"])??firstNumber(parsed(item.arguments),STARTS)??(raw||content.includes("\n")?1:null);
  return {path,text:content.replace(/\r?\n$/,""),...(from===null?{}:{from})};
}
