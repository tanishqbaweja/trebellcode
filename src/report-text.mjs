import { addressesIn } from "./people-shapes.mjs";
import { redactSecretText } from "./secret-redactor.mjs";

// An error's text as it may leave this computer in a report a person copies (docs/ui-spec/09-settings.md SETTINGS-REPORT-01): without keys, and
// with "(path)", "(address)" and "(name)" in the place of folders, addresses and what is called after somebody or their work.

const WEB=/\b[a-z][a-z\d+.-]*:\/\/[^\s"'<>|]+/gi;
// A folder on Windows can hold spaces, so a path goes on over them up to its last separator.
const DRIVE=/(?<![\p{L}\p{N}])[a-z]:[\\/](?:[^\\/:*?"<>|\r\n]+[\\/])*[^\\/:*?"<>|\r\n\s]*/giu;
const SHARE=/\\\\(?:[^\\/:*?"<>|\r\n]+\\)+[^\\/:*?"<>|\r\n\s]*/g;
// One name after a slash is a command, such as /login. A path from the root has two at least.
const ROOTED=/(?<![\p{L}\p{N}_.)])(?:~|\/[^\s/"'`<>|:,;()]+)\/[^\s"'`<>|:,;()]*/gu;
const INNER=/(?<![\p{L}\p{N}_/\\])(?:\.{1,2}[\\/])?(?:[\p{L}\p{N}_@.-]+[\\/])+[\p{L}\p{N}_@-][\p{L}\p{N}_@.-]*\.\p{L}[\p{L}\p{N}]{0,7}(?![\p{L}\p{N}])/gu;
const BACKSLASHED=/(?<![\p{L}\p{N}_/\\])[\p{L}\p{N}_@.-]+(?:\\[\p{L}\p{N}_@.-]+)+/gu;
const HOST=/(?<![\p{L}\p{N}@._-])(?:[a-z\d](?:[a-z\d-]*[a-z\d])?\.)+(?:com|net|org|io|dev|ai|app|cloud|co|info|biz|eu|de|uk|in|us|fr|jp|cn|internal|intranet|local|lan|corp|home|test)(?::\d+)?(?![\p{L}\p{N}_-])/giu;
const END=/[.,;:!?)\]}]+$/;

const inPlace=(text,pattern,mark)=>text.replace(pattern,found=>{const end=END.exec(found)?.[0]??"";return found===end?found:mark+end});
const quoted=name=>name.replace(/[.*+?^${}()|[\]\\]/g,"\\$&");

/** names: what is called after a person, a project, a thread or a profile here. */
export function reportText(text,{environment=process.env,names=[]}={}){
  let shown=redactSecretText(text,{environment,forPeople:true});
  shown=inPlace(shown,WEB,"(address)");
  for(const pattern of [DRIVE,SHARE,ROOTED,BACKSLASHED,INNER])shown=inPlace(shown,pattern,"(path)");
  for(const {start,end} of addressesIn(shown).reverse())shown=shown.slice(0,start)+"(address)"+shown.slice(end);
  shown=inPlace(shown,HOST,"(address)");
  // The longest first, so that a name inside another does not leave the rest of it.
  for(const name of [...new Set(names.map(each=>String(each??"").trim()).filter(each=>each.length>2))].sort((left,right)=>right.length-left.length)){
    if(shown.toLowerCase().includes(name.toLowerCase()))shown=shown.replace(new RegExp(`(?<![\\p{L}\\p{N}])${quoted(name)}(?![\\p{L}\\p{N}])`,"giu"),"(name)");
  }
  return shown.trim();
}
