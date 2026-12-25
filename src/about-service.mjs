import { hostname, release, type, userInfo, version } from "node:os";
import { reportText } from "./report-text.mjs";

// What About tells when something is wrong (docs/ui-spec/09-settings.md SETTINGS-REPORT-01, S3-18): how each harness is with the last lines it
// wrote, and the facts a person can copy into a report. Neither holds a key, and the facts name nobody and nothing of theirs.
const LINES=100,ERRORS=10;
const wrote=(lines,from)=>lines.map(({at,stream,text})=>({atMs:at,from:from??stream,text:String(text||"").trim()})).filter(({text})=>text);
const newest=lines=>lines.sort((left,right)=>left.atMs-right.atMs).slice(-LINES);
/** The system by the name people know it by. */
export const systemName=(platform=process.platform)=>platform==="win32"?version():platform==="darwin"?"macOS":type();
const person=()=>{try{return userInfo().username}catch{return ""}};

/**
 * harnesses: the runtime manager. failures: the errors turns ended with, newest first, of one harness or of all. programLines: what a profile's
 * program printed, with its process, where one stays running. recordOf: where a harness keeps its own record. provider: how Trebell Native's
 * stands. own: Trebell Code's own messages. hide: a line without secrets and home folders. names: what is called after the person and their work.
 * threadNames: what the thread an error came from is called, and its folder.
 */
export function createAbout({appVersion,environment,harnesses,failures,programLines,recordOf,provider,own,hide,names,threadNames=()=>[],platform=process.platform,arch=process.arch}){
  const profiles=()=>harnesses.instances().map(instance=>({instance,status:harnesses.knownStatus(instance)}));
  const turnsOf=({id,kind},alone)=>failures({runtime:kind,limit:LINES}).filter(entry=>alone||entry.provider===id).map(entry=>({atMs:entry.at,from:"turn",text:hide(String(entry.data.message).trim())}));
  return {
    /** fresh: asks each harness again first. Without it no harness is started, and one nobody asked yet is left out. */
    async health({fresh=false}={}){
      if(fresh)await Promise.all(profiles().filter(({instance,status})=>instance.kind!=="native"&&status.state!=="off").map(({instance})=>harnesses.checkAgain(instance.id).catch(()=>null)));
      const all=profiles(),here=all.filter(({instance,status})=>instance.kind!=="native"&&!["off","not-installed"].includes(status.state)&&status.checkedAtMs!==null);
      const {id,hasKey,keySource,keyCheck,test}=provider(),refused=keyCheck?.state==="refused";
      return {
        harnesses:[...all.filter(({instance})=>instance.kind==="native"),...here].map(({instance,status})=>{
          const alone=all.filter(each=>each.instance.kind===instance.kind).length===1,program=programLines(instance);
          return {
            harness:instance.kind,profile:instance.id,name:alone?status.name:instance.displayName||status.name,version:instance.kind==="native"?appVersion:status.version??null,
            state:status.state,why:status.why??null,note:status.note??null,detail:status.detail?hide(status.detail):null,pid:program.pid,checkedAtMs:status.checkedAtMs,
            lines:newest([...turnsOf(instance,alone),...wrote(program.lines,"program").map(line=>({...line,text:hide(line.text)}))]),record:recordOf(instance),
          };
        }),
        provider:{id,key:hasKey?keySource??"saved":null,state:refused?"key-refused":hasKey?"ready":"no-key",detail:refused?hide(keyCheck.reason||""):null,checkedAtMs:keyCheck?.atMs??test?.atMs??null},
        trebell:newest(wrote(own()).map(line=>({...line,text:hide(line.text)}))),
      };
    },
    facts(){
      const errors=failures({limit:ERRORS}),left=[person(),hostname(),...names(),...errors.flatMap(({threadId})=>threadId?threadNames(threadId):[])];
      return {
        version:appVersion,os:{name:systemName(platform),version:release(),arch},
        harnesses:profiles().filter(({instance,status})=>instance.kind==="native"||!["off","not-installed"].includes(status.state)&&status.checkedAtMs!==null)
          .map(({instance,status})=>({harness:instance.kind,version:instance.kind==="native"?appVersion:status.version??null,state:status.state})),
        provider:provider().id,
        errors:errors.map(entry=>({atMs:entry.at,from:entry.runtime,text:reportText(String(entry.data.message).trim(),{environment,names:left})})).reverse(),
      };
    },
  };
}
