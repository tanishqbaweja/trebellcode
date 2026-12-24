import { shownChanges } from "./changed-lines.mjs";
import { workspaceFilePath } from "./codex-policy-adapter.mjs";
import { policyPathInside } from "./policy-engine.mjs";
import { namesSecret } from "./routine-command.mjs";
import { plainText, plainWords, shownCommand } from "./shown-text.mjs";
import { changesOfCall, commandLine, commandOfCall } from "./tool-subject.mjs";

// What an approval card shows (docs/ui-spec/05-requests.md REQUEST-APPROVAL-01), worked out here for every harness alike, so a window only draws
// it: the command, the files with the lines that change, the access asked for, and each character a screen does not draw by its name. The
// person says yes to what they read here, so a card never leaves out in silence what does not fit: it says how much there is more.
const list=value=>Array.isArray(value)?value:[];
const text=value=>typeof value==="string"?value:"";

/**
 * The first line of a card that a subagent's question or approval has, in every harness (REQUEST-ASKER-01). name: what its harness calls it;
 * about: what it was given to do, or its role.
 */
export function askedBy({name="",about=""}={}){
  const who=text(name).trim(),task=text(about).replace(/\s+/g," ").trim().slice(0,200);return `Asked by ${who?`the subagent ${who}`:"a subagent"}${task?` (${task})`:""}.`;
}

// Words that only say the command again (Cursor titles a call by it, between backticks) say nothing over it.
const repeats=(words,command)=>words.trim().replace(/^`+|`+$/g,"").trim()===command.trim();

/**
 * The params of an approval request (item/tool/requestApproval) with what its card shows. why: why Trebell stopped at the step, under the
 * harness's own words. asker: the line that names the subagent that asks, over them. changes: the files the call would change, when the
 * caller knows more of them than the call says (withPresentText).
 */
export function approvalCard(params={},{workspace=null,changes=null,why="",asker=""}={}){
  const call=params.toolCall&&typeof params.toolCall==="object"?params.toolCall:{},asked=changes??(Array.isArray(params.trebellFileChanges)?params.trebellFileChanges:changesOfCall(call));
  const {text:command,parts}=shownCommand(text(params.command).trim()?params.command:commandLine(commandOfCall(call)));
  const {reason:said,...rest}=params,reason=[plainWords(asker),repeats(text(said),command)?"":plainWords(text(said)),why].filter(Boolean).join("\n");
  const words=Object.fromEntries(["trebellTitle","trebellNotice"].filter(name=>text(params[name])).map(name=>[name,plainWords(params[name])]));
  const place=path=>path?plainText(workspaceFilePath(workspace,path)):null;
  const files=shownChanges(asked).map(file=>({...file,path:place(file.path),movePath:place(file.movePath)})),more=(Number(params.trebellFileChangesMore)||0)+asked.length-files.length;
  return {
    ...rest,...words,...(reason?{reason}:{}),...(command.trim()?{command}:{}),...(parts?{trebellCommand:parts}:{}),
    ...(files.length?{trebellFileChanges:files}:{}),...(more>0?{trebellFileChangesMore:more}:{}),
    ...(params.trebellAccess?{trebellAccess:list(params.trebellAccess).map(plainText)}:{}),
    ...(Array.isArray(params.approvalOptions)?{approvalOptions:params.approvalOptions.map(option=>text(option?.label)?{...option,label:plainWords(option.label)}:option)}:{}),
  };
}

/**
 * The changes with the text a file holds now where a call gives only its whole new one, so the card shows what really changes. read(path)
 * gives that text, null for a file that is not there, and undefined when it cannot be told; it is asked only about files of the project.
 */
export async function withPresentText(changes,{workspace,read}){
  return Promise.all(list(changes).map(async change=>{
    if(typeof change.whole!=="string"||namesSecret(change.path)||policyPathInside(workspace,change.path)!==true)return change;
    const present=await Promise.resolve().then(()=>read(change.path)).catch(()=>undefined);if(present===undefined)return change;
    const {whole,...rest}=change;return {...rest,kind:present===null?"add":"update",edits:[{oldText:present??"",newText:whole}]};
  }));
}
