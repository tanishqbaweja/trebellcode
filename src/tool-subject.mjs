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
