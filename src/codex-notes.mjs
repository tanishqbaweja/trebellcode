import { stripVTControlCharacters } from "node:util";
import { codexHookName } from "./codex-stop-reason.mjs";
import { redactSecretText } from "./secret-redactor.mjs";

// What Codex tells the person beside a turn's work, as notices of the thread it belongs to (docs/ui-spec/03-conversation.md
// CONV-NOTICE-01): what it warns of in their settings, and the lines their Codex hooks print. Both come from files the person wrote, so
// they are cleaned of a terminal's codes and of secrets, and stay in their own words.

const LONGEST=2_000;
function clean(value,env){
  const lines=stripVTControlCharacters(String(value??"")).split(/\r?\n/).map(line=>line.replace(/\s+/g," ").trim()).filter(Boolean).join("\n");
  const said=redactSecretText(lines,{environment:env,redactHomes:true,forPeople:true});
  return said.length>LONGEST?said.slice(0,LONGEST-3)+"...":said;
}
const ended=words=>/[.!?\u2026:]$/.test(words)?words:words+".";

/** What Codex warns of (warning), or finds in the person's Codex settings (configWarning) or no longer takes (deprecationNotice), with the file and the line it names. */
export function codexWarning({message,summary,details,path,range}={},env=process.env){
  const said=[summary??message,details].map(words=>clean(words,env)).filter(Boolean),file=clean(path,env),line=Number(range?.start?.line);
  if(!said.length)return "";
  const words=said.length===2?`${ended(said[0])} ${said[1]}`:said[0];
  return file?`${ended(words)} See ${file}${line>0?`, line ${line}`:""}.`:words;
}

// Why a hook stopped a turn is said by the turn's end (codexHookStopText), and what one adds to the context is for the model.
const PRINTED=new Set(["warning","error","feedback"]);
/** What one run of a hook printed for the person: {words, tone}, or null when it printed nothing for them. */
export function codexHookLines(run,env=process.env){
  const said=(Array.isArray(run?.entries)?run.entries:[]).filter(entry=>PRINTED.has(entry?.kind)).map(entry=>clean(entry.text,env)).filter(Boolean).join("\n");
  if(!said)return null;
  const failed=run.status==="failed"||run.status==="blocked";
  return {words:`${codexHookName(run)}${run.status==="failed"?" failed":""}: ${said}`,tone:failed?"warning":"info"};
}
